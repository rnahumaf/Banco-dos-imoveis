import {
  act,
  bill,
  festival,
  holdings,
  regionOf,
  shortcutFare,
  wonFestival,
  rent,
  operations,
  create,
  join,
  view,
  type Action,
  type Game,
  type Room,
} from '../shared/game'
export class ApiError extends Error {
  constructor(
    public status: number,
    msg: string,
  ) {
    super(msg)
  }
}
export async function api<T = void>(endpoint: string, data: object = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch('/api/' + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
  } catch {
    throw new Error('Sem conexão. Verifique sua internet e tente de novo.')
  }
  const value = await response.json().catch(() => {
    throw new Error('O servidor está indisponível. Tente novamente.')
  })
  if (!response.ok) throw new ApiError(response.status, (value as { error: string }).error)
  return value as T
}
export const training = 'treino'
const demoKey = 'bdi:treino:v3'
let demo: Game
export function practice(fresh = false) {
  const saved = localStorage.getItem(demoKey)
  if (!fresh && saved) demo = JSON.parse(saved)
  else {
    demo = create(
      training,
      { id: training, name: 'Você' },
      { name: 'Partida de treino', rounds: 8, hours: 168 },
    )
    join(demo, { id: 'bot1', name: 'Bia' })
    join(demo, { id: 'bot2', name: 'Caio' })
    demo.rules.bot1.bid = 100
    act(demo, training, { type: 'start' }, Date.now())
  }
  return persist()
}
function persist(): Room {
  localStorage.setItem(demoKey, JSON.stringify(demo))
  return structuredClone(view(demo, training, demo.last?.n ?? 0))
}
export function playDemo(action?: Action) {
  const player = demo.players[demo.turn]
  const id = action ? training : player.id
  let bot: Action = demo.stage === 'roll' ? { type: 'roll' } : { type: player.cash > 550 ? 'buy' : 'pass' }
  // Bia protege o caixa e investe. Caio encurta a jogada quando está perto do festival.
  if (!action && demo.stage === 'roll') {
    const closeToFestival = regionOf(player.pos) === festival(demo.round) && !wonFestival(player, demo.round)
    if (player.id === 'bot2' && (closeToFestival || player.cash < 250)) bot = { type: 'roll', dice: 1 }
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
    const fast = player.cash > shortcutFare + 250 && Math.random() < (player.id === 'bot1' ? 0.34 : 0.56)
    bot = { type: 'route', way: fast ? 1 : 0 }
  }
  if (demo.stage === 'rent') bot = { type: player.cash >= rent(demo, player.pos) ? 'pay' : 'default' }
  if (demo.stage === 'manage') {
    const op = operations(demo, player.pos).find(
      (op) => op.type !== 'mortgage' && player.cash - op.price > 400,
    )
    bot = op ? { type: op.type, tile: player.pos } : { type: 'pass' }
  }
  demo.deadline = Date.now() + 7 * 86400000
  act(demo, id, action ?? bot, Date.now())
  return persist()
}
let sound: AudioContext | undefined
export function chime(type: 'roll' | 'click' | 'win' | 'travel' | 'bonus' | 'loss' | 'step' = 'click') {
  if (localStorage.getItem('bdi:silent') === '1' || !window.AudioContext) return
  sound ??= new AudioContext()
  const ctx = sound
  if (ctx.state === 'suspended') void ctx.resume()
  const notes = {
    roll: [330, 440, 554, 659],
    win: [392, 494, 587, 784, 988, 1175],
    click: [560, 740],
    travel: [261, 329, 392, 523, 659, 783, 1046],
    bonus: [784, 1046, 1318],
    loss: [349, 293, 196],
    step: [392],
  }[type]
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime + i * (type === 'click' ? 0.045 : 0.085)
    osc.type = type === 'loss' || type === 'travel' ? 'triangle' : 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(type === 'step' ? 0.028 : 0.07, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.19)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 0.2)
  })
}
