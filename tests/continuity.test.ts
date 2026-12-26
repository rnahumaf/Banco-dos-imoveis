import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  act,
  board,
  create,
  expire,
  HOUR,
  isCity,
  join,
  money,
  municipalFee,
  rent,
  rentDue,
  shortcutFare,
  taxDue,
  travelBudget,
  view,
  worth,
  type Game,
} from '../shared/game'
import { marketQuote, onArrival } from '../shared/market'
import { interventions } from '../shared/neighborhood'
import { quoteWork } from '../shared/venues'
import { routeInfo } from '../src/attraction'

const pick = () => 0
const resume = (g: Game): Game => JSON.parse(JSON.stringify(g))
const editions = [9, 10, 11] as const
type Edition = (typeof editions)[number]
function room(hours = 12, edition: Edition = 11) {
  const g = create('TESTE', { id: 'a', name: 'Ana' }, { name: 'Orla', rounds: 20, hours })
  if (edition === 9) delete g.market
  if (edition === 10) g.market = { closed: 0, visits: [], demand: {}, last: [] }
  join(g, { id: 'b', name: 'Bia' })
  join(g, { id: 'c', name: 'Caio' })
  act(g, 'a', { type: 'start' }, 0)
  return g
}
function explore(g: Game) {
  act(g, 'a', { type: 'roll', free: true }, 1, pick)
  act(g, 'a', { type: 'route', way: 0 }, 2)
}

test('A sala anterior ao mercado retoma a caminhada e conserva a regra de aluguel por vários dias', () => {
  const old = room(12, 9)
  old.lots[1] = { owner: 'c', level: 1 }
  explore(old)
  delete old.logSeq
  const g = resume(old)
  const before = JSON.stringify(g)
  const observer = view(g, 'b', 9)
  assert.equal(observer.logSeq, old.log.length)
  assert.equal(observer.lastTurn, undefined)
  assert.equal(JSON.stringify(g), before)
  assert.equal(expire(g, 12 * HOUR - 1), 0)
  act(g, 'a', { type: 'visit', mode: 'enter' }, 20)
  assert.equal(g.stage, 'rent')
  assert.equal(g.deadline, 12 * HOUR)
  const amount = board[1].price / 2
  assert.equal(rent(g, 1), amount)
  act(g, 'a', { type: 'pay' }, 21)
  assert.equal(g.players[0].cash, 1800 - amount)
  assert.equal(g.players[2].cash, 1800 + amount)
  assert.equal(g.deadline, 21 + 12 * HOUR)
  assert.equal(expire(g, 21 + 48 * HOUR, pick), 4)
  assert.equal(g.market, undefined)
  assert.deepEqual(g.lots[1], old.lots[1])
  assert.equal(g.logSeq, g.log.length)
  assert.ok(g.logSeq! > old.log.length)
})

test('Só a parada efetiva conta para a demanda, inclusive ao viajar e recarregar uma compra pendente', () => {
  const g = room()
  g.players[0].pos = 1
  act(g, 'a', { type: 'roll', free: true }, 1, pick)
  for (const index of [1, 0, 1]) {
    act(g, 'a', { type: 'step', index }, 2)
    travelBudget(g, true)
    travelBudget(g)
  }
  assert.deepEqual(g.market!.visits, [])
  act(g, 'a', { type: 'visit', mode: 'enter' }, 3)
  assert.equal(g.last!.travel, 3)
  assert.equal(g.players[0].pos, 10)
  assert.deepEqual(g.market!.visits, [10])
  const saved = resume(g)
  act(saved, 'a', { type: 'buy' }, 4)
  assert.throws(() => act(saved, 'a', { type: 'buy' }, 5))
  assert.deepEqual(saved.market!.visits, [10])
  assert.equal(saved.lots[10].owner, 'a')
})

