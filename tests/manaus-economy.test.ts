import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, create, expire, HOUR, join, ranking, RuleError, value, view, worth, type Action, type Game } from '../shared/game'
import { botManaus, cityEvent, investmentError, quote, travelOptions } from '../shared/manaus/economy'
import { links, places, routes } from '../shared/manaus/map'
import { catalog, legacyRank } from '../shared/manaus/projects'

const noDraw = () => assert.fail('O Legado não depende de sorteio.')
const tile = (key: string) => places.find((p) => p.key === key)!.id
const buy = { type: 'invest', tile: 1, operation: 'buy' } as const
const work = { ...buy, operation: 'work' } as const
const feira = { type: 'experience', activity: 'feira', choice: 0 } as const

function started(size = 2) {
  const g = create('SIM', { id: 'a', name: 'A' }, { name: 'Manaus', hours: 1, rounds: 0, world: 'manaus' })
  for (const id of 'bcdef'.slice(0, size - 1)) join(g, { id, name: id.toUpperCase() })
  act(g, 'a', { type: 'start' }, 0, noDraw)
  return g
}

function reject(g: Game, action: Action, id = g.players[g.turn].id, now = 1) {
  const before = structuredClone(g)
  assert.throws(() => act(g, id, action, now, noDraw), RuleError)
  assert.deepEqual(g, before)
}

test('Cada vez começa sem dados, com 8 deslocamentos e 4 PA independentes', () => {
  const g = started()
  const city = g.manaus!
  assert.equal(g.stage, 'explore')
  assert.equal(g.rounds, 0)
  assert.equal(city.version, 2)
  assert.ok(!('dice' in city))
  assert.equal(city.remaining, 8)
  assert.equal(city.actions, 4)
  assert.equal(g.players[0].cash, 620)
  reject(g, { type: 'roll' })
  reject(g, { type: 'end' }, 'b')
  reject(g, { type: 'end' }, 'a', HOUR)
  for (const path of [[], [0], [1, 0], [0, 500], [0, 1, 2.8]]) reject(g, { type: 'move', path })
  const path = [0, 1]
  act(g, 'a', { type: 'move', path }, 1)
  path[1] = 99
  assert.deepEqual(city.journey?.path, [0, 1])
  const first = city.journey!
  assert.equal(g.players[0].pos, 1)
  assert.equal(city.remaining, 8 - first.cost)
  reject(g, { type: 'move', path: [0, 1] })
  act(g, 'a', { type: 'move', path: [1, 0] }, 1)
  assert.equal(city.remaining, 8 - first.cost - city.journey!.cost)
  assert.equal(city.journey!.sequence, first.sequence + 1)
  assert.equal(city.actions, 4)
  act(g, 'a', { type: 'end' }, 2)
  assert.equal(city.remaining, 8)
  assert.equal(g.deadline, HOUR + 2)
  assert.equal(g.players[g.turn].id, 'b')
})

test('O expresso percorre ruas, abre um destino ou poupa ao menos dois pontos sem retirar rotas', () => {
  for (const flood of [true, false]) {
    for (const place of places) {
      const regular = routes(place.id, 8, flood)
      const options = travelOptions(place.id, 8, flood)
      assert.deepEqual(options.filter((r) => !r.express), regular)
      for (const { path, fare, cost } of options.filter((r) => r.express)) {
        const normal = regular.find((r) => r.path.at(-1) === path.at(-1))
        if (normal) assert.ok(normal.cost - cost >= 2)
        let distance = 0
        for (const [i, to] of path.slice(1).entries()) {
          const link = links.find(({ a, b }) => (a === path[i] && b === to) || (b === path[i] && a === to))!
          assert.equal(link.mode, 'rua')
          distance += link.cost
        }
        assert.equal(cost, Math.ceil(distance / 2))
        assert.equal(fare, 8 + 3 * distance)
      }
    }
  }
  const g = started()
  const express = travelOptions(0, 8, false).find((route) =>
    route.express && !routes(0, 8, false).some((r) => r.path.at(-1) === route.path.at(-1)))!
  assert.ok(express)
  reject(g, { type: 'move', path: express.path })
  reject(g, { type: 'move', path: [0, 1], express: true })
  const request = { type: 'move' as const, ...express, fare: 0, cost: 0 }
  g.players[0].cash = express.fare - 1
  reject(g, request)
  g.players[0].cash++
  act(g, 'a', request, 1)
  assert.equal(g.players[0].cash, 0)
  assert.equal(g.manaus!.remaining, 8 - express.cost)
  assert.equal(g.manaus!.journey?.express, true)

  const options = travelOptions(0, 8, false)
  const both = options.find((r) => r.express && options.some((s) => !s.express && s.path.join() === r.path.join()))!
  assert.ok(both)
  const normal = started()
  const faster = started()
  act(normal, 'a', { type: 'move', path: both.path }, 1)
  act(faster, 'a', { type: 'move', path: both.path, express: true }, 1)
  assert.ok(faster.manaus!.remaining >= normal.manaus!.remaining + 2)
  assert.equal(normal.players[0].cash - faster.players[0].cash, both.fare)
})

