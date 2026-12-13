import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  act,
  board,
  cost,
  create,
  expire,
  join,
  operations,
  rent,
  rentDue,
  shortcutFare,
  view,
  defaultCost,
  arrears,
  repairCost,
  strollReward,
  type Game,
} from '../shared/game'
import { adjustedSteps, attraction, toward, activePerks } from '../shared/attractions'
import { exits, forks, stretch, remaining } from '../shared/routes'
import { routeInfo } from '../src/attraction'
import { changeInProperty } from '../src/ownership'

function offer(tile: number, n = 3) {
  const person = (i: number) => ({ id: String(i), name: 'Pessoa ' + i })
  const g = create('SALA', person(0), { hours: 24, rounds: 8, name: 'Viagem' })
  for (let i = 1; i < n; i++) join(g, person(i))
  act(g, '0', { type: 'start' }, 0)
  g.players[0].pos = tile
  g.stage = 'buy'
  g.last = { id: '0', n: 1, dice: [1], from: tile }
  return g
}
const buy = (g: Game) => act(g, '0', { type: 'buy' }, 1)
test('Cada um dos 24 imóveis tem uma atração na compra e em cada nova estrela', () => {
  const titles = new Set<string>()
  for (const [i, t] of board.entries()) {
    if (!t.price) continue
    const g = offer(i)
    titles.add(attraction(i, 0).title)
    for (let level = 0; level <= 2; level++) {
      const before = structuredClone(view(g, '0', level))
      if (!level) buy(g)
      else {
        g.turn = 0
        g.improved = false
        assert.ok(attraction(i, level).amount > attraction(i, level - 1).amount)
        act(g, '0', { type: 'improve', tile: i }, 2 + level)
      }
      const special = changeInProperty(before, view(g, '0', level + 1))?.special
      assert.equal(special?.serial, level + 1, t.name)
      assert.equal(special?.tile, i)
      assert.equal(special?.level, level)
      assert.ok(special?.detail)
      assert.ok(g.log.some((line) => line.includes(attraction(i, level).title)))
    }
  }
  assert.equal(titles.size, 24)
})
test('Passar, ficar sem saldo ou respeitar a reserva deixa o imóvel disponível', () => {
  for (const mode of ['pass', 'cash', 'reserve']) {
    const g = offer(2)
    if (mode === 'cash') {
      g.stage = 'roll'
      g.players[0].pos = 0
      g.players[0].cash = 10
      act(g, '0', { type: 'roll' }, 1, () => 0)
      act(g, '0', { type: 'route', way: 0 }, 2)
    } else if (mode === 'reserve') {
      g.rules['0'].reserve = 1600
      expire(g, g.deadline!)
    } else act(g, '0', { type: 'pass' }, 1)
    assert.equal(g.turn, 1)
    assert.deepEqual(g.lots, {})
    assert.equal(g.special, undefined)
    assert.equal(g.players[1].cash, 1800)
    assert.equal(g.players[2].cash, 1800)
  }
})
test('O concerto vai e volta pelas pistas, sem ultrapassar a entrada ou disparar outras casas', () => {
  const g = offer(2, 6)
  g.players.forEach((p, i) => (p.pos = [2, 23, 5, 6, 10, 4][i]))
  g.players[5].out = true
  g.players[1].debt = 70
  buy(g)
  const moves = g.special!.moves!
  assert.deepEqual(moves[0], { id: '1', from: 23, path: [0, 1, 2] })
  assert.deepEqual(moves[1], { id: '2', from: 5, path: [4, 3, 2] })
  assert.deepEqual(moves[2].path, [5, 4, 3, 2])
  assert.equal(moves[3].path.length, 5)
  assert.equal(g.players[5].pos, 4)
  assert.equal(g.players[1].debt, 70)
  assert.ok(g.players.slice(1).every((p) => p.cash === 1800 && !p.stamps))
  assert.equal(g.stage, 'roll')
  assert.equal(g.turn, 1)
  assert.equal(g.last?.travel, undefined)
  for (let from = 0; from < board.length; from++) {
    for (const destination of [2, 22]) {
      const path = toward(from, destination, board.length)
      let at = from
      for (const next of path) {
        assert.ok(exits(at).includes(next) || exits(next).includes(at))
        at = next
      }
      assert.equal(at, destination)
      assert.equal(new Set(path).size, path.length)
    }
  }
})
test('O Cristo reduz uma única rolagem, mesmo após recarregar e com bônus guardados', () => {
  for (const dice of [1, 2] as const)
    for (let i = 1; i <= 6 * dice; i++) {
      if (dice === 2 && i === 1) continue
      const g = offer(23)
      g.players[0].perks = { boost: 2, minimum: 4 }
      buy(g)
      const saved: Game = JSON.parse(JSON.stringify(g))
      saved.turn = 0
      const p = saved.players[0]
      const first = dice === 1 ? i : Math.min(i - 1, 6)
      const numbers = [first, i - first]
      act(saved, '0', { type: 'roll', dice }, 2, () => numbers.shift()! - 1)
      assert.equal(saved.last!.steps, Math.ceil(i / 2))
      assert.equal(saved.last!.modifier, 'Vista do Corcovado')
      assert.equal(remaining(saved.last!), Math.ceil(i / 2) - 1)
      assert.equal(p.perks!.slow, undefined)
      assert.equal(adjustedSteps(5, p.perks), 7)
      assert.equal(p.cash, 1800 - board[23].price + 35 + 300 + (dice === 1 ? strollReward : 0))
    }
})
test('A compra por prazo e a estrela da colheita ativam a atração. A hipoteca e o reparo não repetem o efeito', () => {
  const g = offer(17)
  expire(g, g.deadline!)
  assert.equal(g.players[0].perks?.passes, 1)
  g.turn = 0
  g.players[0].pos = 18
  act(g, '0', { type: 'roll' }, g.deadline! - 10, () => 0)
  act(g, '0', { type: 'route', way: 1 }, g.deadline! - 9)
  assert.equal(g.players[0].cash, 1800 - board[17].price)
  assert.equal(g.players[0].perks?.passes, 2)
  assert.equal(g.special?.serial, 2)
  assert.match(g.last!.event!.detail, /Ponte aberta/)
  g.lots[17].damage = 1
  for (const type of ['repair', 'mortgage', 'redeem'] as const) {
    g.turn = 0
    g.improved = false
    act(g, '0', { type, tile: 17 }, g.deadline! - 1)
    assert.equal(g.special?.serial, 2)
  }
})
test('O resumo compara trechos inteiros e os passos valem nas duas rotas. O passe só vale na direita', () => {
  for (const fork of forks) {
    assert.equal(stretch(fork, 0).distance, 6)
    assert.equal(stretch(fork, 1).distance, 4)
    for (const way of [0, 1] as const) {
      const g = offer(fork)
      const p = g.players[0]
      p.perks = { passes: 1 }
      g.stage = 'roll'
      act(g, '0', { type: 'roll' }, 1, () => 0)
      assert.equal(g.stage, 'route')
      const facts = routeInfo(view(g, '0', 1), way)
      assert.equal(facts.offers, way ? '2 à venda' : '4 à venda')
      assert.equal(facts.price, way ? 'Passe grátis' : 'Grátis')
      g.last!.dice = [4, 6]
      g.last!.steps = 10
      assert.deepEqual(facts, routeInfo(view(g, '0', 1), way))
      act(g, '0', { type: 'route', way }, 2)
      assert.equal(remaining(g.last!), way ? 6 : 4)
      assert.equal(p.perks.passes, way ? 0 : 1)
      assert.equal(p.cash, fork === 18 ? 2100 : 1800)
      if (way === 1) assert.equal(routeInfo(view(g, '0', 1), 1).price, 'R$ ' + shortcutFare)
    }
  }
  const g = offer(0)
  g.lots = {
    1: { owner: '0', level: 1 },
    2: { owner: '1', level: 1 },
    4: { owner: '2', level: 1, mortgage: 100 },
    5: { owner: '2', level: 0, damage: 2 },
  }
  const info = routeInfo(view(g, '0', 1), 0)
  assert.equal(info.offers, '0 à venda')
  assert.equal(info.rentals, '1 cobra aluguel')
})
test('Cobertura do farol, bilheteria do museu e muralha só valem na cobrança correspondente', () => {
  for (const refuse of [false, true]) {
    const g = offer(4)
    buy(g)
    const [p, owner] = g.players
    owner.perks = { income: 45, protection: 1 }
    p.pos = 19
    g.lots[19] = { owner: owner.id, level: 1 }
    g.turn = 0
    g.stage = 'rent'
    const due = rent(g, 19) - 40
    assert.equal(rentDue(g, p), due)
    assert.equal(defaultCost(g, p), arrears(due, 19) - repairCost(19))
    const cash = p.cash
    act(g, '0', { type: refuse ? 'default' : 'pay' }, 2)
    assert.equal(owner.cash, 1800 + rent(g, 19) + 45)
    assert.equal(p.cash, refuse ? cash : cash - due)
    assert.equal(p.debt ?? 0, refuse ? Math.round(1.2 * due) : 0)
    assert.equal(p.perks?.cover, undefined)
    assert.equal(owner.perks.income, undefined)
    assert.equal(owner.perks.protection, refuse ? 0 : 1)
    assert.equal(g.lots[19].damage, undefined)
  }
})
test('O desconto vale só na próxima melhoria paga e o mutirão repara o imóvel danificado', () => {
  const g = offer(29)
  buy(g)
  g.turn = 0
  g.lots[11] = { owner: '0', level: 0 }
  g.lots[1] = { owner: '0', level: 0, damage: 2 }
  assert.equal(operations(g, 11)[0].price, cost(11) - 35)
  const previous = structuredClone(view(g, '0', 1))
  act(g, '0', { type: 'improve', tile: 11 }, 3)
  assert.equal(g.lots[1].damage, 0)
  assert.equal(changeInProperty(previous, view(g, '0', 2))?.tile, 11)
  assert.equal(operations(g, 11)[0].price, cost(11))
  assert.deepEqual(activePerks(g.players[0].perks), [])
})