function compareDeadlines(edition: Edition) {
  let g = room(12, edition)
  assert.equal(isCity(g), edition === 11)
  explore(g)
  act(g, 'a', { type: 'door', tile: 1, enter: true }, 3)
  g.lots[17] = { owner: 'c', level: 0 }
  act(
    g,
    'b',
    {
      type: 'propose',
      to: 'c',
      give: { cash: board[17].price, tiles: [] },
      want: { cash: 0, tiles: [17] },
    },
    4,
  )
  const saved = resume(g)
  assert.equal(saved.walk?.inside?.tile, 1)
  assert.equal(saved.deadline, 12 * HOUR)
  assert.equal(view(saved, 'a', 5).proposals?.length, 0)
  assert.equal(view(saved, 'c', 5).proposals?.length, 1)
  assert.equal(expire(saved, 108 * HOUR, pick), 9)
  const recovered = resume(saved)
  assert.equal(expire(saved, 108 * HOUR, pick), 0)
  assert.deepEqual(resume(saved), recovered)
  for (let n = 1; n <= 9; n++) {
    assert.equal(expire(g, n * 12 * HOUR, pick), 1)
    if (n % 3) continue
    g = resume(g)
    if (edition === 9) assert.ok(!('market' in g))
    else {
      assert.equal(g.market!.closed, n / 3)
      if (edition === 10) assert.ok(!('rules' in g.market!))
      else assert.equal(g.market!.rules, 11)
    }
  }
  assert.deepEqual(resume(saved), resume(g))
  assert.equal(saved.deadline, 120 * HOUR)
  assert.equal(saved.round, 4)
  assert.equal(saved.log.filter((line) => line.startsWith('Crédito pela ordem de jogo')).length, edition === 11 ? 1 : 0)
  if (edition === 9) assert.equal(saved.market, undefined)
  else assert.equal(saved.market!.closed, 3)
  // O mesmo percurso inclui a Feira do Açaí, a parada no festival e três fechamentos.
  if (edition === 9) {
    assert.deepEqual(saved.players.map((p) => p.cash), [1716, 1662, 1625])
    assert.equal(rent(saved, 1), 45)
  }
  if (edition === 10) {
    assert.deepEqual(saved.players.map((p) => p.cash), [1734, 1688, 1790])
    assert.equal(saved.market!.demand[1], 93)
    assert.equal(saved.lots[1].appreciation, 6)
    assert.equal(rent(saved, 1), 42)
  }
  if (edition === 11) {
    assert.deepEqual(saved.players.map((p) => p.cash), [1762, 1731, 1788])
    assert.equal(saved.market!.demand[1], 93)
    assert.equal(saved.lots[1].appreciation, 6)
    assert.equal(rent(saved, 1), 42)
    assert.ok(saved.players.every((p) => p.stamps === undefined && p.festivalVisit === undefined))
  }
  assert.equal(saved.walk, undefined)
  assert.equal(saved.proposals?.length, 0)
  assert.equal(saved.lots[1].owner, 'a')
  assert.equal(saved.report, undefined)
  assert.equal(view(saved, 'a', 10).lastTurn, undefined)
}
for (const edition of editions)
  test(`V${edition} · Um atraso de quatro dias e meio equivale a nove vencimentos pontuais`, () =>
    compareDeadlines(edition))

test('Vencer na rua ou na cobrança do festival paga a missão e acerta o aluguel uma única vez', () => {
  for (const edition of editions) {
    const g = room(12, edition)
    const player = g.players[0]
    player.pos = 6
    player.mission = { from: 5, target: 7 }
    player.stamps = [0, 2, 3]
    g.lots[7] = { owner: 'b', level: 0 }
    explore(g)
    const before = structuredClone(g)
    const cash = 1800 + 60 + (edition === 11 ? 0 : 100 + 240)
    assert.equal(travelBudget(g, true).cash, cash)
    assert.deepEqual(g, before)
    const saved = resume(g)
    act(saved, 'a', { type: 'visit', mode: 'enter' }, 3)
    const visitor = saved.players[0]
    assert.equal(visitor.cash, cash)
    assert.deepEqual(visitor.completed, [5])
    assert.deepEqual(visitor.stamps, edition === 11 ? [0, 2, 3] : [0, 2, 3, 1])
    assert.equal(saved.last?.prize, edition === 11 ? undefined : 100)
    assert.equal(saved.stage, 'rent')
    assert.equal(rentDue(saved, visitor), 75)
    const pendingRent = resume(saved)
    act(saved, 'a', { type: 'pay' }, 4)
    assert.equal(visitor.cash, cash - 75)
    assert.equal(saved.players[1].cash, 1875)
    for (const offline of [resume(g), pendingRent]) {
      assert.equal(expire(offline, 12 * HOUR, pick), 1)
      assert.equal(offline.deadline, 24 * HOUR)
      assert.equal(offline.turn, 1)
      assert.deepEqual(offline.players, saved.players)
      assert.deepEqual(offline.market, saved.market)
      assert.equal(expire(offline, 12 * HOUR, pick), 0)
    }
  }
})

