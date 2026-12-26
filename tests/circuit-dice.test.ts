import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, create, expire, HOUR, join, RuleError, type Game } from '../shared/game'
import { circuitTiles, circuitWinners, lapBonus } from '../shared/circuit'
import { paddleTargets, previewTurn, statusOf, type Advance } from '../shared/circuit-events'

const a = 'a', b = 'b'
function play(pos = 0, other = 0, round = 1) {
  const g = create('DADOS', { id: a, name: 'Ana' }, { world: 'circuit', name: 'Manaus', hours: 1, rounds: 0, dice: true })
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
