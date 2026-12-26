import { journeys, remaining, exits } from '../shared/routes'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  act,
  arrears,
  bill,
  board,
  create,
  districtNames,
  expire,
  HOUR,
  isCity,
  regionOf,
  festivalPlace,
  festivalReward,
  festival,
  shortcutFare,
  strollReward,
  repairCost,
  join,
  nextTaxRound,
  ranking,
  rent,
  travelBudget,
  view,
  worth,
} from '../shared/game'

const user = (id: string) => ({ id, name: 'Nome ' + id, email: id + '@example.invalid' })
function setup(n = 3, edition: 9 | 10 | 11 = 11) {
  const g = create('ABCD2345ABCD', user('0'), { name: 'Partida', hours: 168, rounds: 8 })
  if (edition === 9) delete g.market
  if (edition === 10) delete g.market!.rules
  for (let i = 1; i < n; i++) join(g, user(String(i)))
  return g
}
test('lotação, exclusão, limites e privacidade', () => {
  const g = setup(6)
  assert.throws(() => join(g, user('6')))
  assert.throws(() => act(g, '1', { type: 'kick', target: '2' }, 0))
  assert.throws(() => act(g, '1', { type: 'start' }, 0))
  assert.throws(() => act(g, '0', { type: 'kick', target: '0' }, 0))
  act(g, '0', { type: 'kick', target: '1' }, 0)
  assert.throws(() => join(g, user('1')))
  join(g, user('6'))
  assert.equal(new Set(g.players.map((p) => p.color)).size, 6)
  const a = view(g, '0', 1)
  assert.ok(!('rules' in a || 'blocked' in a || JSON.stringify(a).includes('@')))
  assert.throws(() => create('a', user('0'), { name: 'teste', hours: 169, rounds: 12 }))
})
test('todas as jogadas param apenas em cada bifurcação real, sem revelar o futuro', () => {
  const stops = new Set<number>()
  for (let start = 0; start < board.length; start++)
    for (let n = 2; n <= 12; n++)
      for (const way of [0, 1] as const) {
        const g = setup()
        g.players[0].pos = start
        act(g, '0', { type: 'start' }, 0)
        const numbers = [Math.min(n - 1, 6) - 1, Math.max(n - 6, 1) - 1]
        act(g, '0', { type: 'roll' }, 1, () => numbers.shift() ?? 0)
        for (let j = 0; g.stage === 'route'; j++) {
          assert.ok(j < 4)
          const p = g.players[0]
          assert.equal(exits(p.pos).length, 2)
          const trip = g.last!
          assert.ok(remaining(trip) > 0 && !trip.travel && !trip.event)
          assert.equal(trip.path!.at(-1) ?? trip.from, p.pos)
          const before = trip.path!.length,
            next = exits(p.pos)[way]
          act(g, '0', { type: 'route', way }, 2 + j)
          assert.equal(trip.path![before], next)
        }
        let prev = start
        for (const i of g.last!.path!) {
          assert.ok(exits(prev).includes(i))
          prev = i
        }
        assert.equal(g.last!.path!.length, n)
        stops.add(prev)
      }
  assert.equal(stops.size, 36)
})
test('reconexão e segundo cruzamento não renovam prazo nem recalculam os dados', () => {
  const g = setup()
  act(g, '0', { type: 'start' }, 0)
  act(g, '0', { type: 'roll' }, 1, () => 5)
  act(g, '0', { type: 'route', way: 1 }, 2)
  const copy = structuredClone(g)
  assert.equal(copy.stage, 'route')
  assert.equal(copy.players[0].pos, 6)
  assert.deepEqual(copy.last!.path, [24, 25, 26, 6])
  assert.throws(() => act(copy, '1', { type: 'route', way: 0 }, 3))
  assert.throws(() => act(copy, '0', { type: 'route', way: 7 as 0 }, 3))
  act(copy, '0', { type: 'route', way: 0 }, 3)
  assert.equal(copy.players[0].pos, 12)
  assert.equal(copy.deadline, 168 * HOUR)
  assert.equal(expire(copy, copy.deadline!), 1)
  assert.equal(copy.players[0].pos, 14)
  assert.equal(copy.turn, 1)
})
test('prazo vencido resolve caminho e compra respeitando preferência do jogador', () => {
  const g = setup()
  act(g, '0', { type: 'start' }, 0)
  act(g, '0', { type: 'rules', rules: { reserve: 300, buy: true, way: 1 } }, 0)
  act(g, '0', { type: 'roll' }, 36, () => 1)
  assert.equal(expire(g, 168 * HOUR), 1)
  assert.equal(g.players[0].pos, 6)
  assert.equal(g.players[0].cash, 1800 + 150 - shortcutFare)
  assert.equal(g.players[0].stamps, undefined)
  assert.equal(g.last?.prize, undefined)
  assert.equal(g.last?.n, 1)
  assert.equal(g.turn, 1)
  assert.equal(g.deadline, 336 * HOUR)
})
test('viagens levam ao destino e permitem pagar o aluguel sem volta fictícia', () => {
  for (const [event, { to }] of Object.entries(journeys)) {
    const g = setup()
    act(g, '0', { type: 'start' }, 0)
    const from = Number(event)
    const origin = board.findIndex((_, i) => exits(i).some((j) => exits(j).includes(from)))
    assert.ok(origin >= 0)
    g.players[0].pos = origin
    g.lots[to] = { owner: '1', level: 1 }
    act(g, '0', { type: 'roll' }, 1, () => 0)
    while (g.stage === 'route') act(g, '0', { type: 'route', way: from >= 24 ? 1 : 0 }, 2)
    assert.equal(g.stage, 'rent')
    assert.equal(g.players[0].pos, to)
    assert.equal(g.last?.travel, from)
    act(g, '0', { type: 'pay' }, 3)
    const charge = from >= 24 ? shortcutFare : 0
    assert.equal(g.players[0].cash, 1800 - charge - rent(g, to))
    assert.equal(g.players[0].stamps, undefined)
    assert.equal(g.last?.prize, undefined)
    assert.equal(g.turn, 1)
  }
})
test('mina, colheita e volta pelas rotas internas', () => {
  const g = setup()
  act(g, '0', { type: 'start' }, 0)
  g.players[0].pos = 6
  g.players[1].pos = 18
  g.players[2].pos = 34
  g.lots[19] = { owner: '1', level: 0 }
  act(g, '0', { type: 'roll' }, 1, () => 0)
  act(g, '0', { type: 'route', way: 1 }, 2, () => 0)
  assert.equal(g.players[0].cash, 1800 - shortcutFare - 80)
  act(g, '1', { type: 'roll' }, 3, () => 0)
  act(g, '1', { type: 'route', way: 1 }, 4)
  assert.equal(g.lots[19].level, 1)
  act(g, '2', { type: 'roll' }, 5, () => 0)
  assert.equal(g.players[2].cash, 1800 + 300 + 60)
  assert.equal(g.players[2].pos, 0)
})
test('estado antigo preserva imóveis, compra pendente e regras sem caminho salvo', () => {
  const g = setup()
  act(g, '0', { type: 'start' }, 0)
  g.stage = 'buy'
  g.players[0].pos = 23
  g.last = { from: 17, id: '0', dice: [3, 3], n: 9 }
  act(g, '0', { type: 'buy' }, 1)
  assert.equal(g.lots[23].owner, '0')
  assert.equal(
    expire(g, g.deadline!, () => 0),
    1,
  )
  assert.equal(g.lots[2].owner, '1')
})
test('a oferta não estende o prazo e passar deixa o imóvel livre sem cobrar dos rivais', () => {
  const g = setup()
  act(g, '0', { type: 'start' }, 0)
  const when = 168 * HOUR
  assert.throws(() => act(g, '1', { type: 'roll' }, 1))
  act(g, '0', { type: 'roll' }, when - 1, () => 0)
  assert.equal(g.stage, 'route')
  act(g, '0', { type: 'route', way: 0 }, when - 1)
  assert.equal(g.stage, 'buy')
  assert.equal(g.deadline, when)
  assert.throws(() => act(g, '0', { type: 'buy' }, when))
  act(g, '0', { type: 'rules', rules: { reserve: 0, buy: false } }, 1)
  assert.equal(expire(g, when), 1)
  assert.equal(g.turn, 1)
  assert.equal(g.lots[2], undefined)
  assert.deepEqual(
    g.players.map((p) => p.cash),
    [1800, 1800, 1800],
  )
  assert.equal(g.deadline, 2 * when)
  assert.equal(expire(g, 2 * when - 1), 0)
})
test('aluguel de par, uma melhoria por turno e patrimônio', () => {
  const g = setup()
  act(g, '0', { type: 'start' }, 0)
  g.lots[1] = { owner: '0', level: 0 }
  g.lots[2] = { owner: '0', level: 0 }
  const before = worth(g, g.players[0])
  act(g, '0', { type: 'improve', tile: 2 }, 1)
  assert.throws(() => act(g, '0', { type: 'improve', tile: 1 }, 1))
  assert.equal(rent(g, 2), 165)
  assert.equal(worth(g, g.players[0]), before)
  g.players.forEach((p) => (p.pos = 0))
  act(g, '0', { type: 'roll' }, 2, () => 0)
  act(g, '0', { type: 'route', way: 0 }, 2)
  act(g, '0', { type: 'pass' }, 2)
  act(g, '1', { type: 'roll' }, 3, () => 0)
  act(g, '1', { type: 'route', way: 0 }, 3)
  act(g, '1', { type: 'pay' }, 4)
  assert.equal(g.players[1].cash, 1800 - 165)
  assert.equal(worth(g, g.players[0]), before + 165)
})
test('remover o jogador atual avança e encerra quando sobra um', () => {
  const g = setup()
  act(g, '0', { type: 'start' }, 0)
  act(g, '0', { type: 'roll' }, 1, () => 0)
  act(g, '0', { type: 'route', way: 0 }, 2)
  act(g, '0', { type: 'buy' }, 2)
  act(g, '1', { type: 'roll' }, 3, () => 1)
  act(g, '0', { type: 'kick', target: '1' }, 4)
  assert.equal(g.players[g.turn].id, '2')
  assert.equal(g.stage, 'roll')
  act(g, '0', { type: 'kick', target: '2' }, 5)
  assert.equal(g.status, 'finished')
  assert.equal(g.deadline, null)
})
test('partida desconectada completa todas as rodadas sem repetir o turno', () => {
  const g = setup(6)
  act(g, '0', { type: 'start' }, 0)
  assert.equal(expire(g, 168 * HOUR - 1), 0)
  assert.equal(
    expire(g, 168 * HOUR, () => 0),
    1,
  )
  assert.equal(g.players[0].cash, 1800 - board[2].price)
  assert.equal(
    expire(g, HOUR * 168 * 60, () => 0),
    47,
  )
  assert.equal(g.status, 'finished')
  assert.equal(g.round, 8)
  assert.equal(expire(g, Infinity), 0)
  assert.ok(ranking(g)[0].cash > 0)
})
test('visita, hipoteca, quitação e melhoria têm efeitos contábeis e limites', () => {
  const g = setup()
  act(g, '0', { type: 'start' }, 0)
  g.lots[2] = { owner: '0', level: 0 }
  g.lots[4] = { owner: '0', level: 0 }
  act(g, '0', { type: 'roll' }, 1, () => 0)
  act(g, '0', { type: 'route', way: 0 }, 2)
  assert.equal(g.stage, 'manage')
  assert.throws(() => act(g, '0', { type: 'mortgage', tile: 4 }, 3))
  const before = worth(g, g.players[0])
  act(g, '0', { type: 'mortgage', tile: 2 }, 3)
  assert.equal(g.players[0].cash, 1910)
  assert.equal(g.lots[2].mortgage, 121)
  assert.equal(worth(g, g.players[0]), before - 11)
  assert.equal(rent(g, 2), 0)
  act(g, '1', { type: 'roll' }, 4, () => 0)
  act(g, '1', { type: 'route', way: 0 }, 5)
  assert.equal(g.turn, 2)
  g.turn = 0
  assert.throws(() => act(g, '0', { type: 'improve', tile: 2 }, 5))
  assert.throws(() => act(g, '0', { type: 'mortgage', tile: 2 }, 5))
  act(g, '0', { type: 'redeem', tile: 2 }, 6)
  assert.equal(g.players[0].cash, 1789)
  assert.equal(rent(g, 2), 55)
  assert.throws(() => act(g, '0', { type: 'improve', tile: 2 }, 7))
  g.players[0].pos = 0
  act(g, '0', { type: 'roll' }, 8, () => 0)
  act(g, '0', { type: 'route', way: 0 }, 9)
  act(g, '0', { type: 'improve', tile: 2 }, 10)
  assert.equal(g.lots[2].level, 1)
  assert.equal(g.turn, 1)
})
test('inadimplência dispara os três eventos, reduz aluguel e gera dívida, até reparo e volta', () => {
  for (let kind = 0; kind < 3; kind++) {
    const g = setup()
    act(g, '0', { type: 'start' }, 0)
    g.lots[2] = { owner: '2', level: 0 }
    for (const id of ['0', '1']) {
      act(g, id, { type: 'roll' }, 1, () => 0)
      act(g, id, { type: 'route', way: 0 }, 2)
      assert.equal(g.stage, 'rent')
      const amount = rent(g, 2)
      act(g, id, { type: 'default' }, 3, () => kind)
      assert.equal(g.last!.event?.disaster, ['flood', 'slide', 'wind'][kind])
      assert.equal(g.players[Number(id)].debt, arrears(amount, 2))
      if (id === '0') assert.equal(rent(g, 2), 28)
    }
    assert.equal(rent(g, 2), 0)
    assert.equal(g.lots[2].damage, 2)
    act(g, '2', { type: 'repair', tile: 2 }, 4)
    assert.equal(rent(g, 2), 28)
    g.turn = 0
    g.players[0].pos = 22
    act(g, '0', { type: 'roll' }, 5, () => 0)
    assert.equal(g.players[0].debt, 0)
    assert.equal(g.players[0].cash, 2100 - 66 - repairCost(2))
  }
})
test('prazo de aluguel, remoção do credor e reforma automática', () => {
  const g = setup()
  act(g, '0', { type: 'start' }, 0)
  g.lots[2] = { owner: '2', level: 0 }
  g.players[0].cash = 10
  expire(g, g.deadline!, () => 0)
  assert.equal(g.lots[2].damage, 1)
  act(g, '1', { type: 'roll' }, g.deadline! - 1, () => 0)
  act(g, '1', { type: 'route', way: 0 }, g.deadline! - 1)
  act(g, '0', { type: 'kick', target: '2' }, g.deadline! - 1)
  assert.equal(g.turn, 0)
  assert.equal(g.stage, 'roll')
  g.lots[4] = { owner: '0', level: 0 }
  g.rules['0'].upgrade = true
  g.players[0].cash = 600
  expire(g, g.deadline!, () => 0)
  assert.equal(g.lots[4].level, 1)
})
function taxAtTurn(edition: 9 | 10 | 11) {
  const g = setup(2, edition)
  const [firstIncome, secondIncome] = { 9: [0, 0], 10: [10, 8], 11: [11, 10] }[edition]
  act(g, '0', { type: 'start' }, 0)
  g.lots[2] = { owner: '0', level: 1 }
  g.lots[4] = { owner: '0', level: 0, mortgage: 121 }
  g.turn = 1
  g.players[1].pos = 4
  act(g, '1', { type: 'roll' }, 1, () => 0)
  assert.equal(g.round, 2)
  assert.equal(g.players[0].cash, 1800 + firstIncome)
  g.turn = 1
  g.players[1].pos = 4
  act(g, '1', { type: 'roll' }, 2, () => 0)
  assert.equal(g.players[0].cash, 1800 + firstIncome + secondIncome - 20 - 13)
  assert.equal(g.round, 3)
  assert.equal(nextTaxRound(g, g.players[0]), 5)
  assert.equal(nextTaxRound(g, g.players[1]), 3)
  assert.equal(bill(g, '0'), 33)
  g.turn = 1
  g.round = 4
  g.players[1].pos = 4
  g.players[0].cash = 0
  act(g, '1', { type: 'roll' }, 3, () => 0)
  assert.ok(!g.lots[4])
  assert.ok(g.players[0].cash >= 0)
  g.turn = 1
  g.players[1].cash = 20
  g.players[1].pos = 10
  act(g, '1', { type: 'roll' }, 4, () => 0)
  assert.equal(g.status, 'finished')
}
function taxAfterElimination(edition: 9 | 10 | 11) {
  const g = setup(3, edition)
  act(g, '0', { type: 'start' }, 0)
  g.round = 2
  g.turn = 2
  g.players[2].pos = 4
  g.players[0].cash = 0
  g.lots[2] = { owner: '0', level: 0, mortgage: 121 }
  g.lots[1] = { owner: '1', level: 0 }
  act(g, '2', { type: 'roll' }, 1, () => 0)
  assert.equal(g.turn, 1)
  assert.equal(g.players[0].out, true)
  const balance = 1800 + { 9: 0, 10: 3, 11: 7 }[edition] - 11
  assert.equal(g.players[1].cash, balance)
  assert.equal(expire(g, 2), 0)
  assert.equal(g.players[1].cash, balance)
}
for (const edition of [9, 10, 11] as const) {
  test(`V${edition} · A renda entra antes do IPTU nas rodadas ímpares e a desvalorização não reduz o imposto`, () =>
    taxAtTurn(edition))
  test(`V${edition} · A eliminação por IPTU preserva a renda e a cobrança única de quem joga em seguida`, () =>
    taxAfterElimination(edition))
}
test('O passaporte antigo dá um único bônus e o festival muda os aluguéis por ilha', () => {
  const g = setup(3, 10)
  act(g, '0', { type: 'start' }, 0)
  g.players[0].stamps = [1, 2, 3]
  assert.equal(rent(g, 7), 75)
  assert.equal(rent({ ...g, round: 3 }, 7), 60)
  act(g, '0', { type: 'roll' }, 1, () => 0)
  act(g, '0', { type: 'route', way: 0 }, 2)
  assert.equal(g.players[0].cash, 2040)
  assert.equal(g.players[0].stamps!.length, 4)
  g.players[0].pos = 0
  g.stage = 'roll'
  act(g, '0', { type: 'roll' }, 3, () => 0)
  act(g, '0', { type: 'route', way: 0 }, 4)
  assert.equal(g.players[0].cash, 2040)
})

