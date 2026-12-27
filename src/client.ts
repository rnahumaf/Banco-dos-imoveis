import {
  act,
  bill,
  festival,
  HOUR,
  holdings,
  isCity,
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
  type Options,
  type Room,
} from '../shared/game'
import { botResponse } from '../shared/proposals'
import { botManaus } from '../shared/manaus/economy'
import { autoAction } from '../shared/specials'
import { planCircuit } from '../shared/circuit-bots'
import { buildHeader } from '../shared/api'
import { build, checkRelease, gameKey } from './release'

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
      headers: { 'Content-Type': 'application/json', [buildHeader]: build },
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
  if (response.status === 412) void checkRelease()
  if (!response.ok) throw new ApiError(response.status, (value as { error: string }).error)
  return value as T
}
export const training = 'treino'
type World = Options['world']
export const worldOf = (game: Pick<Game, 'circuit' | 'manaus'>): World =>
  game.circuit ? 'circuit' : game.manaus ? 'manaus' : undefined
const practiceKey = (world: World) =>
  gameKey(world === 'circuit' ? 'treino:circuit:v1' : world === 'manaus' ? 'treino:manaus:v2' : 'treino:v3')
export const hasPractice = (world?: World) => localStorage.getItem(practiceKey(world)) !== null
const lastVersion = new Map<string, number>()
type Practice = { game: Game; version: number }

function loadPractice(key: string): Practice | undefined {
  const saved = localStorage.getItem(key)
  if (!saved) return
  const { version, ...game } = JSON.parse(saved) as Game & { version?: number }
  if (key !== practiceKey(worldOf(game)) || (game.manaus && game.manaus.version !== 2))
    throw new Error('Esta edição do treino precisa de outra versão do jogo. A partida foi preservada.')
  return { game, version: version ?? game.last?.n ?? 1 }
}
function present({ game, version }: Practice): Room {
  lastVersion.set(practiceKey(worldOf(game)), version)
  return view(game, training, version)
}
function conflict() {
  return new ApiError(409, 'O treino mudou em outra aba. Confira a jogada e tente novamente.')
}
function withPractice(key: string, job: () => Room): Promise<Room> {
  // A leitura, a decisão e a gravação compartilham o mesmo bloqueio entre abas.
  if (globalThis.navigator?.locks) return navigator.locks.request(key, async () => job())
  return Promise.resolve().then(job)
}
function persist(key: string, game: Game, previous?: number): Room {
  const version = (previous ?? 0) + 1
  const saved = JSON.stringify({ ...game, version })
  if (!globalThis.navigator?.locks && loadPractice(key)?.version !== previous) throw conflict()
  localStorage.setItem(key, saved)
  return present({ game, version })
}
export function practice(fresh = false, expectedVersion?: number, avatar?: number, world?: World) {
  const key = practiceKey(world)
  const expected = expectedVersion ?? lastVersion.get(key)
  return withPractice(key, () => {
    const saved = loadPractice(key)
    if (saved && !fresh) return present(saved)
    if (saved && expected !== undefined && saved.version !== expected) throw conflict()
    const game = create(
      training,
      { id: training, name: 'Você' },
      { name: 'Partida de treino', rounds: world ? 0 : 8, hours: 168, avatar, world, ...(world === 'circuit' && { dice: true }) },
    )
    // Se o jogador escolher o animal de um dos colegas, esse colega assume a capivara.
    join(game, { id: 'bot1', name: 'Bia' }, avatar === 1 ? 0 : undefined)
    join(game, { id: 'bot2', name: 'Caio' }, avatar === 2 ? 0 : undefined)
    act(game, training, { type: 'start' }, Date.now())
    // O reinício também avança a versão para invalidar ações pendentes do treino anterior.
    return persist(key, game, saved?.version)
  })
}
export function listenPractice(update: (next: Room) => void, world?: World) {
  const key = practiceKey(world)
  const sync = () => {
    const saved = loadPractice(key)
    if (saved && saved.version !== lastVersion.get(key)) update(present(saved))
  }
  const storage = (e: StorageEvent) => {
    if (e.key === key && e.storageArea === localStorage) sync()
  }
  window.addEventListener('storage', storage)
  window.addEventListener('focus', sync)
  sync()
  return () => {
    window.removeEventListener('storage', storage)
    window.removeEventListener('focus', sync)
  }
}
export function playDemo(action?: Action, expectedVersion?: number, world?: World) {
  const key = practiceKey(world)
  const expected = expectedVersion ?? lastVersion.get(key)
  return withPractice(key, () => {
    const saved = loadPractice(key)
    if (!saved) throw conflict()
    if (saved.version !== expected) {
      if (action) throw conflict()
      return present(saved)
    }
    const { game, version } = saved
    if (!action && (game.status !== 'playing' || game.players[game.turn].id === training)) return present(saved)
    const now = Date.now()
    if (game.deadline !== null && game.deadline <= now) game.deadline = now + game.hours * HOUR
    act(game, action ? training : game.players[game.turn].id, action ?? botAction(game), now)
    return persist(key, game, version)
  })
}
function botAction(demo: Game): Action {
  if (demo.manaus) return botManaus(demo)
  const player = demo.players[demo.turn]
  if (demo.circuit?.specials) {
    const action = autoAction(demo, true)
    if (action.type === 'throw') action.motion = crypto.getRandomValues(new Uint32Array(1))[0] || 1
    return action
  }
  if (demo.circuit?.city?.die === 0) return { type: 'rollDie' }
  if (demo.circuit) return planCircuit(demo, player.id === 'bot1' ? 'rápido' : 'ganho')
  let bot: Action = demo.stage === 'roll' ? { type: 'roll' } : { type: player.cash > 550 ? 'buy' : 'pass' }
  // Caio só busca o prêmio de visita nas partidas que ainda o pagam.
  if (demo.stage === 'roll') {
    const reply = botResponse(demo, player.id)
    if (reply) return reply
    const closeToFestival = !isCity(demo) && regionOf(player.pos) === festival(demo.round) && !wonFestival(player, demo.round)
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
