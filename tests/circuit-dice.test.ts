import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, create, expire, HOUR, join, RuleError, type Game } from '../shared/game'
import { circuitTiles, circuitWinners, lapBonus, routeOf } from '../shared/circuit'
import { copiedPrize, inspectSpace, paddleTargets, previewTurn, statusOf, type Advance } from '../shared/circuit-events'

const a = 'a', b = 'b'
function play(pos = 0, other = 0, round = 1, circuitSize?: 36) {
  const g = create('DADOS', { id: a, name: 'Ana' }, { world: 'circuit', name: 'Manaus', hours: 1, rounds: 0, dice: true, circuitSize })
  g.circuit = { city: { players: {}, die: 0 }, size: circuitSize } // Sala da V16.
  join(g, { id: b, name: 'Bia' })
  act(g, a, { type: 'start' }, 0)
  g.players[0].pos = pos
  g.players[1].pos = other
  g.round = round
  return g
}
function roll(g: Game, face: number) {
  const deadline = g.deadline
  const turn = g.turn
  let draws = 0
  act(g, g.players[g.turn].id, { type: 'rollDie' }, 5, (n) => {
    assert.equal(++draws, 1)
    assert.equal(n, 6)
    return face - 1
  })
  assert.equal(g.turn, turn)
  assert.equal(g.deadline, deadline)
  assert.equal(g.circuit!.city!.die, face)
}

test('Consultar as 24 casas respeita o horário e não lança o dado, escolhe ações ou altera a partida', () => {
  for (let round = 1; round <= 4; round++) {
    for (let pos = 0; pos < circuitTiles.length; pos++) {
      const g = play((pos + circuitTiles.length - 3) % circuitTiles.length, 0, round)
      const state = structuredClone(g)
      const shown = inspectSpace(g, pos)
      assert.deepEqual(g, state)
      assert.equal(shown.tile.name, circuitTiles[pos].name)
      roll(g, 3)
      const trip = previewTurn(g, 3)
      assert.equal(shown.freeJam, trip.freeJam)
      assert.equal(trip.grant, shown.grant === 'paddle' ? undefined : shown.grant)
      assert.deepEqual(shown.tile.outcomes.map(o => [o.event, o.coins]), trip.tile.outcomes.map(o => [o.event, o.coins]))
      const pending = structuredClone(g)
      assert.deepEqual(inspectSpace(g, pos), shown)
      assert.deepEqual(g, pending)
    }
  }
})

test('Nas 36 casas, a consulta bate com a oferta e a chegada nos quatro horários', () => {
  const route = routeOf(play(0, 0, 1, 36))
  assert.equal(route.length, 36)
  assert.equal(new Set(route.tiles.map(t => t.name)).size, 36)
  assert.deepEqual([0, 12, 18, 30].map(i => route.tiles[i].short), ['Teatro', 'Ponta Negra', 'Jardim', 'Encontro'])
  for (let round = 1; round <= 4; round++) {
    for (let at = 0; at < route.length; at++) {
      const g = play((at + 33) % 36, 0, round, 36)
      g.circuit!.city!.players[a].hand = []
      const before = structuredClone(g)
      const shown = inspectSpace(g, at)
      assert.deepEqual(g, before)
      assert.equal(shown.tile.name, route.tiles[at].name)
      roll(g, 3)
      const trip = previewTurn(g, 3)
      assert.deepEqual(inspectSpace(g, at), shown)
      assert.equal(trip.grant, shown.grant)
      assert.equal(trip.freeJam, shown.freeJam)
      assert.deepEqual(shown.tile.outcomes.map(o => [o.event, o.coins]), trip.tile.outcomes.map(o => [o.event, o.coins]))
      let draws = 0
      act(g, a, { type: 'advance', steps: 3 }, 10, () => { draws++; return 0 })
      const last = g.circuit!.last!
      assert.equal(draws, Number(trip.tile.outcomes.length > 1))
      assert.equal(last.to, at)
      assert.deepEqual(last.result, trip.tile.outcomes[0])
      assert.equal(last.granted, shown.grant)
      assert.equal(g.players[0].pos, (at + (last.result.extra ?? 0)) % 36)
      assert.equal(g.players[0].cash, 20 + last.result.coins + last.bonus)
    }
  }
})

test('O Remo troca a praia pela Lanchonete e abre espaço para Trânsito no circuito vertical', () => {
  const g = play(9, 0, 1, 36)
  g.circuit!.city!.players[a].hand.push('shield')
  roll(g, 3)
  assert.equal(previewTurn(g, 3).tile.short, 'Ponta Negra')
  assert.equal(inspectSpace(g, 14).grant, 'jam')
  const trip = previewTurn(g, 3, 'paddle', a, 2)
  assert.equal(trip.grant, 'jam')
  act(g, a, { type: 'advance', steps: 3, power: 'paddle', target: a, shift: 2 }, 10)
  assert.equal(g.players[0].pos, 14)
  assert.equal(g.players[0].cash, 18)
  assert.deepEqual(statusOf(g, a).hand, ['shield', 'jam'])
})