test('O servidor limita o alcance e debita a tarifa do barco mesmo com preço adulterado', () => {
  const g = started()
  const p = g.players[0]
  p.pos = tile('porto')
  const route = routes(p.pos, 8, false).find((r) => r.fare > 0)!
  assert.ok(route)
  const request = { type: 'move' as const, path: route.path, fare: 0, cost: 0 }
  p.cash = route.fare - 1
  reject(g, request)
  p.cash++
  g.manaus!.remaining = route.cost - 1
  reject(g, request)
  g.manaus!.remaining++
  act(g, 'a', request, 2)
  assert.equal(p.cash, 0)
  assert.equal(g.manaus!.remaining, 0)
  reject(g, { type: 'move', path: [...route.path].reverse() })
})

test('A compra, a visita e o trabalho cabem em quatro PA e não podem ser repetidos sem saldo', () => {
  const g = started()
  const p = g.players[0]
  reject(g, buy)
  reject(g, { ...buy, tile: 0 })
  act(g, 'a', { type: 'move', path: [0, 1] }, 2)
  const price = quote(g, 1).price
  p.cash = price - 1
  reject(g, buy)
  p.cash = price
  assert.equal(investmentError(view(g, 'a', 1), 'a', 1, 'buy'), undefined)
  act(g, 'a', buy, 3)
  assert.equal(p.cash, 0)
  assert.equal(value(g, 1), price)
  assert.equal(worth(g, p), price)
  assert.equal(g.manaus!.actions, 2)
  act(g, 'a', { type: 'move', path: [1, 0] }, 4)
  act(g, 'a', { type: 'move', path: [0, 1] }, 5)
  act(g, 'a', feira, 6)
  assert.equal(g.manaus!.actions, 1)
  assert.equal(worth(g, p), p.cash + price)
  reject(g, { ...feira, choice: 1 })
  act(g, 'a', work, 7)
  assert.equal(g.manaus!.actions, 0)
  reject(g, { ...buy, operation: 'sell' })
  act(g, 'a', { type: 'move', path: [1, 0] }, 8)
  act(g, 'a', { type: 'end' }, 9)
  assert.equal(g.manaus!.actions, 4)
  assert.equal(g.manaus!.visited, undefined)
  assert.equal(g.manaus!.worked, false)
  act(g, 'b', { type: 'move', path: [0, 1] }, 10)
  for (const operation of ['buy', 'upgrade', 'sell'] as const) reject(g, { ...buy, operation })
  const wage = quote(g, 1).work
  const before = g.players[1].cash
  act(g, 'b', work, 11)
  assert.equal(g.players[1].cash, before + wage)
  reject(g, work)
})

test('A reforma e a compra custam dois PA cada. A venda local custa um e respeita a cotação', () => {
  const g = started()
  const p = g.players[0]
  p.pos = 1
  act(g, 'a', buy, 1)
  const before = quote(g, 1)
  const upgrade = { ...buy, operation: 'upgrade' } as const
  act(g, 'a', upgrade, 2)
  assert.equal(g.manaus!.actions, 0)
  const after = quote(g, 1)
  assert.equal(after.value, before.value + before.upgrade)
  assert.equal(after.expected, before.upgradeExpected)
  assert.ok(after.maintenance > before.maintenance && after.net > before.net)
  reject(g, feira)
  act(g, 'a', { type: 'end' }, 3)
  act(g, 'b', { type: 'end' }, 4, noDraw)
  act(g, 'a', upgrade, 5)
  assert.equal(quote(g, 1).upgrade, 0)
  reject(g, upgrade)
  const cash = p.cash
  const offer = quote(g, 1)
  act(g, 'a', { ...buy, operation: 'sell' }, 6)
  assert.equal(g.manaus!.actions, 1)
  assert.equal(p.cash, cash + offer.sell)
  assert.equal(offer.sell, Math.round(offer.value * 0.9))
  assert.equal(g.lots[1], undefined)
  reject(g, buy)
})