test('O marcador privado sobrevive à rotação do histórico e ignora turnos automáticos', () => {
  const g = room(1)
  explore(g)
  act(g, 'a', { type: 'visit', mode: 'buy' }, 3)
  const first = view(g, 'a', 4).lastTurn
  assert.deepEqual(first, { round: 1, cash: g.players[0].cash, worth: worth(g, g.players[0]), logSeq: g.logSeq })
  const saved = resume(g)
  expire(saved, 3 + 48 * HOUR, pick)
  const me = view(saved, 'a', 5)
  const other = view(saved, 'c', 5)
  assert.equal(me.log.length, 80)
  assert.ok(me.logSeq! - first!.logSeq > me.log.length)
  assert.deepEqual(me.lastTurn, first)
  assert.equal(other.lastTurn, undefined)
  assert.ok(!('turnSummaries' in me || 'proposalSeq' in me || 'proposalSends' in me))
  assert.equal(me.logSeq, other.logSeq)
})

test('Um desafio iniciado no último segundo preserva o turno inteiro do próximo jogador', () => {
  for (const solved of [false, true]) {
    const g = room(1)
    g.lots[2] = { owner: 'b', level: 0 }
    explore(g)
    act(g, 'a', { type: 'step', index: 1 }, 3)
    act(g, 'a', { type: 'visit', mode: 'race' }, HOUR - 1000, pick)
    const race = g.race!
    const end = solved ? race.starts + 1 : race.ends
    assert.ok(end > HOUR)
    assert.equal(expire(g, HOUR), 0)
    if (solved) {
      const answer = Array.from({ length: 6 }, (_, i) => race.board.indexOf(i + 1))
      act(g, 'c', { type: 'solve', roundId: race.id, answer }, end, pick)
    } else expire(g, end, pick)
    assert.equal(g.turn, 1)
    assert.equal(g.deadline, end + HOUR)
    assert.equal(g.players[0].cash, 1800 - rent(g, 2))
    assert.equal(g.players[1].cash, 1800 + rent(g, 2))
    assert.equal(expire(g, end + HOUR - 1, pick), 0)
    assert.equal(expire(g, end + HOUR, pick), 1)
  }
})

test('Após 28 horas, o desafio vencido pelo relógio preserva o último turno pessoal com ou sem aluguel', () => {
  for (const prior of [false, true]) {
    for (const rented of [false, true]) {
      const g = room()
      let now = 1
      if (prior) {
        explore(g)
        act(g, 'a', { type: 'visit', mode: 'pass' }, 3)
        g.players[1].pos = g.players[2].pos = 4
        now = 24 * HOUR + 3
        assert.equal(expire(g, now, pick), 2)
      } else g.players[0].pos = 1
      const marker = view(g, 'a', 4).lastTurn
      assert.equal(!!marker, prior)
      if (rented) g.lots[2] = { owner: 'b', level: 0 }
      act(g, 'a', { type: 'roll', free: true }, now + 1, pick)
      act(g, 'a', { type: 'visit', mode: 'race' }, now + 2, pick)
      const saved = resume(g)
      expire(saved, now + 28 * HOUR, pick)
      assert.equal(saved.race?.closed, true)
      assert.deepEqual(view(saved, 'a', 5).lastTurn, marker)
    }
  }
})

