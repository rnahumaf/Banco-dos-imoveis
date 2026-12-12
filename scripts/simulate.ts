// Compara estratégias com os mesmos dados por pessoa e por rodada, alternando quem começa.
import assert from 'node:assert/strict'
import {
  act,
  board,
  create,
  join,
  expire,
  festival,
  regionOf,
  wonFestival,
  ranking,
  operations,
  rent,
  worth,
  type Action,
  type Game,
  type Player,
} from '../shared/game'

function random(seed: number) {
  let s = seed >>> 0
  return (n: number) => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0
    return Math.floor((s / 4294967296) * n)
  }
}
type Plan =
  | 'esquerda'
  | 'direita'
  | 'misto'
  | 'recusar'
  | 'leiloar'
  | 'automático'
  | 'investir'
  | 'passeio'
  | 'festival'
function action(g: Game, p: Player, plan: Plan, pick: (n: number) => number): Action {
  const i = p.pos
  const improve = (j: number) =>
    operations(g, j).find((op) => op.type !== 'mortgage' && p.cash - op.price >= 300)
  switch (g.stage) {
    case 'route':
      return { type: 'route', way: plan === 'esquerda' ? 0 : plan === 'direita' ? 1 : (pick(2) as 0 | 1) }
    case 'rent':
      return { type: plan === 'recusar' || p.cash < rent(g, i) ? 'default' : 'pay' }
    case 'buy':
      return { type: plan !== 'leiloar' && p.cash - board[i].price >= 300 ? 'buy' : 'pass' }
    case 'manage': {
      const op = improve(i)
      return op ? { type: op.type, tile: i } : { type: 'pass' }
    }
    case 'roll':
      if (plan === 'investir' && !g.improved) {
        for (const j of board.keys()) {
          const op = g.lots[j]?.owner === p.id && improve(j)
          if (op) return { type: op.type, tile: j }
        }
      }
      const nearby = regionOf(p.pos) === festival(g.round) && !wonFestival(p, g.round)
      return { type: 'roll', dice: plan === 'passeio' || (plan === 'festival' && nearby) ? 1 : 2 }
  }
}
function match(plans: Plan[], rounds: number, run: number) {
  const seed = Math.imul(run + 5, 2654435761) >>> 0
  const offset = run % plans.length
  const actor = (i: number) => ({
    id: String((i + offset) % plans.length),
    name: 'P' + ((i + offset) % plans.length),
  })
  const g = create('SIM', actor(0), { name: 'Simulação', hours: 24, rounds })
  for (let i = 1; i < plans.length; i++) join(g, actor(i))
  act(g, g.admin, { type: 'start' }, 0)
  let turns = 0
  while (g.status === 'playing') {
    const p = g.players[g.turn],
      plan = plans[+p.id]
    const draw = random(seed ^ Math.imul(1 + g.round * 7 + Number(p.id), 2246822507))
    const clock = g.deadline!
    const keep = g.round
    assert.ok(++turns <= plans.length * rounds)
    if (plan === 'automático') assert.equal(expire(g, clock, draw), 1)
    else
      for (let n = 0; g.status === 'playing' && p === g.players[g.turn] && g.round === keep; n++) {
        assert.ok(n < 10, 'Turno sem saída')
        assert.equal(g.deadline, clock)
        act(g, p.id, action(g, p, plan, draw), clock - 1, draw)
      }
    assert.ok(g.players.every((person) => Number.isSafeInteger(person.cash) && person.cash >= 0))
  }
  const result = ranking(g)
  return {
    win: plans[+result[0].id],
    score: worth(g, result[0]) - worth(g, result[1]),
    turns,
    out: result.filter((p) => p.out).length,
  }
}
const samples = Number(process.argv[2] ?? 200)
assert.ok(Number.isInteger(samples) && samples > 0)
const scenarios: Plan[][] = [
  ['direita', 'esquerda'],
  ['recusar', 'misto'],
  ['leiloar', 'misto'],
  ['investir', 'misto'],
  ['esquerda', 'direita', 'misto'],
  ['passeio', 'misto'],
  ['festival', 'misto'],
  ['esquerda', 'direita', 'misto', 'passeio', 'festival'],
  ['investir', 'misto', 'recusar', 'automático'],
  ['esquerda', 'direita', 'misto', 'investir', 'recusar', 'automático'],
]
let turns = 0
for (const plans of scenarios) {
  for (const rounds of [8, 12, 20]) {
    const wins = new Map<Plan, number>()
    let diff = 0,
      out = 0
    for (let i = 0; i < samples; i++) {
      const stats = match(plans, rounds, i)
      turns += stats.turns
      wins.set(stats.win, (wins.get(stats.win) ?? 0) + 1)
      diff += stats.score
      out += stats.out
    }
    console.log(
      rounds +
        ' rodadas · ' +
        plans.map((p) => p + ' ' + (((wins.get(p) ?? 0) * 100) / samples).toFixed(1) + '%').join(' · ') +
        ' · vantagem média R$ ' +
        Math.round(diff / samples) +
        ' · eliminações ' +
        out,
    )
  }
}
console.log(scenarios.length * 3 * samples + ' partidas · ' + turns + ' turnos')
