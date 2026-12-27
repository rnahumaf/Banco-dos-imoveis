// npx tsx scripts/simulate-dice.ts [quantidade de sementes] [primeira semente]
import assert from 'node:assert/strict'
import { act, create, join } from '../shared/game'
import { circuitLaps, routeOf, circuitWinners, lapBonus } from '../shared/circuit'
import { statusOf, type Advance } from '../shared/circuit-events'
import { planCircuit } from '../shared/circuit-bots'

const count = Number(process.argv[2] ?? 512)
const start = Number(process.argv[3] ?? 0)
assert.ok(Number.isInteger(count) && count > 0 && Number.isInteger(start) && start >= 0 && start + count <= 2 ** 32)
const kinds = ['rápido', 'ganho', 'só dado'] as const
type Plan = typeof kinds[number]
const faces = [0, 0, 0, 0, 0, 0]
let games = 0, turns = 0, longest = 0, paddle = 0, ends = 0, ties = 0
const stats = kinds.map(() => ({ games: 0, wins: 0 }))

function match(order: Plan[], seed: number) {
  const g = create('SIM', { id: '0', name: 'Ana' }, { name: 'Manaus', world: 'circuit', dice: true, hours: 1, rounds: 0 })
  g.circuit = { city: { players: {}, die: 0 } } // Simulação histórica da V16.
  for (let i = 1; i < order.length; i++) join(g, { id: String(i), name: 'Colega ' + i })
  act(g, '0', { type: 'start' }, 0)
  const pick = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor(seed * n / 2 ** 32)
  }
  let moves = 0
  while (g.status === 'playing') {
    const actor = g.players[g.turn]
    const plan = order[g.turn]
    const previous = g.players.map(q => q.laps!)
    const cash = actor.cash
    act(g, actor.id, { type: 'rollDie' }, ++moves, pick)
    const steps = g.circuit!.city!.die!
    faces[steps - 1]++
    const action: Advance = plan === 'só dado' ? { type: 'advance', steps } : planCircuit(g, plan)
    // Mesmo dado e mesmo sorteio de evento em cada assento, ainda que a casa seja fixa.
    const draw = pick(6)
    act(g, actor.id, action, moves, () => draw)
    const last = g.circuit!.last!
    if (last.power === 'paddle') paddle++
    assert.equal(last.bonus, (actor.laps! - previous[Number(actor.id)]) * lapBonus)
    assert.equal(cash + last.bonus + last.result.coins, actor.cash)
    assert.equal(last.steps, steps)
    assert.equal(last.n, moves)
    assert.equal(g.circuit!.city!.die, 0)
    assert.ok(g.players.every((q, i) => q.cash >= 0 && q.pos >= 0 && q.pos < routeOf(g).length &&
      q.laps! >= previous[i] && q.laps! <= previous[i] + 1 && statusOf(g, q.id).hand.length <= 2))
    assert.ok(moves < 2 * routeOf(g).length * circuitLaps * order.length)
  }
  assert.equal(g.status, 'finished')
  const winners = circuitWinners(g)
  const arrivals = g.players.filter(q => q.laps === circuitLaps)
  assert.ok(arrivals.length)
  if (winners.length > 1) ties++
  if (winners.some(q => arrivals.includes(q))) ends++
  longest = Math.max(longest, moves)
  turns += moves
  games++
  for (const plan of order) stats[kinds.indexOf(plan)].games++
  for (const p of winners) stats[kinds.indexOf(order[Number(p.id)])].wins += 1 / winners.length
}

for (let seed = start; seed < start + count; seed++) {
  for (let size = 2; size <= 6; size++) {
    // Cada perfil passa pelo mesmo assento nos três jogos de cada mesa.
    for (let rotation = 0; rotation < kinds.length; rotation++) {
      const order = Array.from({ length: size }, (_, i) => kinds[(i + rotation) % kinds.length])
      match(order, Math.imul(seed + 1, 2654435761) ^ size)
    }
  }
}
const winRate = stats.map((s, i) => [kinds[i], (100 * s.wins / s.games).toFixed(2) + '%'])
console.log({ games, turns, longest, faces, paddle, ties, ends, winRate })