function cityHall() {
  const g = room()
  g.players[0].pos = 11
  act(g, 'a', { type: 'roll', free: true }, 1, pick)
  assert.equal(g.players[0].pos, 12)
  return g
}
test('Inspecionar a prefeitura é grátis. Cada forma de confirmar a parada cobra a taxa uma vez', () => {
  for (const mode of ['enter', 'mission', 'event', 'work', 'timeout'] as const) {
    const g = cityHall()
    const player = g.players[0]
    for (const enter of [true, false, true]) act(g, 'a', { type: 'door', tile: 12, enter }, 2)
    const budget = travelBudget(g)
    assert.equal(budget.municipal, 100)
    assert.equal(budget.cash, 1700)
    assert.equal(player.cash, 1800)
    assert.deepEqual(g.market!.visits, [])
    let expected = budget.cash
    if (mode === 'work') {
      for (const option of [1, 0, 2]) act(g, 'a', { type: 'choose', tile: 12, option }, 3)
      const work = quoteWork(g.walk!, 0)!
      assert.equal(work.benefit, 'cash')
      expected += work.amount - work.cost
    }
    if (mode === 'event') expected -= interventions[1].price
    if (mode === 'timeout') expire(g, g.deadline!, pick)
    else act(g, 'a', { type: 'visit', mode, option: mode === 'event' ? 1 : 0 }, 4)
    assert.equal(g.turn, 1)
    assert.equal(player.cash, expected, mode)
    assert.equal(g.last?.event?.amount, -municipalFee)
    assert.equal(g.log.filter((line) => line.startsWith(board[12].name + ' · ')).length, 1)
    assert.deepEqual(g.market!.visits, [12])
    assert.throws(() => act(g, 'a', { type: 'visit', mode: 'enter' }, g.deadline! - 1))
    assert.equal(player.cash, expected)
  }
})
test('A falta de caixa bloqueia a atividade. A prévia da parada obrigatória prevê venda e insolvência', () => {
  for (const owns of [false, true]) {
    const g = cityHall()
    const p = g.players[0]
    p.cash = 60
    if (owns) g.lots[1] = { owner: 'a', level: 0 }
    const before = structuredClone(g)
    const budget = travelBudget(g, true)
    assert.equal(budget.shortfall, 40)
    assert.deepEqual(budget.sold, owns ? [1] : [])
    assert.equal(budget.out, !owns)
    assert.equal(budget.cash, owns ? 50 : 0)
    assert.throws(() => act(g, 'a', { type: 'visit', mode: 'mission' }, 2), /taxa municipal/)
    assert.throws(() => act(g, 'a', { type: 'visit', mode: 'event', option: 1 }, 2), /taxa municipal/)
    assert.deepEqual(g, before)
    act(g, 'a', { type: 'visit', mode: 'enter' }, 3)
    assert.equal(p.cash, budget.cash)
    assert.equal(p.out, budget.out)
    assert.equal(g.lots[1], undefined)
  }
})
test('Em salas antigas a taxa continua exclusiva da parada direta', () => {
  for (const mode of ['enter', 'mission'] as const) {
    const g = cityHall()
    delete g.market
    const budget = travelBudget(g, mode === 'enter')
    act(g, 'a', { type: 'visit', mode }, 2)
    assert.equal(g.players[0].cash, mode === 'enter' ? 1700 : 1800)
    assert.equal(g.players[0].cash, budget.cash)
  }
})
test('O aluguel arredonda meio real para cima. Nenhuma outra interação cancela a cobrança já assumida', () => {
  const g = room()
  const p = g.players[0]
  p.pos = 12
  p.perks = { cover: 20 }
  g.lots[13] = { owner: 'b', level: 1 }
  g.market!.demand[13] = 113
  explore(g)
  assert.equal(rent(g, 13), 170)
  assert.equal(rentDue(g, p), 150)
  act(g, 'a', { type: 'visit', mode: 'mission' }, 3)
  assert.equal(g.stage, 'rent')
  const pending = structuredClone(g)
  assert.throws(() => act(g, 'a', { type: 'door', tile: 13, enter: true }, 4))
  assert.throws(() => act(g, 'a', { type: 'visit', mode: 'work', option: 0 }, 4))
  assert.throws(() => act(g, 'a', { type: 'visit', mode: 'race' }, 4))
  assert.deepEqual(g, pending)
  act(g, 'a', { type: 'pay' }, 5)
  assert.equal(p.cash, 1650)
  assert.equal(g.players[1].cash, 1970)
})