test('Alta procura só gera prêmio de venda depois de duas ampliações', () => {
  const g = started()
  const hotel = tile('hotel-centro')
  const p = g.players[0]
  p.pos = hotel
  const base = quote(g, hotel)
  assert.ok(base.demand >= 130)
  assert.ok(base.sell < base.price)
  g.lots[hotel] = { owner: 'a', level: 1 }
  assert.equal(quote(g, hotel).salePercent, 90)
  g.lots[hotel].level++
  const premium = quote(g, hotel)
  assert.equal(premium.salePercent, 120)
  const cash = p.cash
  act(g, 'a', { type: 'invest', tile: hotel, operation: 'sell' }, 1)
  assert.equal(p.cash, cash + premium.sell)
  assert.equal(quote(g, hotel).salePercent, 90)
  act(g, 'a', { ...buy, tile: hotel }, 2)
  assert.equal(g.lots[hotel].level, 0)
  assert.equal(quote(g, hotel).salePercent, 90)
})

test('Descobertas ajudam turismo e hotelaria de quem investe e acompanham a troca de dono', () => {
  const g = started()
  const destination = tile('marina')
  const standard = quote(g, destination)
  g.manaus!.journals.a.discoveries = ['igapó', 'botos', 'pesquisa']
  assert.equal(quote(g, destination).demand, standard.demand + 3)
  g.lots[destination] = { owner: 'b', level: 0 }
  assert.equal(quote(g, destination).demand, standard.demand)
  g.lots[destination].owner = 'a'
  assert.equal(quote(g, destination).demand, standard.demand + 3)
})

test('Calendário, bairro, concorrentes e atividades complementares mudam a cotação pública', () => {
  const g = started()
  const initial = quote(g, 1)
  assert.deepEqual(quote(view(g, 'b', 1), 1), initial)
  g.round++
  assert.equal(quote(g, 1).demand, initial.nextDemand)
  assert.ok(initial.demand > initial.nextDemand)
  g.round = 1
  g.players[1].pos = tile('arena')
  const quiet = quote(g, 1)
  assert.ok(quiet.demand < initial.demand)
  g.lots[tile('sao-geraldo')] = { owner: 'b', level: 0 }
  const competition = quote(g, 1)
  assert.equal(competition.competition, 1)
  assert.ok(competition.net < quiet.net)
  g.lots[tile('carga')] = { owner: 'a', level: 0 }
  assert.ok(quote(g, 1).demand > competition.demand)
  assert.ok(quote(g, tile('carga')).demand > quote(g, tile('distrito')).demand)
  const station = tile('rodoviaria')
  const standard = quote(g, station)
  g.round = 5
  assert.ok(quote(g, station).demand > standard.demand)
  const towers = tile('torres')
  const growth = quote(g, towers).appreciation
  g.round = 6
  assert.ok(quote(g, towers).appreciation > growth)
  const marina = tile('marina')
  g.round = 7
  assert.ok(!cityEvent(g.round).flood)
  const lowWater = quote(g, marina)
  g.round = 4
  assert.ok(cityEvent(g.round).flood)
  assert.ok(quote(g, marina).net > lowWater.net)
})

test('Setores com números diferentes de endereços têm o mesmo limite de concorrência', () => {
  const g = started(6)
  const addresses = places.filter((place) => place.price)
  for (const { id } of addresses) g.lots[id] = { owner: 'a', level: 0 }
  for (const { id, sector } of addresses) {
    const q = quote(g, id)
    assert.equal(q.competition, addresses.filter((place) => place.sector === sector).length - 1)
    assert.ok(q.factors.includes('Concorrência −22'))
  }
  for (let round = 1; round <= 8; round++) {
    g.round = round
    for (const { id } of addresses) {
      const q = quote(g, id)
      assert.ok(q.demand >= 60 && q.demand <= 160)
      assert.ok(q.net === q.expected && q.expected >= 0)
      assert.ok(q.maintenance >= q.mitigation && q.upgradeExpected > q.expected)
      assert.ok(q.sell < q.value)
    }
  }
})