test('Só cruzar a casa 36 dá o bônus, inclusive ao mover outro peão com Remo', () => {
  const g = play(23, 35, 1, 36)
  g.players[1].laps = 2
  roll(g, 1)
  act(g, a, { type: 'advance', steps: 1, power: 'paddle', target: b, shift: 2 }, 10)
  assert.equal(g.players[0].pos, 24)
  assert.equal(g.players[0].laps, 0)
  assert.equal(g.players[1].pos, 1)
  assert.equal(g.players[1].laps, 3)
  assert.equal(g.players[1].cash, 20 + lapBonus)
  assert.equal(g.status, 'finished')
  assert.deepEqual(circuitWinners(g), [g.players[1]])
})

test('O cartão identifica a origem de cada prêmio da cidade submersa e da troca na feira', () => {
  const g = play(15, 0, 4)
  g.circuit!.city!.active = { event: 'submerged', owner: b, until: 3 }
  for (const [at, source] of [[3, 15], [15, 3], [17, 5], [18, 6], [19, 7], [20, 8]]) {
    const stop = inspectSpace(g, at)
    assert.equal(copiedPrize('echo', at), source)
    assert.ok(stop.tile.outcomes.every(o => o.event === 'echo'))
    assert.deepEqual(stop.tile.outcomes.map(o => o.coins), circuitTiles[source].outcomes.map(o => o.coins))
  }
  assert.equal(inspectSpace(g, 19).freeJam, false)
  assert.equal(inspectSpace(g, 17).grant, 'paddle')
  assert.equal(inspectSpace(g, 18).tile.outcomes[0].coins, 3)
  assert.equal(inspectSpace(g, 17).tile.outcomes[0].coins, 2)
  g.circuit!.city!.active = { event: 'monkeys', owner: b, until: 3 }
  assert.equal(inspectSpace(g, 1).tile.outcomes[0].coins, 1)
  assert.equal(inspectSpace(g, 4).tile.outcomes[0].coins, 2)
})

test('Consultar uma casa de sorte não antecipa a previsão da coruja para o destino real', () => {
  const g = play(1)
  Object.assign(statusOf(g, a), { omen: 'owl', prediction: 1 })
  assert.equal(inspectSpace(g, 7).tile.outcomes.length, 2)
  roll(g, 6)
  assert.equal(inspectSpace(g, 7).tile.outcomes.length, 2)
  assert.deepEqual(previewTurn(g, 6).tile.outcomes.map(o => o.coins), [-4])
  assert.throws(() => previewTurn(g, 3), RuleError)
})

test('A prévia de usos distingue Trânsito guardado, gratuito e reposto na chegada', () => {
  for (const [pos, free, replacement] of [[0, false, false], [4, true, false], [7, true, false], [5, false, true]] as const) {
    const g = play(pos)
    statusOf(g, a).hand.push('jam')
    roll(g, 3)
    const before = structuredClone(g)
    const trip = previewTurn(g, 3, 'jam', b)
    assert.equal(trip.spent, free ? undefined : 'jam')
    assert.equal(trip.grant, replacement ? 'jam' : undefined)
    assert.deepEqual(trip.hand, free || replacement ? ['paddle', 'jam'] : ['paddle'])
    assert.deepEqual(g, before)
    act(g, a, { type: 'advance', steps: 3, power: 'jam', target: b }, 6, () => 0)
    assert.deepEqual(statusOf(g, a).hand, trip.hand)
    assert.equal(g.circuit!.last!.power, trip.spent)
    assert.equal(statusOf(g, b).jam, 'Ana')
  }
})

test('Cada face de 1 a 6 fixa uma única distância, sem antecipar a chegada ou renovar o prazo', () => {
  for (let steps = 1; steps <= 6; steps++) {
    const g = play()
    for (const p of g.players) assert.deepEqual(statusOf(g, p.id).hand, ['paddle'])
    assert.throws(() => act(g, b, { type: 'rollDie' }, 1), RuleError)
    assert.throws(() => act(g, a, { type: 'advance', steps }, 1), RuleError)
    assert.throws(() => act(g, a, { type: 'rollDie', steps } as never, 1), RuleError)
    roll(g, steps)
    const saved = structuredClone(g)
    assert.throws(() => act(g, a, { type: 'rollDie' }, 6), RuleError)
    assert.throws(() => act(g, a, { type: 'advance', steps: steps % 6 + 1 }, 6), RuleError)
    assert.throws(() => act(g, a, { type: 'advance', steps, shift: 2 }, 6), RuleError)
    assert.deepEqual(g, saved)
    act(g, a, { type: 'advance', steps }, 7, () => 0)
    assert.equal(g.circuit!.last!.to, steps)
    assert.equal(g.turn, 1)
    assert.equal(g.circuit!.city!.die, 0)
    assert.ok(statusOf(g, a).hand.includes('paddle'))
  }
})