function compareShortcuts(edition: Edition) {
  const g = room(12, edition)
  g.players[0].pos = g.players[1].pos = 4
  const now = 24 * HOUR
  assert.equal(expire(g, now, pick), 2)
  const p = g.players[2]
  p.pos = 12
  p.cash = 10
  p.debt = 10
  p.perks = { passes: 1, lap: 45 }
  act(g, 'c', { type: 'roll', free: true }, now + 1, () => 5)
  assert.equal(routeInfo(view(g, 'c', 3), 1).price, 'Passe grátis')
  act(g, 'c', { type: 'route', way: 1 }, now + 2)
  act(g, 'c', { type: 'step', index: 3 }, now + 3)
  assert.equal(routeInfo(view(g, 'c', 4), 1).price, money(shortcutFare))
  act(g, 'c', { type: 'extend', way: 1 }, now + 4)
  assert.equal(travelBudget(g).debt, 10 + shortcutFare - p.cash)
  act(g, 'c', { type: 'step', index: 7 }, now + 5)
  act(g, 'c', { type: 'extend', way: 0 }, now + 6)
  const before = structuredClone(g)
  const budget = travelBudget(g)
  assert.equal(budget.passes, 1)
  assert.equal(shortcutFare, 43)
  assert.equal(budget.fees, shortcutFare)
  assert.equal(budget.lapCredit, 345 - shortcutFare)
  assert.equal(budget.cash, 302)
  assert.equal(budget.debt, 0)
  assert.equal(p.pos, 1)
  const forecast = marketQuote(onArrival(g, 1), 1)
  assert.deepEqual(g, before)
  act(g, 'c', { type: 'visit', mode: 'buy' }, now + 7)
  const marker = view(g, 'c', 8).lastTurn!
  assert.equal(marker.cash, budget.cash - board[1].price + (edition === 11 ? 30 : 12))
  assert.equal(p.perks.passes, 0)
  assert.equal(p.perks.lap, undefined)
  assert.equal(p.debt, budget.debt)
  if (edition === 9) assert.equal(g.market, undefined)
  else {
    assert.equal(g.market!.demand[1], forecast.nextDemand)
    assert.equal(g.market!.last.find((item) => item.owner === p.id)!.income, forecast.income)
  }
  const credit = edition === 11 ? 60 : 0
  assert.equal(p.cash - marker.cash, forecast.income + credit)
  assert.equal(worth(g, p) - marker.worth, forecast.income + forecast.appreciation + credit)
}
for (const edition of editions)
  test(`V${edition} · Dois atalhos consomem um passe guardado e uma tarifa antes da compra na feira`, () =>
    compareShortcuts(edition))

test('A previsão do IPTU desconta o mesmo crédito que o servidor consome na vez do proprietário', () => {
  for (const credit of [8, 100]) {
    const g = room()
    const p = g.players[0]
    p.perks = { tax: credit }
    g.round = 2
    g.turn = 2
    g.players[2].pos = 4
    g.lots[1] = { owner: 'a', level: 0, mortgage: 99 }
    g.lots[2] = { owner: 'a', level: 1, appreciation: -10 }
    const expected = taxDue(g, p)
    assert.equal(expected, Math.max(0, 11 + 20 - credit))
    const income = marketQuote(onArrival(g, 6), 2).income
    act(g, 'c', { type: 'roll' }, 1, pick)
    assert.equal(g.round, 3)
    assert.equal(p.cash, 1800 + income - expected)
    assert.equal(p.perks.tax, undefined)
    assert.equal(taxDue(g, p), 31)
  }
})