test('Passeio usa um único dado e só paga na rolagem válida, mesmo com desconexão', () => {
  const g = setup()
  act(g, '0', { type: 'start' }, 0)
  for (const dice of [-1, 0, 3, 1.5, '1', null]) {
    assert.throws(() => act(g, '0', { type: 'roll', dice: dice as 1 }, 1))
  }
  assert.equal(g.players[0].cash, 1800)
  act(g, '0', { type: 'roll', dice: 1 }, 1, () => 0)
  assert.equal(g.players[0].cash, 1800 + strollReward)
  assert.equal(g.stage, 'route')
  assert.equal(remaining(g.last!), 1)
  assert.deepEqual(g.last?.dice, [1])
  assert.throws(() => act(g, '0', { type: 'roll', dice: 1 }, 1))
  const saved: typeof g = JSON.parse(JSON.stringify(g))
  expire(saved, saved.deadline!, () => 5)
  assert.equal(saved.players[0].pos, 1)
  assert.equal(saved.players[0].cash, 1800 + strollReward - board[1].price + 30)
  assert.match(saved.special!.detail, /R\$ 30/)
  assert.equal(saved.turn, 1)
  expire(saved, saved.deadline!, () => 2)
  assert.equal(saved.last!.dice.length, 2)
})

test('Atalho desconta a tarifa uma vez por escolha e carrega o restante até a volta', () => {
  const g = setup()
  act(g, '0', { type: 'start' }, 0)
  const p = g.players[0]
  p.cash = 10
  act(g, '0', { type: 'roll' }, 1, () => 5)
  act(g, '0', { type: 'route', way: 1 }, 2)
  assert.equal(p.pos, 6)
  assert.equal(p.cash, 0)
  assert.equal(p.debt, shortcutFare - 10)
  assert.equal(worth(g, p), 10 - shortcutFare)
  g.rules['0'].way = 1
  expire(g, g.deadline!, () => 0)
  assert.equal(p.pos, 18)
  assert.equal(p.debt, shortcutFare * 3 - 10)
  assert.equal(p.cash, 150)
  g.turn = 0
  p.pos = 22
  act(g, '0', { type: 'roll' }, g.deadline! - 1, () => 0)
  assert.equal(p.debt, 0)
  assert.equal(p.cash, 150 + 300 - 3 * shortcutFare + 10)
})