test('O Remo pode mover qualquer peão em ambas as direções. Só a chegada final do dono do turno tem evento', () => {
  for (const target of [a, b]) for (const shift of [-2, 2] as const) {
    const g = play(11, 9, 4)
    roll(g, 6)
    const before = structuredClone(g)
    const trip = previewTurn(g, 6, 'paddle', target, shift)
    assert.deepEqual(g, before)
    let draws = 0
    act(g, a, { type: 'advance', steps: 6, power: 'paddle', target, shift }, 10, () => {
      draws++
      return 0
    })
    const last = g.circuit!.last!
    assert.equal(last.steps, 6)
    assert.equal(last.to, target === a ? 17 + shift : 17)
    assert.equal(last.to, trip.to)
    assert.deepEqual(last.result, trip.tile.outcomes[0])
    assert.equal(draws, 1)
    assert.equal(last.result.event === 'ship', target !== a)
    assert.equal(g.players[1].pos, target === a ? 9 : 9 + shift)
    assert.equal(g.players[1].cash, 20)
    assert.equal(g.players[0].pos, (trip.to + (last.result.extra ?? 0)) % circuitTiles.length)
    assert.deepEqual(statusOf(g, a).hand, [])
  }
})

test('Recuo pode zerar o deslocamento ou andar para trás sem desfazer voltas. O Escudo bloqueia apenas o rival', () => {
  const g = play(0, 1)
  roll(g, 1)
  const saved = structuredClone(g)
  for (const use of [
    { target: a, shift: -2 }, { target: b, shift: -2 }, { target: b, shift: 1 }, { target: b, shift: 0 },
    { target: 'c', shift: 2 }, { shift: 2 }, { target: b }, {},
  ]) {
    assert.throws(() => act(g, a, { type: 'advance', steps: 1, power: 'paddle', ...use } as Advance, 8), RuleError)
    assert.deepEqual(g, saved)
  }
  statusOf(g, b).shield = true
  assert.deepEqual(paddleTargets(g), [g.players[0]])
  assert.throws(() => act(g, a, { type: 'advance', steps: 1, power: 'paddle', target: b, shift: 2 }, 8), RuleError)
  for (const steps of [1, 2, 3]) {
    const game = play(23)
    roll(game, steps)
    act(game, a, { type: 'advance', steps, power: 'paddle', target: a, shift: -2 }, 8)
    assert.equal(game.players[0].pos, (21 + steps) % 24)
    assert.equal(game.circuit!.last!.bonus, steps === 3 ? lapBonus : 0)
  }
})

test('A carona coletiva parte da posição que o Remo deixou e registra os dois movimentos juntos', () => {
  const g = play(11, 19, 4)
  roll(g, 6)
  act(g, a, { type: 'advance', steps: 6, power: 'paddle', target: b, shift: -2 }, 6, () => 0)
  assert.equal(g.circuit!.last!.result.event, 'ship')
  assert.equal(g.players[1].pos, 18)
  assert.deepEqual(g.circuit!.last!.effects, [{ id: b, from: 19, steps: -1, coins: 0 }])
})

test('Um rival pode completar a terceira volta com o Remo. O bônus conta uma vez e o maior saldo vence', () => {
  const g = play(0, 22)
  g.players[0].cash = 100
  g.players[1].laps = 2
  roll(g, 6)
  act(g, a, { type: 'advance', steps: 6, power: 'paddle', target: b, shift: 2 }, 6)
  assert.equal(g.players[1].cash, 20 + lapBonus)
  assert.equal(g.players[1].laps, 3)
  assert.equal(g.players[1].pos, 0)
  assert.equal(g.status, 'finished')
  assert.equal(g.deadline, null)
  assert.deepEqual(circuitWinners(g), [g.players[0]])
})

test('Ao expirar o prazo só se lança o dado se faltar, sem consumir uma ação', () => {
  for (const rolled of [true, false]) {
    const g = play(11, 0, 4)
    if (rolled) roll(g, 6)
    const sequence = rolled ? [0] : [5, 0]
    assert.equal(expire(g, HOUR, () => sequence.shift()!), 1)
    assert.deepEqual(sequence, [])
    assert.equal(g.circuit!.last!.result.event, 'ship')
    assert.equal(g.circuit!.last!.steps, 6)
    assert.equal(g.circuit!.last!.automatic, true)
    assert.deepEqual(statusOf(g, a).hand, ['paddle'])
    assert.equal(g.circuit!.city!.die, 0)
    assert.equal(g.turn, 1)
    assert.equal(g.deadline, 2 * HOUR)
  }
})