test('Renda, encargos, valorização e população seguem a prévia do fechamento sem sorteio', () => {
  const g = started()
  const home = tile('torres')
  const warehouse = tile('distrito')
  g.lots[home] = { owner: 'a', level: 1 }
  g.lots[warehouse] = { owner: 'b', level: 0 }
  act(g, 'a', { type: 'move', path: [0, 1] }, 1)
  const a = quote(g, home), b = quote(g, warehouse)
  assert.ok(a.community > 0 && a.nextPopulation > a.population)
  assert.ok(b.environment < 0 && b.mitigation > 0 && b.nextPopulation < b.population)
  const wealth = g.players.map((p) => worth(g, p))
  act(g, 'a', { type: 'end' }, 2)
  assert.deepEqual(g.players.map((p) => worth(g, p)), wealth)
  act(g, 'b', { type: 'end' }, 3, noDraw)
  for (const [i, q] of [a, b].entries()) {
    const after = quote(g, i ? warehouse : home)
    assert.equal(after.population, q.nextPopulation)
    assert.equal(after.demand, q.nextDemand)
    assert.equal(worth(g, g.players[i]), wealth[i] + q.revenue - q.maintenance + q.appreciation)
  }
  assert.equal(g.round, 2)
  assert.equal(g.status, 'playing')
})

test('Um projeto reconhecido tem efeito permanente no bairro e na cadeia de atendimento', () => {
  const g = started()
  const home = tile('flores')
  const before = quote(g, home)
  const project = catalog.find((p) => p.id === 'igarape')!
  g.manaus!.projects.push({ id: project.id, owner: 'a', stage: 3, started: 1, last: 3, contributions: [] })
  g.round = 3
  act(g, 'a', { type: 'move', path: [0, 1] }, 1)
  act(g, 'a', { type: 'end' }, 2)
  act(g, 'b', { type: 'end' }, 3, noDraw)
  const after = quote(g, home)
  assert.equal(after.projectIncome, project.effects.income)
  assert.equal(after.environment, before.environment + project.effects.environment)
  assert.ok(after.community > before.community && after.mitigation < before.mitigation)
  assert.ok(after.nextPopulation > before.nextPopulation)
  assert.equal(after.nextPopulation, quote(g, tile('arena')).nextPopulation)
  assert.equal(legacyRank(g, 'a'), 1)
  assert.equal(quote(g, tile('musa')).projectIncome, project.effects.income)
})

test('Os prazos limitam a automação à vez já iniciada e eliminam créditos em ciclos vazios', () => {
  const g = started(6)
  const initial = g.players[0].cash
  act(g, 'a', { type: 'rules', rules: { reserve: initial, buy: true } }, 1)
  act(g, 'a', { type: 'move', path: [0, 1] }, 2)
  const wage = quote(g, 1).work
  const elapsed = 600_001
  assert.equal(expire(g, HOUR * elapsed + 1, noDraw), elapsed)
  assert.equal(g.round, 100_001)
  assert.equal(g.turn, 1)
  assert.equal(g.deadline, HOUR * (elapsed + 1))
  assert.equal(g.players[0].pos, 1)
  assert.deepEqual(g.lots, {})
  assert.equal(g.players[0].cash, initial + wage)
  assert.ok(g.players.slice(1).every((p) => p.cash === initial))
  assert.equal(g.status, 'playing')
  assert.equal(g.turnSummaries, undefined)
  const resumed = structuredClone(g)
  assert.equal(expire(g, HOUR * elapsed + 1, noDraw), 0)
  assert.deepEqual(g, resumed)
})

test('A passagem de muitos ciclos não multiplica a renda da compra nem vence por riqueza', () => {
  const g = started()
  act(g, 'a', { type: 'move', path: [0, 1] }, 1)
  act(g, 'a', buy, 2)
  act(g, 'a', work, 3)
  const cash = g.players[0].cash
  const q = quote(g, 1)
  assert.equal(expire(g, 2_000 * HOUR, noDraw), 2_000)
  assert.equal(g.players[0].cash, cash + q.net)
  assert.equal(g.lots[1].appreciation, q.appreciation)
  assert.equal(g.status, 'playing')
  assert.equal(g.manaus?.winners, undefined)
  assert.equal(g.round, 1_001)
  assert.equal(expire(g, Infinity, noDraw), 2)
  assert.ok(Number.isFinite(g.deadline))
})