test('O seguro paga uma vez ao dono e o visitante deve a multa e o reparo', () => {
  const g = setup()
  act(g, '0', { type: 'start' }, 0)
  g.lots[2] = { owner: '1', level: 0 }
  const price = rent(g, 2)
  act(g, '0', { type: 'roll' }, 1, () => 0)
  act(g, '0', { type: 'route', way: 0 }, 2)
  act(g, '0', { type: 'default' }, 3, () => 1)
  assert.equal(g.players[1].cash, 1800 + price)
  assert.equal(g.players[0].debt, Math.round(price * 1.2) + repairCost(2))
  assert.throws(() => act(g, '0', { type: 'default' }, 4))
  assert.equal(g.players[1].cash, 1800 + price)
})

test('Em salas antigas, o festival paga na chegada uma vez por edição, inclusive após viagem', () => {
  const g = setup(3, 9)
  act(g, '0', { type: 'start' }, 0)
  const p = g.players[0]
  function visit(round: number) {
    g.turn = 0
    g.round = round
    g.stage = 'roll'
    p.pos = 1
    const before = p.cash
    act(g, '0', { type: 'roll' }, 1, () => 0)
    assert.equal(g.last?.travel, 3)
    assert.equal(p.pos, 10)
    return p.cash - before
  }
  assert.equal(visit(1), festivalReward)
  assert.equal(visit(2), 0)
  assert.equal(visit(3), 0)
  assert.equal(visit(9), festivalReward)
})

