// npx tsx scripts/simulate-circuit.ts [quantidade de sementes] [primeira semente]
// Cada ordem inicial é sorteada e depois rodada por todos os assentos.
// A mesma semente dá a cada assento o mesmo sorteio na mesma rodada.
import assert from 'node:assert/strict'
import { act, create, join, type Game } from '../shared/game'
import { bestCircuitStep, circuitLaps, circuitSteps, circuitTiles, circuitWinners, previewCircuit } from '../shared/circuit'

const plans = [5, 'rápido', 'ganho', 'seguro', 'risco', 'reativo'] as const
type Plan = typeof plans[number] | number
const label = (plan: Plan) => typeof plan === 'number' ? 'sempre ' + plan : plan

// Mulberry32. O sorteio de ordem usa uma sequência separada da sorte das casas.
function random(seed: number) {
  return (n: number) => {
    seed = (seed + 0x6d2b79f5) >>> 0
    let x = Math.imul(seed ^ (seed >>> 15), seed | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return Math.floor(((x ^ (x >>> 14)) >>> 0) * n / 2 ** 32)
  }
}

// Todos conhecem as possibilidades da casa e o bônus. Em empate, avançam mais.
function choose(g: Game, plan: Plan) {
  if (typeof plan === 'number') return plan
  const p = g.players[g.turn]
  if (plan === 'reativo') {
    const rival = Math.max(...g.players.filter((q) => q !== p).map((q) => q.cash))
    plan = p.cash > rival ? 'seguro' : p.cash < rival ? 'risco' : 'ganho'
  }
  if (plan === 'rápido' || plan === 'ganho') return bestCircuitStep(p, plan === 'rápido')
  let best = -Infinity, steps = 0
  for (const n of circuitSteps) {
    const { tile, bonus } = previewCircuit(p, n)
    const values = tile.outcomes.map((o) => o.coins)
    const value = plan === 'seguro' ? Math.min(...values) : Math.max(...values)
    if (value + bonus >= best) {
      best = value + bonus
      steps = n
    }
  }
  return steps
}

function play(order: Plan[], seed: number) {
  const g = create('SIM', { id: '0', name: label(order[0]) }, { name: 'Circuito', hours: 1, rounds: 0, world: 'circuit' })
  for (let i = 1; i < order.length; i++) join(g, { id: String(i), name: label(order[i]) })
  const roll = random(seed)
  act(g, '0', { type: 'start' }, 0, roll)
  let turns = 0
  while (g.status === 'playing') {
    const p = g.players[g.turn]
    const steps = choose(g, order[g.turn])
    // Consumir um sorteio até nas casas fixas impede que uma rota desloque a sorte das outras.
    const draw = roll(2 ** 32) / 2 ** 32
    act(g, p.id, { type: 'advance', steps }, ++turns, (n) => Math.floor(draw * n))
    assert.ok(p.cash >= 0, 'O saldo ficou negativo.')
    assert.ok(turns <= circuitLaps * circuitTiles.length * order.length, 'Partida sem progresso.')
  }
  assert.equal(g.status, 'finished')
  const arrivals = g.players.filter((p) => p.laps === circuitLaps)
  assert.equal(arrivals.length, 1)
  return { turns, finish: order[+arrivals[0].id], winners: circuitWinners(g).map((p) => order[+p.id]) }
}

const count = Number(process.argv[2] ?? 512)
const start = Number(process.argv[3] ?? 0)
assert.ok(Number.isInteger(count) && count > 0 && Number.isInteger(start) && start >= 0 && start + count <= 2 ** 32,
  'Use uma quantidade positiva e sementes inteiras de 0 a 4294967295.')
const rate = (n: number, games: number) => (100 * n / games).toFixed(1).replace('.', ',') + '%'
let total = 0
function series(group: readonly Plan[]) {
  const games = count * group.length
  const stats = new Map(group.map((p) => [p, { wins: 0, finishes: 0 }]))
  let ties = 0, turns = 0, wonAtFinish = 0
  for (let seed = start; seed < start + count; seed++) {
    const shuffle = random(seed ^ 0x9e3779b9)
    const order = [...group]
    for (let i = order.length - 1; i > 0; i--) {
      const j = shuffle(i + 1)
      const p = order[i]
      order[i] = order[j]
      order[j] = p
    }
    for (let i = 0; i < order.length; i++) {
      const result = play(order, seed)
      turns += result.turns
      stats.get(result.finish)!.finishes++
      if (result.winners.length > 1) ties++
      if (result.winners.includes(result.finish)) wonAtFinish++
      for (const plan of result.winners) stats.get(plan)!.wins += 1 / result.winners.length
      order.push(order.shift()!)
    }
  }
  total += games
  const rows = [...stats].map(([plan, s]) => ({
    perfil: label(plan), vitórias: rate(s.wins, games), completou: rate(s.finishes, games),
  }))
  if (group.length === 2) {
    console.log(rows.map((r) => r.perfil + ' ' + r.vitórias).join(' × '))
  } else {
    const mean = (turns / games).toFixed(1).replace('.', ',')
    console.log(`${games} partidas · ${mean} turnos em média · empates ${rate(ties, games)}` +
      ` · vitória de quem completou as três voltas ${rate(wonAtFinish, games)}`)
    console.table(rows)
  }
}

console.log(`Sementes de ${start} a ${start + count - 1} · ${count * 2} partidas por confronto direto`)
for (const [i, a] of plans.entries()) {
  for (const b of plans.slice(i + 1)) series([a, b])
}
for (const fixed of circuitSteps.filter((n) => n !== 5)) {
  series([fixed, 'rápido'])
  series([fixed, 'ganho'])
}
series(plans.slice(0, 4))
series(plans.slice(1, 5))
series(plans)
console.log(`${total} partidas · Cada empate divide a vitória igualmente. Os perfis simulados não estimam o comportamento humano.`)
