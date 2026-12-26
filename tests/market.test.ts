import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, board, create, expire, join, operations, ranking, rent, tax, value, view, worth } from '../shared/game'
import { closeMarket, marketQuote, onArrival, recordVisit } from '../shared/market'

function start() {
  const g = create('SIM', { id: 'a', name: 'A' }, { name: 'Mercado', hours: 1, rounds: 8 })
  join(g, { id: 'b', name: 'B' })
  act(g, 'a', { type: 'start' }, 0)
  return g
}

test('Os 24 imóveis têm atividade e as salas antigas mantêm a contabilidade anterior', () => {
  const g = start()
  const types = new Map<string, number>()
  for (const [i, tile] of board.entries()) {
    if (!tile.price) continue
    const { kind, demand } = marketQuote(g, i)
    assert.ok(kind)
    assert.equal(demand, 100)
    types.set(kind, (types.get(kind) ?? 0) + 1)
  }
  assert.deepEqual([...types.values()], [8, 8, 8])
  delete g.market
  g.lots[2] = { owner: 'a', level: 1 }
  const before = structuredClone(g)
  recordVisit(g, 2)
  assert.equal(closeMarket(g), undefined)
  assert.deepEqual(g, before)
  assert.equal(marketQuote(g, 2).rentFactor, 1)
  assert.equal(marketQuote(g, 2).income, 0)
  assert.equal(rent(g, 2), 110)
  assert.equal(value(g, 2), 330)
  assert.equal(tax(g, 2), 20)
})

test('A prévia da visita não altera a sala e coincide com a parada confirmada por uma missão', () => {
  const g = start()
  act(g, 'a', { type: 'roll', free: true }, 1, () => 0)
  act(g, 'a', { type: 'route', way: 0 }, 2)
  const forecast = marketQuote(onArrival(view(g, 'a', 1), 1), 1)
  assert.deepEqual(g.market!.visits, [])
  act(g, 'a', { type: 'visit', mode: 'mission' }, 3)
  assert.deepEqual(g.market!.visits, [1])
  assert.deepEqual(marketQuote(g, 1), forecast)
})

test('A escolha do rival muda a procura por ilha e atividade. Uma hipoteca retira a concorrência', () => {
  const g = start()
  g.lots[2] = { owner: 'b', level: 0 }
  const neutral = marketQuote(g, 2)
  recordVisit(g, 4)
  const island = marketQuote(g, 2)
  assert.equal(island.visits, 1)
  assert.equal(island.kindVisits, 0)
  assert.ok(island.nextDemand > neutral.nextDemand)
  recordVisit(g, 11)
  const sector = marketQuote(g, 2)
  assert.equal(sector.visits, 1)
  assert.equal(sector.kindVisits, 1)
  assert.ok(sector.nextDemand > island.nextDemand)
  assert.equal(sector.demand, neutral.demand)
  g.lots[26] = { owner: 'a', level: 0 }
  const competitor = marketQuote(g, 2)
  assert.equal(competitor.rivals, 1)
  assert.ok(competitor.nextDemand < sector.nextDemand)
  assert.ok(competitor.income < sector.income)
  act(g, 'a', { type: 'mortgage', tile: 26 }, 1)
  assert.deepEqual(marketQuote(g, 2), sector)
  assert.equal(marketQuote(g, 26).income, 0)
  assert.equal(marketQuote(g, 26).appreciation, 0)
})

test('A concorrência geral tem limite, mas um rival do mesmo setor ainda reduz a procura', () => {
  const g = start()
  for (const i of [1, 4]) g.lots[i] = { owner: 'b', level: 0 }
  const demand = marketQuote(g, 2).nextDemand
  g.lots[24] = { owner: 'b', level: 0 }
  assert.equal(marketQuote(g, 2).nextDemand, demand)
  g.lots[26] = { owner: 'b', level: 0 }
  assert.ok(marketQuote(g, 2).nextDemand < demand)
})

test('O fechamento paga e reavalia uma vez, preserva o IPTU e a previsão da próxima estrela', () => {
  const g = start()
  const p = g.players[0]
  g.lots[2] = { owner: 'a', level: 0 }
  const before = worth(g, p)
  recordVisit(g, 2)
  recordVisit(g, 2)
  const forecast = marketQuote(g, 2)
  assert.ok(forecast.income > 0 && forecast.appreciation > 0 && forecast.nextDemand > 100)
  assert.equal(rent(g, 2), 55)
  assert.ok(closeMarket(g))
  assert.equal(marketQuote(g, 2).demand, forecast.nextDemand)
  assert.equal(p.cash, 1800 + forecast.income)
  assert.equal(value(g, 2), 220 + forecast.appreciation)
  assert.equal(worth(g, p), before + forecast.income + forecast.appreciation)
  assert.equal(tax(g, 2), 13)
  assert.equal(rent(g, 2), Math.round(55 * forecast.nextDemand / 100))
  assert.equal(operations(g, 2).find((o) => o.type === 'mortgage')!.price, -Math.round(value(g, 2) / 2))
  const closed = structuredClone(g)
  assert.equal(closeMarket(g), undefined)
  assert.deepEqual(g, closed)
  g.round++
  const nextRent = rent(g, 2, { owner: 'a', level: 1 })
  act(g, 'a', { type: 'improve', tile: 2 }, 3)
  assert.equal(rent(g, 2), nextRent)
})

test('Danos reduzem a renda e a procura fraca desvaloriza até o limite, com recuperação possível', () => {
  const g = start()
  g.rounds = 20
  const lot = g.lots[2] = { owner: 'a', level: 0, damage: 0 }
  const full = marketQuote(g, 2)
  lot.damage = 1
  assert.ok(marketQuote(g, 2).income < full.income)
  lot.damage = 2
  assert.equal(marketQuote(g, 2).income, 0)
  assert.equal(marketQuote(g, 2).appreciation, 0)
  lot.damage = 0
  for (let round = 1; round <= 20; round++) {
    g.round = round
    recordVisit(g, round <= 10 ? 8 : 2)
    recordVisit(g, round <= 10 ? 8 : 2)
    closeMarket(g)
    if (round === 10) assert.ok(value(g, 2) < 220)
    assert.ok(Math.abs(value(g, 2) - 220) <= Math.round(220 * 0.22))
    assert.ok(g.market!.demand[2] >= 65 && g.market!.demand[2] <= 135)
  }
  assert.ok(value(g, 2) > 220)
})

test('O último ciclo automático entra no patrimônio antes da classificação final', () => {
  const g = start()
  g.round = g.rounds
  g.lots[2] = { owner: 'a', level: 0 }
  for (const p of g.players) p.pos = 4
  assert.equal(expire(g, g.deadline!, () => 0), 1)
  assert.deepEqual(g.market!.visits, [6])
  assert.equal(expire(g, g.deadline!, () => 0), 1)
  assert.equal(g.status, 'finished')
  assert.equal(g.market!.closed, g.rounds)
  assert.equal(g.market!.last[0].owner, 'a')
  assert.equal(g.players[0].cash, 1800 + 150 + g.market!.last[0].income)
  assert.equal(ranking(g)[0].id, 'a')
  const end = structuredClone(g)
  assert.equal(expire(g, Infinity), 0)
  assert.deepEqual(g, end)
})
