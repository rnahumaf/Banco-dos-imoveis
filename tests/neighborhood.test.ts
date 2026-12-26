import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  act,
  create,
  join,
  expire,
  view,
  rent,
  board,
  shortcutFare,
  travelBudget,
  type Game,
} from '../shared/game'
import { exits, remaining, totalSteps } from '../shared/routes'
import { createRace, offersFor, solves, trade, residents, pendingTurn, openRoad } from '../shared/neighborhood'
function room(edition = 11) {
  const g = create('ABCD2345ABCD', { id: 'a', name: 'Ana' }, { name: 'Rua', rounds: 12, hours: 168 })
  if (edition === 9) delete g.market
  if (edition === 10) delete g.market!.rules
  for (const id of ['b', 'c', 'd']) join(g, { id, name: id.toUpperCase() })
  act(g, 'a', { type: 'start' }, 0)
  return g
}
function start(i: number, edition = 11) {
  const g = room(edition)
  const from = board.findIndex((_, j) => exits(j).includes(i))
  g.players[0].pos = from
  act(g, 'a', { type: 'roll', free: true }, 1, () => 0)
  if (g.stage === 'route') act(g, 'a', { type: 'route', way: exits(from)[0] === i ? 0 : 1 }, 2)
  assert.equal(g.players[0].pos, i)
  assert.equal(g.stage, 'explore')
  return g
}
test('Há 36 moradores. A rua só abre cruzamentos escolhidos e respeita cada dado', () => {
  assert.equal(residents.length, board.length)
  for (let from = 0; from < board.length; from++)
    for (let n = 1; n <= 18; n++)
      for (const way of [0, 1] as const) {
        const trip = { from, n: 1, id: 'a', dice: [n] }
        let walk = openRoad(trip, [])
        let prev = 0
        for (let i = 0; walk.tiles.length < totalSteps(trip); i++) {
          assert.ok(i <= 5)
          walk.index = walk.tiles.length - 1
          if (walk.tiles.length) assert.ok(pendingTurn(walk, trip))
          walk = openRoad(trip, walk.tiles, way)
          assert.ok(walk.tiles.length > prev)
          prev = walk.tiles.length
        }
        assert.equal(walk.tiles.length, n)
        walk.tiles.forEach((v, i) => assert.ok(exits(i ? walk.tiles[i - 1] : from).includes(v)))
      }
})
test('Idas, voltas e reconexão não cobram, pagam ou ativam casas. A confirmação vale uma vez', () => {
  const g = room()
  g.players[0].pos = 18
  act(g, 'a', { type: 'roll', free: true }, 1, () => 3)
  assert.equal(g.stage, 'route')
  act(g, 'a', { type: 'route', way: 1 }, 2)
  assert.deepEqual(g.walk?.tiles, [33, 34, 35, 0])
  assert.throws(() => act(g, 'a', { type: 'extend', way: 0 }, 2))
  for (const index of [2, 0, 3]) act(g, 'a', { type: 'step', index }, 3)
  assert.equal(g.players[0].cash, 1800)
  act(g, 'a', { type: 'extend', way: 1 }, 4)
  const saved: Game = JSON.parse(JSON.stringify(g))
  assert.deepEqual(saved.walk?.tiles, [33, 34, 35, 0, 24, 25, 26, 6])
  assert.equal(saved.players[0].pos, 24)
  assert.equal(saved.last?.path?.length, 0)
  assert.equal(remaining(saved.last!), 8)
  assert.equal(travelBudget(saved).cash, 2100 - 2 * shortcutFare)
  for (const index of [-1, 1.5, 8]) assert.throws(() => act(saved, 'a', { type: 'step', index }, 4))
  assert.throws(() => act(saved, 'b', { type: 'step', index: 2 }, 4))
  act(saved, 'a', { type: 'step', index: 2 }, 4)
  act(saved, 'a', { type: 'visit', mode: 'pass' }, 5)
  assert.equal(saved.players[0].cash, 1800 - shortcutFare)
  assert.equal(saved.players[0].pos, 35)
  assert.equal(saved.walk, undefined)
  assert.deepEqual(saved.last!.path, [33, 34, 35])
  assert.throws(() => act(saved, 'a', { type: 'visit', mode: 'pass' }, 6))
})
test('Missão persiste entre jogadas e paga uma vez. Ainda há aluguel no território rival', () => {
  const g = start(1)
  g.lots[1] = { owner: 'b', level: 0 }
  act(g, 'a', { type: 'visit', mode: 'mission' }, 10)
  assert.equal(g.stage, 'rent')
  assert.equal(view(g, 'a', 4).players[0].mission?.target, 2)
  act(g, 'a', { type: 'pay' }, 11)
  const before = g.players[0].cash
  assert.equal(before, 1800 - rent(g, 1))
  g.turn = 0
  act(g, 'a', { type: 'roll', free: true }, 14, () => 0)
  act(g, 'a', { type: 'visit', mode: 'buy' }, 15)
  assert.equal(g.players[0].cash, before + 60 - board[2].price)
  assert.deepEqual(g.players[0].completed, [1])
  assert.equal(g.players[0].mission, undefined)
  assert.equal(g.special?.tile, 2)
})
test('O primeiro a resolver o desafio ganha, inclusive fora da própria vez. Servidor rejeita respostas falsas e repetidas', () => {
  const g = start(2)
  act(g, 'a', { type: 'visit', mode: 'race' }, 100, () => 0)
  const race = g.race!
  const answer = Array.from({ length: 6 }, (_, i) => race.board.indexOf(i + 1))
  const action = { type: 'solve', answer, roundId: race.id } as const
  assert.throws(() => act(g, 'b', action, race.starts - 1))
  assert.throws(() => act(g, 'b', { ...action, roundId: 3 }, race.starts))
  assert.throws(() => act(g, 'b', { ...action, answer: [1, 1, 1, 1, 1, 1] }, race.starts))
  assert.throws(() => act(g, 'b', action, race.ends))
  act(g, 'c', action, race.starts + 3000)
  assert.equal(g.players[2].cash, 1890)
  assert.equal(g.race?.winner, 'c')
  assert.equal(g.turn, 1)
  assert.throws(() => act(g, 'b', action, race.starts + 3100))
  assert.equal(g.players[1].cash, 1800)
})
test('Os desafios de soma variam, têm solução de três casas e vencem sem prender a sala', () => {
  const boards = new Set()
  for (let n = 1; n < 51; n++) {
    let x = n
    const r = createRace(n, 'a', 'sums', 1, (size) => (x = (x * 7) % 101) % size, false)
    boards.add(r.board.join(','))
    assert.ok(r.board.some((_, i) => r.board.some((_, j) => r.board.some((_, k) => solves(r, [i, j, k])))))
  }
  assert.ok(boards.size >= 40)
  const g = start(4)
  act(g, 'a', { type: 'visit', mode: 'race' }, 100)
  assert.equal(expire(g, g.race!.ends - 1), 0)
  assert.equal(expire(g, g.race!.ends), 1)
  assert.equal(g.turn, 1)
  assert.equal(g.race?.winner, undefined)
  assert.equal(g.players[0].cash, 1800)
})
test('A barraca falha em 7 resultados de 10 e só permite uma tentativa por vez', () => {
  for (let n = 0; n < 10; n++) {
    const g = start(1)
    const p = g.players[0]
    assert.throws(() => act(g, 'a', { type: 'visit', mode: 'event', option: 0 }, 3))
    assert.throws(() => act(g, 'a', { type: 'visit', mode: 'deal', option: 6 }, 3))
    act(g, 'a', { type: 'visit', mode: 'deal', option: 0 }, 3, () => n)
    assert.equal(p.cash, 1775)
    assert.equal(p.perks?.delay, n < 7 ? 1 : undefined)
    g.turn = 0
    act(g, 'a', { type: 'roll', free: true }, 4, () => 1)
    assert.equal(g.last?.steps, n < 7 ? 3 : 6)
    assert.equal(p.perks?.delay, undefined)
  }
  const p = room(10).players[0]
  trade(p, 1, () => 9)
  trade(p, 2, () => 9)
  assert.equal(p.perks?.passes, 1)
  assert.equal(p.perks?.cover, 90)
})
test('A segunda oferta de R$ 25 conserva os 30% de sucesso e só dá passe nas salas antigas', () => {
  const kit = offersFor(true)[1]
  assert.equal(kit.name, 'Kit de reforma')
  assert.equal(kit.info, 'Até R$ 70 de desconto na próxima melhoria paga')
  assert.equal(offersFor()[1].name, 'Passe dourado')
  for (const option of [0, 2]) assert.deepEqual(offersFor(true)[option], offersFor()[option])
  for (const edition of [9, 10, 11]) {
    const city = edition === 11
    const item = offersFor(city)[1]
    for (let n = 0; n < 10; n++) {
      const g = start(1, edition)
      const p = g.players[0]
      p.perks = { discount: 15 }
      act(g, 'a', { type: 'visit', mode: 'deal', option: 1 }, 3, () => n)
      const success = n >= 7
      assert.equal(p.cash, 1775)
      assert.equal(p.perks.delay, success ? undefined : 1)
      assert.equal(p.perks.discount, city && success ? 85 : 15)
      assert.equal(p.perks.passes, !city && success ? 1 : undefined)
      assert.equal(g.report?.title, item.name + (success ? '' : ' com defeito'))
      if (success) assert.ok(g.report?.detail.includes(item.info))
      assert.equal(g.turn, 1)
    }
  }
})
test('Incêndio, mutirão, arrastão e fiscalização respeitam ativos, proteção, classificação e saldo', () => {
  for (const option of [0, 1, 2, 3]) {
    const g = start(3)
    const [a, b, c, d] = g.players
    a.cash = 800
    b.cash = 2300
    c.cash = 400
    d.cash = 1000
    c.perks = { slow: true, delay: 1 }
    if (option === 0) assert.throws(() => act(g, 'a', { type: 'visit', mode: 'event', option }, 4))
    g.lots[4] = { owner: 'b', level: 0, damage: 1 }
    act(g, 'a', { type: 'visit', mode: 'event', option }, 4, () => 0)
    assert.equal(g.turn, 1)
    if (option === 0) {
      assert.equal(g.lots[4].damage, 2)
      assert.ok(g.report?.fire)
    }
    if (option === 1) assert.deepEqual(c.perks, {})
    if (option === 2) assert.deepEqual([a.cash, b.cash, c.cash, d.cash], [750, 2240, 400, 940])
    if (option === 3) {
      assert.ok(g.players.every((p) => p.perks?.checkpoint))
      act(g, 'b', { type: 'roll', dice: 1, free: true }, 10, () => 4)
      assert.equal(g.last?.steps, 3)
      assert.equal(b.perks?.checkpoint, undefined)
    }
  }
  const g = start(3)
  g.lots[2] = { owner: 'b', level: 1 }
  g.players[1].perks = { protection: 1 }
  act(g, 'a', { type: 'visit', mode: 'event', option: 0 }, 4, () => 0)
  assert.equal(g.lots[2].damage, undefined)
  assert.equal(g.players[1].perks.protection, 0)
})
test('Prazo na rua respeita a casa escolhida e a regra de compra', () => {
  const g = start(1)
  act(g, 'a', { type: 'step', index: 1 }, 7)
  expire(g, g.deadline!)
  assert.equal(g.lots[2].owner, 'a')
  assert.equal(g.turn, 1)
  assert.equal(g.walk, undefined)
})
test('A prévia da parada aplica os mesmos créditos da compra sem alterar a partida', () => {
  for (const edition of [10, 11]) {
    const g = start(7, edition)
    const buyer = g.players[0]
    if (edition === 10) buyer.stamps = [0, 2, 3]
    buyer.mission = { from: 5, target: 7 }
    buyer.cash = edition === 10 ? 20 : board[7].price - 60
    const original = JSON.stringify(g)
    const expected = travelBudget(g)
    assert.equal(expected.cash, edition === 10 ? 20 + 240 + 100 + 60 : board[7].price)
    assert.equal(JSON.stringify(g), original)
    act(g, buyer.id, { type: 'visit', mode: 'buy' }, 3)
    assert.equal(g.lots[7].owner, buyer.id)
    assert.equal(buyer.cash, expected.cash - board[7].price)
    assert.deepEqual(buyer.completed, [5])
    if (edition === 11) assert.equal(buyer.stamps, undefined)
  }
})
test('Desafio no último instante mantém o aluguel, libera a sala e não duplica prêmio', () => {
  const g = start(2)
  const p = g.players[0]
  g.lots[2] = { owner: 'b', level: 0 }
  const deadline = g.deadline!
  act(g, p.id, { type: 'visit', mode: 'race' }, deadline - 1)
  assert.equal(expire(g, deadline), 0)
  const end = g.race!.ends
  expire(g, end)
  assert.equal(g.turn, 1)
  assert.equal(p.cash, 1800 - rent(g, 2))
  assert.equal(g.race!.winner, undefined)
  assert.equal(expire(g, end + 1), 0)
})
test('As 36 missões têm falas distintas e destinos alcançáveis, com saldo consistente nas duas direções', () => {
  assert.equal(new Set(residents.map(([, , , , , line]) => line)).size, 36)
  for (let from = 0; from < board.length; from++) {
    const target = residents[from][4]
    assert.ok(board[target].price > 0)
    const seen = new Set([from])
    for (const tile of seen) for (const to of exits(tile)) seen.add(to)
    assert.ok(seen.has(target) && target !== from)
    for (const edition of [10, 11]) for (const way of [0, 1] as const) {
      const g = room(edition),
        p = g.players[0]
      p.pos = from
      p.cash = 10
      p.debt = 115
      p.perks = edition === 10 ? { passes: from % 2, lap: 100 } : { lap: 100 }
      act(g, p.id, { type: 'roll', free: true }, 1, () => 5)
      if (g.stage === 'route') act(g, p.id, { type: 'route', way }, 2)
      while (g.walk!.tiles.length < 12) {
        act(g, p.id, { type: 'step', index: g.walk!.tiles.length - 1 }, 3)
        act(g, p.id, { type: 'extend', way }, 4)
      }
      act(g, p.id, { type: 'step', index: 11 }, 5)
      const { shortfall, debt } = travelBudget(g)
      if (shortfall > 0) {
        assert.equal(p.pos, 12)
        const before = structuredClone(g)
        assert.throws(() => act(g, p.id, { type: 'visit', mode: 'mission' }, 6))
        assert.deepEqual(g, before)
        p.cash += shortfall + Math.max(0, debt - (p.debt ?? 0))
        assert.equal(travelBudget(g).shortfall, 0)
      }
      const { cash } = travelBudget(g)
      act(g, p.id, { type: 'visit', mode: 'mission' }, 6)
      assert.equal(p.cash, cash)
      assert.equal(g.turn, 1)
    }
  }
})
