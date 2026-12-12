import { act, create, join, view, type Action, type Game, type Room } from '../shared/game'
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
const demoKey = 'bdi:treino:v1'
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
  const bot: Action = demo.stage === 'roll' ? { type: 'roll' } : { type: player.cash > 550 ? 'buy' : 'pass' }
  demo.deadline = Date.now() + 7 * 86400000
  act(demo, id, action ?? bot, Date.now())
  return persist()
}
let sound: AudioContext | undefined
export function chime(type: 'roll' | 'click' | 'win' = 'click') {
  if (localStorage.getItem('bdi:silent') === '1' || !window.AudioContext) return
  sound ??= new AudioContext()
  const ctx = sound
  if (ctx.state === 'suspended') void ctx.resume()
  const notes =
    type === 'roll' ? [330, 440, 554, 659] : type === 'win' ? [392, 494, 587, 784, 988, 1175] : [560, 740]
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime + i * (type === 'click' ? 0.045 : 0.085)
    osc.type = 'sine'
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.07, t + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.19)
    osc.connect(gain).connect(ctx.destination)
    osc.start(t)
    osc.stop(t + 0.2)
  })
}