test('Uma encomenda vence se a última oportunidade passar durante a ausência', () => {
  const g = started()
  act(g, 'a', { type: 'move', path: [0, 1] }, 2)
  act(g, 'a', { ...feira, choice: 1 }, 3)
  const journal = g.manaus!.journals.a
  assert.equal(journal.contract?.due, 3)
  expire(g, 4 * HOUR)
  assert.equal(journal.contract?.due, 3)
  expire(g, 5 * HOUR)
  assert.equal(journal.contract, undefined)
})

test('Uma expulsão conserva a vez de terceiros e a última pessoa fica sem vitória administrativa', () => {
  const g = started(4)
  g.turn = 2
  act(g, 'c', { type: 'move', path: [0, 1] }, 1)
  act(g, 'a', { type: 'kick', target: 'b' }, 2)
  assert.equal(g.players[g.turn].id, 'c')
  assert.equal(g.manaus!.remaining, 7)
  assert.equal(g.deadline, HOUR)
  act(g, 'a', { type: 'kick', target: 'c' }, 3)
  assert.equal(g.players[g.turn].id, 'd')
  assert.equal(g.deadline, HOUR + 3)
  assert.deepEqual(Object.keys(g.manaus!.journals), ['a', 'd'])
  act(g, 'a', { type: 'kick', target: 'd' }, 4)
  assert.equal(g.status, 'finished')
  assert.equal(g.deadline, null)
  assert.deepEqual(g.manaus!.winners, [])

  const last = started(3)
  last.lots[1] = { owner: 'a', level: 0 }
  act(last, 'a', { type: 'move', path: [0, 1] }, 1)
  act(last, 'a', { type: 'end' }, 2)
  act(last, 'b', { type: 'end' }, 3)
  const cash = last.players[0].cash
  const income = quote({ ...last, players: last.players.slice(0, 2) }, 1).net
  act(last, 'a', { type: 'kick', target: 'c' }, 5, noDraw)
  assert.equal(last.round, 2)
  assert.equal(last.turn, 0)
  assert.equal(last.deadline, HOUR + 5)
  assert.equal(last.players[0].cash, cash + income)
})

test('O fechamento reconhece vitórias simultâneas e inclui etapas humanas já entregues antes da expiração', () => {
  const g = started(3)
  g.round = 6
  g.players[2].cash = 1_000_000
  for (const owner of ['a', 'b']) {
    for (const [i, id] of ['casarao', 'igarape', 'horta', 'frete'].entries()) {
      g.manaus!.projects.push({ id, owner, stage: 3, started: 1, last: 3 + i, contributions: [], recognized: i < 3 ? 3 + i : undefined })
    }
  }
  act(g, 'a', { type: 'move', path: [0, 1] }, 1)
  act(g, 'a', { type: 'end' }, 2)
  act(g, 'b', { type: 'end' }, 3)
  assert.equal(g.status, 'playing')
  assert.equal(legacyRank(g, 'b'), 3)
  assert.equal(expire(g, HOUR * 500, noDraw), 1)
  assert.equal(g.status, 'finished')
  assert.equal(g.deadline, null)
  assert.deepEqual(g.manaus!.winners, ['a', 'b'])
  assert.equal(ranking(g).at(-1)!.id, 'c')
  assert.equal(g.round, 6)
  const finished = structuredClone(g)
  assert.equal(expire(g, Infinity), 0)
  assert.deepEqual(g, finished)
})

test('Os participantes do treino completam as quatro dimensões mesmo começando sem caixa', () => {
  for (const cash of [0, 620]) {
    const g = started(3)
    for (const p of g.players) p.cash = cash
    let count = 0
    while (g.status === 'playing') {
      assert.ok(++count <= 3 * 30 * 16)
      act(g, g.players[g.turn].id, botManaus(g), count, noDraw)
    }
    assert.equal(g.status, 'finished')
    assert.ok(g.manaus!.winners!.length)
    assert.ok(g.manaus!.winners!.every((id) => legacyRank(g, id) === 4))
    assert.ok(g.players.every((p) => p.cash >= 0 && Number.isSafeInteger(worth(g, p))))
  }
})