test('O festival da cidade aumenta o aluguel do bairro sem pagar pela visita', () => {
  const g = setup()
  assert.ok(isCity(g))
  assert.deepEqual(districtNames, ['Orla', 'Centro', 'Vila das Artes', 'Vale do Café'])
  assert.deepEqual(
    [7, 1, 3, 5].map((round) => festivalPlace({ round, market: g.market })),
    ['na Orla', 'no Centro', 'na Vila das Artes', 'no Vale do Café'],
  )
  const p = g.players[0]
  p.pos = 6
  g.lots[7] = { owner: '1', level: 0 }
  act(g, '0', { type: 'start' }, 0)
  act(g, '0', { type: 'roll', free: true }, 1, () => 0)
  act(g, '0', { type: 'route', way: 0 }, 2)
  assert.equal(regionOf(p.pos), festival(g.round))
  assert.equal(rent(g, 7), 75)
  assert.equal(rent({ ...g, round: 3 }, 7), 60)
  assert.equal(travelBudget(g).bonus, 0)
  act(g, '0', { type: 'visit', mode: 'enter' }, 3)
  assert.equal(g.stage, 'rent')
  assert.equal(p.cash, 1800)
  assert.equal(p.stamps, undefined)
  assert.equal(p.festivalVisit, undefined)
  act(g, '0', { type: 'pay' }, 4)
  assert.equal(p.cash, 1725)
  assert.equal(g.players[1].cash, 1875)
})

