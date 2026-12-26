import {
  act,
  bill,
  festival,
  HOUR,
  holdings,
  regionOf,
  shortcutFare,
  wonFestival,
  rent,
  rentDue,
  operations,
  create,
  join,
  view,
  type Action,
  type Game,
  type Room,
} from '../shared/game'
import { botResponse } from '../shared/proposals'

export class ApiError extends Error {
  constructor(
    public status: number,
    msg: string,
  ) {
    super(msg)
  }
}
export function api<T = void>(endpoint: string, data: object = {}): Promise<T> {
  const action = endpoint === 'act'
  const body = JSON.stringify(action ? { ...data, requestId: crypto.randomUUID() } : data)
  return request<T>(endpoint, body, action)
}
async function request<T>(endpoint: string, body: string, retry: boolean): Promise<T> {
  let response: Response | undefined
  let value: unknown
  try {
    response = await fetch('/api/' + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    })
    value = await response.json()
  } catch {
    // Se a resposta se perdeu após gravar, reapresente o mesmo pedido uma única vez.
    if (retry) return request<T>(endpoint, body, false)
    if (response) throw new Error('O servidor está indisponível. Tente novamente.')
    throw new Error('Sem conexão. Verifique sua internet e tente de novo.')
  }
  if (retry && response.status >= 500) return request<T>(endpoint, body, false)
  if (!response.ok) throw new ApiError(response.status, (value as { error: string }).error)
  return value as T
}
export const training = 'treino'
const demoKey = 'bdi:treino:v3'
let lastVersion: number | undefined
type Practice = { game: Game; version: number }

function loadPractice(): Practice | undefined {
  const saved = localStorage.getItem(demoKey)
  if (!saved) return
  const { version, ...game } = JSON.parse(saved) as Game & { version?: number }
  return { game, version: version ?? game.last?.n ?? 1 }
}
function present({ game, version }: Practice): Room {
  lastVersion = version
  return view(game, training, version)
}
function conflict() {
  return new ApiError(409, 'O treino mudou em outra aba. Confira a jogada e tente novamente.')
}
function withPractice(job: () => Room): Promise<Room> {
  // A leitura, a decisão e a gravação compartilham o mesmo bloqueio entre abas.
  if (globalThis.navigator?.locks) return navigator.locks.request(demoKey, async () => job())
  return Promise.resolve().then(job)
}
function persist(game: Game, previous?: number): Room {
  const version = (previous ?? 0) + 1
  const saved = JSON.stringify({ ...game, version })
  if (!globalThis.navigator?.locks && loadPractice()?.version !== previous) throw conflict()
  localStorage.setItem(demoKey, saved)
  return present({ game, version })
}
export function practice(fresh = false, expectedVersion = lastVersion) {
  return withPractice(() => {
    const saved = loadPractice()
    if (saved && !fresh) return present(saved)
    if (saved && expectedVersion !== undefined && saved.version !== expectedVersion) throw conflict()
    const game = create(
      training,
      { id: training, name: 'Você' },
      { name: 'Partida de treino', rounds: 8, hours: 168 },
    )
    join(game, { id: 'bot1', name: 'Bia' })
    join(game, { id: 'bot2', name: 'Caio' })
    act(game, training, { type: 'start' }, Date.now())
    // O reinício também avança a versão para invalidar ações pendentes do treino anterior.
    return persist(game, saved?.version)
  })
}
export function listenPractice(update: (next: Room) => void) {
  const sync = () => {
    const saved = loadPractice()
    if (saved && saved.version !== lastVersion) update(present(saved))
  }
  const storage = (e: StorageEvent) => {
    if (e.key === demoKey && e.storageArea === localStorage) sync()
  }
  window.addEventListener('storage', storage)
  window.addEventListener('focus', sync)
  sync()
  return () => {
    window.removeEventListener('storage', storage)
    window.removeEventListener('focus', sync)
  }
}
export function playDemo(action?: Action, expectedVersion = lastVersion) {
  return withPractice(() => {
    const saved = loadPractice()
    if (!saved) throw conflict()
    if (saved.version !== expectedVersion) {
      if (action) throw conflict()
      return present(saved)
    }
    const { game, version } = saved
    if (!action && (game.status !== 'playing' || game.players[game.turn].id === training)) return present(saved)
    const now = Date.now()
    if (game.deadline !== null && game.deadline <= now) game.deadline = now + game.hours * HOUR
    act(game, action ? training : game.players[game.turn].id, action ?? botAction(game), now)
    return persist(game, version)
  })
}
function botAction(demo: Game): Action {
  const player = demo.players[demo.turn]
  let bot: Action = demo.stage === 'roll' ? { type: 'roll' } : { type: player.cash > 550 ? 'buy' : 'pass' }
  // Bia protege o caixa e investe. Caio encurta a jogada quando está perto do festival.
  if (demo.stage === 'roll') {
    const reply = botResponse(demo, player.id)
    if (reply) return reply
    const closeToFestival = regionOf(player.pos) === festival(demo.round) && !wonFestival(player, demo.round)
    if (
      player.perks?.stroll ||
      player.perks?.minimum ||
      (player.id === 'bot2' && (closeToFestival || player.cash < 250))
    )
      bot = { type: 'roll', dice: 1 }
    if (!demo.improved && demo.round < demo.rounds) {
      const reserve = bill(demo, player.id) + (player.id === 'bot1' ? 380 : 590)
      const lots = holdings(demo, player.id).sort((i, j) => rent(demo, j) - rent(demo, i))
      const repair = lots.find((i) => !!demo.lots[i].damage)
      for (const tile of repair !== undefined ? [repair] : lots) {
        const op = operations(demo, tile).find(
          (o) => o.type !== 'mortgage' && player.cash - o.price >= reserve,
        )
        if (op) {
          bot = { type: op.type, tile }
          break
        }
      }
    }
  }
  if (demo.stage === 'route') {
    const fast =
      player.perks?.passes ||
      (player.cash > shortcutFare + 250 && Math.random() < (player.id === 'bot1' ? 0.34 : 0.56))
    bot = { type: 'route', way: fast ? 1 : 0 }
  }
  if (demo.stage === 'rent') bot = { type: player.cash >= rentDue(demo, player) ? 'pay' : 'default' }
  if (demo.stage === 'manage') {
    const op = operations(demo, player.pos).find(
      (op) => op.type !== 'mortgage' && player.cash - op.price > 400,
    )
    bot = op ? { type: op.type, tile: player.pos } : { type: 'pass' }
  }
  return bot
}