test('O orçamento do balão prevê a missão e só inclui os prêmios antigos nas salas V9 e V10', () => {
  for (const edition of [9, 10, 11] as const) {
    const g = setup(3, edition)
    const p = g.players[0]
    p.pos = 1
    p.stamps = [0, 2, 3]
    p.mission = { from: 8, target: 10 }
    act(g, '0', { type: 'start' }, 0)
    act(g, '0', { type: 'roll', free: true }, 1, () => 0)
    act(g, '0', { type: 'step', index: 1 }, 2)
    const before = structuredClone(g)
    const expected = 60 + (edition === 11 ? 0 : 240 + festivalReward)
    assert.equal(isCity(g), edition === 11)
    assert.equal(travelBudget(g).bonus, 0)
    const forecast = travelBudget(view(g, '0', 2), true)
    assert.equal(forecast.bonus, expected)
    assert.deepEqual(g, before)
    act(g, '0', { type: 'visit', mode: 'enter' }, 3)
    assert.equal(p.pos, 10)
    assert.equal(p.cash, 1800 + expected)
    assert.equal(p.cash, forecast.cash)
    assert.deepEqual(p.completed, [8])
    assert.deepEqual(p.stamps, edition === 11 ? [0, 2, 3] : [0, 2, 3, 1])
    assert.equal(g.last?.prize, edition === 11 ? undefined : festivalReward)
    if (edition !== 11) assert.equal(festivalPlace(g), 'em Costa do Sol')
  }
})
