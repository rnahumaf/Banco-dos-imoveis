import { test } from 'node:test'
import assert from 'node:assert/strict'
import { act, create, expire, HOUR, join, RuleError, view, type Action, type Game } from '../shared/game'
import { circuitWinners, routeOf } from '../shared/circuit'
import { destinations, stops } from '../shared/special-journey'
import { freeFlight, geometry, isGesture, simulate, upper, type Frame, type Sides } from '../shared/die'
import { available, deck, specialStops, sides, simulatedGesture, type Card } from '../shared/specials'

function table(round = 1) {
  const g = create('SIM', { id: 'a', name: 'Ana' }, { world: 'circuit', name: 'Manaus', rounds: 0, hours: 1 })
  join(g, { id: 'b', name: 'Bia' })
  join(g, { id: 'c', name: 'Caio' })
  act(g, 'a', { type: 'start' }, 0)
  g.round = round
  const [a, b, c] = g.players
  return { g, a, b, c, s: g.circuit!.specials! }
}
const card = (g: Game, card: Card, target?: string) =>
  act(g, g.players[g.turn].id, { type: 'playCard', card, target }, 1, () => 0)
// Gestos de referência no mesmo feltro, um para cada face dos dois sólidos.
const seeds = { 4: [1, 9, 3, 8], 6: [3, 2, 8, 10, 1, 6] }
function cast(g: Game, face: number, ...results: number[]) {
  const pending = g.circuit!.specials!.pending?.kind
  const count = sides(pending && pending !== 'steal' ? pending : 'move')
  const motion = simulatedGesture(seeds[count][face-1])
  act(g, g.players[g.turn].id, { type: 'throw', motion }, 1, n => {
    const result = n === 65536 || n === 24 ? 0 : results.shift() ?? 0
    assert.ok(result >= 0 && result < n)
    return result
  })
  assert.equal(g.circuit!.specials!.roll!.face, face)
}
function roll(g: Game, face: number, ...results: number[]) {
  cast(g, face, ...results)
  if (g.circuit!.specials!.deciding) {
    act(g, g.players[g.turn].id, { type: 'destination', delta: 0 }, 1, n => n === 24 ? 0 : results.shift() ?? 0)
  }
}
const invalid = (g: Game, a: unknown) => {
  const before = structuredClone(g)
  assert.throws(() => act(g, 'a', a as Action, 1), RuleError)
  assert.deepEqual(g, before)
}

test('Sem cartas iniciais, oito casas fixas e seis cartas equiprováveis por horário', () => {
  const { g, s } = table()
  assert.deepEqual(s.hands, { a: [], b: [], c: [] })
  assert.equal(routeOf(g).length, 24)
  assert.deepEqual(specialStops, Array.from({ length: 8 }, (_, i) => 3 * i + 1))
  for (const at of specialStops) {
    const { g, a, s } = table()
    a.pos = at - 1
    roll(g, 1)
    assert.equal(s.pending?.kind, 'special')
    assert.equal(a.cash, 20)
    assert.deepEqual(s.hands.a, [])
  }
  for (const round of [1, 2, 3, 4]) {
    const pool = deck(round)
    assert.equal(new Set(pool).size, 6)
    assert.equal(pool.includes('steal'), round > 2)
    assert.equal(pool.includes('jam'), round < 3)
    for (const [index, key] of pool.entries()) {
      const { g, s } = table(round)
      roll(g, 1)
      roll(g, 1, index)
      assert.deepEqual(s.hands.a, [key])
      assert.equal(g.log[0], 'Ana recebeu uma carta especial.')
      assert.deepEqual(view(g, 'b', 4).circuit!.specials!.hands, {})
      assert.equal(view(g, 'b', 4).circuit!.specials!.counts!.a, 1)
    }
  }
})

test('O gesto altera o resultado. O cliente não pode escolher face, dado, alvo ou pular a jogada', () => {
  const { g } = table()
  for (const motion of [0, -1, 1.5, null, '6', 2 ** 32]) invalid(g, { type: 'throw', motion })
  for (const action of [{ type: 'endTurn' }, { type: 'rollDie' }, { type: 'advance', steps: 6 },
    { type: 'throw', motion: 123, face: 6 }, { type: 'playCard', card: 'shield' }]) invalid(g, action)
  const good = simulatedGesture(1)
  for (const motion of [null, { ...good, spin: [0,0,0] }, { ...good, velocity: [5000,0,0] },
    { ...good, x: 1001 }, { ...good, rotation: [1,0,0,0] }, { ...good, face: 6 }]) {
    invalid(g, { type: 'throw', motion })
  }
  invalid(g, { type: 'throw', motion: good, face: 6 })
})

test('O gesto produz voo, impactos, repouso estável e todas as faces. A leitura é reproduzível', () => {
  for (const count of [4,6] as Sides[]) {
    const faces = new Set<number>()
    for (const seed of seeds[count]) {
      const frames: Frame[] = []
      const motion = simulatedGesture(seed)
      const launch = { motion, surface: 0, orientation: 0 }
      assert.ok(isGesture(motion))
      const face = simulate(count, launch, frames)
      assert.ok(face)
      faces.add(face)
      assert.equal(simulate(count, JSON.parse(JSON.stringify(launch))), face)
      assert.ok(frames.length > 60 && frames.some(f => f.hit > 2))
      const flight = freeFlight(count, motion)
      assert.ok(flight.length > 1 && flight.length < frames.length)
      assert.deepEqual(flight, frames.slice(0, flight.length))
      assert.ok(flight.every(frame => !frame.hit))
      const end = frames.at(-1)!
      const rise = Math.max(...frames.map(f => f.p[1])) - frames[0].p[1]
      const lift = motion.velocity[1] / 100
      assert.ok(Math.abs(rise - lift*lift/(2*35)) < lift / 120)
      assert.notDeepEqual(frames[0].p, end.p)
      assert.notDeepEqual(frames[0].q, end.q)
      assert.ok(frames.slice(-8).every(f => upper(f.q, count).height > .999))
      const body = geometry[count]
      assert.ok(end.p[1] >= body.radius)
      assert.equal(upper(end.q, count).index + 1, face)
    }
    assert.equal(faces.size, count)
  }
})

test('Os símbolos são equiprováveis pela orientação inicial, com o mesmo arremesso e contatos', () => {
  const motion = simulatedGesture(8)
  const outcomes = Array(6).fill(0)
  let rest: Frame | undefined
  for (let orientation = 0; orientation < 24; orientation++) {
    const frames: Frame[] = []
    const result = simulate(6, { motion, surface: 81, orientation }, frames)!
    rest ??= frames.at(-1)
    assert.deepEqual(frames.at(-1), rest)
    outcomes[result-1]++
  }
  assert.deepEqual(outcomes, [4,4,4,4,4,4])
})

test('A face e o prazo persistem até a escolha. O desvio custa uma moeda e mantém a ação especial', () => {
  const { g, s, a } = table()
  s.hands.a = ['boat']
  cast(g, 4)
  assert.deepEqual([a.pos,a.cash,g.turn,s.deciding,g.deadline], [0,20,0,true,HOUR])
  invalid(g, { type: 'playCard', card: 'boat' })
  invalid(g, { type: 'throw', motion: simulatedGesture(3) })
  invalid(g, { type: 'endTurn' })
  invalid(g, { type: 'destination', delta: 2 })
  const same = JSON.parse(JSON.stringify(g)) as Game
  act(same, 'a', { type: 'destination', delta: 1 }, 5)
  assert.deepEqual([same.players[0].pos,same.players[0].cash], [5,21])
  assert.deepEqual(available(same), ['boat'])
  invalid(same, { type: 'destination', delta: 0 })
  act(g, 'a', { type: 'destination', delta: -1 }, 5, () => 0)
  assert.deepEqual([a.pos,a.cash], [3,27])
  assert.equal(g.deadline,HOUR)
})

test('Um desvio respeita o saldo, o mínimo de um passo e a chegada à terceira volta', () => {
  const { g, a, s } = table()
  a.cash = 0
  cast(g, 5)
  assert.equal(s.deciding, undefined)
  assert.deepEqual([a.pos, a.cash, g.turn], [5, 2, 1])

  const near = table()
  near.a.pos = 22
  near.a.laps = 2
  cast(near.g, 1)
  assert.deepEqual(destinations(near.g).map(d => [d.delta, d.steps, d.finish]), [[0, 1, false], [1, 2, true]])
  invalid(near.g, { type: 'destination', delta: -1 })
  act(near.g, 'a', { type: 'destination', delta: 1 }, 5)
  assert.deepEqual([near.g.status, near.a.cash, near.a.laps, near.s.pending], ['finished', 27, 3, undefined])
})

test('A previsão considera o presságio. O desvio muda a chegada e preserva a face do dado', () => {
  for (const omen of ['owl', 'urutau'] as const) {
    const { g, a } = table()
    g.circuit!.city!.players.a.omen = omen
    cast(g, 2)
    const expected = omen === 'owl' ? [8] : [8, 0]
    assert.deepEqual(stops(g, 3, 0, 3).map(o => o.coins), expected)
    act(g, 'a', { type: 'destination', delta: 1 }, 2, () => 1)
    assert.deepEqual([a.pos, a.cash], [3, 19 + expected.at(-1)!])
  }
  const { g, a, s } = table()
  g.circuit!.city!.players.a.omen = 'rush'
  cast(g, 4)
  act(g, 'a', { type: 'destination', delta: -1 }, 2, () => 0)
  assert.deepEqual([a.pos, a.cash, s.roll?.face], [3, 25, 4])
})

test('Guardar preserva a carta recebida, inclusive após preparar o dado ou vencer o prazo', () => {
  for (const key of ['extra4','extra6','paddle'] as const) {
    const { g, s } = table()
    roll(g, 1)
    roll(g, 1, deck(1).indexOf(key))
    assert.deepEqual(s.hands.a, [key])
    const fresh = structuredClone(g)
    act(fresh, 'a', { type: 'endTurn' }, 1)
    assert.equal(fresh.turn, 1)
    assert.deepEqual(fresh.circuit!.specials!.hands.a, [key])
    card(g, key, key === 'paddle' ? 'b' : undefined)
    assert.deepEqual(s.hands.a, [key])
    assert.ok(!s.played)
    assert.equal(view(g, 'b', 4).circuit!.specials!.pending, undefined)
    const expired = structuredClone(g)
    expire(expired, HOUR)
    assert.deepEqual(expired.circuit!.specials!.hands.a, [key])
    assert.equal(expired.turn, 1)
    act(g, 'a', { type: 'endTurn' }, 1)
    assert.equal(g.turn, 1)
    assert.deepEqual(s.hands.a, [key])
  }
  const { g, s } = table()
  s.hands.a = ['extra4']
  card(g, 'extra4')
  act(g, 'a', { type: 'keepCard' }, 1)
  assert.deepEqual(available(g), ['extra4'])
  roll(g, 1)
  invalid(g, { type: 'keepCard' })
  invalid(g, { type: 'endTurn' })
})

test('O prazo escolhe o destino do dado sem desvio ou novo lançamento', () => {
  const { g, s, a } = table()
  cast(g, 5)
  expire(g, HOUR)
  assert.deepEqual([a.pos,a.cash,g.turn,s.sequence], [5,22,1,1])
})

test('Pode usar a carta recebida no turno. Uma jogada comum e uma carta em qualquer ordem', () => {
  const { g, a, s } = table()
  roll(g, 1)
  roll(g, 1, 1)
  assert.equal(g.turn, 0)
  assert.deepEqual(available(g), ['boat'])
  invalid(g, { type: 'throw', motion: 12 })
  card(g, 'boat')
  assert.equal(a.pos, 3)
  assert.equal(a.cash, 28)
  assert.equal(g.turn, 1)
  s.hands.b = ['extra6', 'extra6']
  card(g, 'extra6')
  roll(g, 1)
  roll(g, 1, 1)
  assert.deepEqual(s.hands.b, ['extra6', 'boat'])
  assert.throws(() => card(g, 'boat'), RuleError)
  roll(g, 4)
  assert.equal(g.turn, 2)
})

test('Remo, dado especial e D4 em cadeia ficam com o atacante. Custos, voltas e cartas ficam com o alvo', () => {
  const { g, a, b, s } = table()
  s.hands.a = ['paddle', 'boat']
  b.pos = 1
  b.laps = 1
  invalid(g, { type: 'playCard', card: 'paddle', target: 'a' })
  card(g, 'paddle', 'b')
  roll(g, 3)
  assert.deepEqual([b.pos, b.laps, b.cash], [22, 0, 12])
  assert.deepEqual(s.pending, { kind: 'special', id: 'b', orientation: 0 })
  assert.throws(() => act(g, 'b', { type: 'throw', motion: simulatedGesture(12) }, 1), RuleError)
  roll(g, 3)
  roll(g, 3)
  assert.deepEqual([b.pos, b.laps, b.cash], [1, 1, 20])
  roll(g, 1, 1)
  assert.deepEqual([a.pos, a.cash, ...s.hands.a], [0, 20, 'boat'])
  assert.deepEqual(s.hands.b, ['boat'])
  assert.equal(g.turn, 0)
  assert.equal(g.deadline, HOUR)
  invalid(g, { type: 'playCard', card: 'boat' })
  roll(g, 5)
  assert.equal(g.turn, 1)
})

test('A primeira volta tem limite no Teatro. Festival atinge só o Centro e inclui quem caiu ali', () => {
  const { g, a, b, c, s } = table()
  b.pos = 2
  c.pos = 3
  s.hands.a = ['paddle']
  card(g, 'paddle', 'b')
  roll(g, 4, 0)
  assert.deepEqual([b.pos, b.laps, b.cash, a.cash, c.cash], [0, 0, 23, 23, 20])
  assert.equal(s.event, 'festival')
  assert.equal(g.circuit!.last!.steps, -2)
})

test('Dado especial, seis efeitos, D6 para moedas, D4 para casas, sem dívida', () => {
  for (const [i, kind] of ['card', 'back', 'forward', 'gain', 'loss', 'nothing'].entries()) {
    const { g, s, a } = table()
    a.cash = 2
    roll(g, 4)
    roll(g, i + 1)
    if (kind === 'card') assert.deepEqual(s.hands.a, ['paddle'])
    else if (kind === 'nothing') assert.deepEqual([g.turn, a.cash, a.pos], [1, 2, 4])
    else {
      assert.equal(s.pending?.kind, kind)
      const money = i > 2
      cast(g, money ? 6 : 3)
      assert.equal(sides(s.roll!.kind), money ? 6 : 4)
      if (money) assert.equal(a.cash, i === 3 ? 8 : 0)
      else assert.deepEqual(s.pending, { kind: 'special', id: 'a', orientation: 0 })
    }
  }
})

test('Trânsito bloqueia só o dado comum. Um adversário sem carta perde a vez', () => {
  for (const extra of [true, false]) {
    const { g, s, b } = table()
    s.hands.a = ['jam']
    if (extra) s.hands.b = ['extra4']
    card(g, 'jam', 'b')
    roll(g, 5)
    if (extra) {
      assert.equal(g.turn, 1)
      assert.throws(() => roll(g, 2), RuleError)
      card(g, 'extra4')
      roll(g, 3)
      assert.deepEqual([b.pos, b.cash], [3, 28])
    }
    assert.equal(g.turn, 2)
    assert.deepEqual(s.jammed, [])
  }
})

test('Mão sem limite, cartas repetidas, descarte público da metade arredondada para cima', () => {
  const { g, s } = table()
  s.hands.a = ['discard', 'steal', 'discard']
  s.hands.b = ['paddle', 'boat', 'extra6', 'jam', 'jam']
  assert.deepEqual(available(g), ['discard', 'discard'])
  assert.equal(view(g, 'a', 1).circuit!.specials!.counts!.b, 4)
  invalid(g, { type: 'playCard', card: 'steal', target: 'b' })
  invalid(g, { type: 'playCard', card: 'discard', target: 'c' })
  card(g, 'discard', 'b')
  assert.deepEqual(s.hands.b, ['jam', 'jam'])
  assert.match(view(g, 'c', 2).log[0], /Remo, Lancha e Movimento extra/)
  assert.deepEqual(view(g, 'a', 3).circuit!.specials!.hands, {})
})

test('Roubo compromete a ação antes da revelação e só o autor pode consultar e escolher', () => {
  const { g, s } = table(3)
  s.hands.a = ['steal', 'jam']
  s.hands.b = ['jam', 'boat']
  invalid(g, { type: 'playCard', card: 'jam', target: 'b' })
  card(g, 'steal', 'b')
  invalid(g, { type: 'throw', motion: 1 })
  invalid(g, { type: 'takeCard', card: 'paddle' })
  const restored = JSON.parse(JSON.stringify(g)) as Game
  for (const id of ['b', 'c']) assert.deepEqual(view(restored, id, 2).circuit!.specials!.hands, {})
  assert.deepEqual(view(restored, 'a', 2).circuit!.specials!.hands, { b: ['jam', 'boat'] })
  act(restored, 'a', { type: 'takeCard', card: 'jam' }, 2)
  assert.deepEqual(restored.circuit!.specials!.hands, { a: ['jam', 'jam'], b: ['boat'], c: [] })
  assert.doesNotMatch(JSON.stringify(view(restored, 'c', 3)), /"jam"|Trânsito|Lancha/)
})

test('Apagão desliga só as oito casas especiais e termina no início do próximo turno do dono', () => {
  const { g, a, s } = table(3)
  a.pos = 23
  roll(g, 1, 1)
  assert.equal(s.blackout, 'a')
  roll(g, 1)
  assert.equal(s.pending, undefined)
  assert.equal(g.turn, 2)
  roll(g, 5)
  assert.equal(s.blackout, undefined)
  assert.equal(g.turn, 0)
})

test('Toda carona ativa a chegada, inclusive para outros peões. A terceira volta encerra e empata por moedas', () => {
  const { g, a, b, c, s } = table()
  a.pos = 10
  b.pos = 11
  roll(g, 2)
  assert.deepEqual([a.pos, a.cash, b.pos], [14, 25, 13])
  assert.deepEqual(s.pending, { kind: 'special', id: 'b', orientation: 0 })
  b.laps = 2
  b.pos = 22
  c.cash = 28
  roll(g, 3)
  roll(g, 4)
  assert.equal(g.status, 'finished')
  assert.equal(g.deadline, null)
  assert.deepEqual([b.pos, b.laps, b.cash], [0, 3, 28])
  assert.deepEqual(circuitWinners(g), [b, c])
  assert.equal(s.pending, undefined)
  assert.deepEqual(s.rides, [])
})

test('A carona da Matinta aguarda a jogada comum e não interfere na Lancha', () => {
  const { g, a, s } = table()
  a.pos = 3
  s.hands.a = ['boat']
  Object.assign(g.circuit!.city!.players.a, { omen: 'matinta', coffee: 5 })
  card(g, 'boat')
  assert.equal(a.pos, 5)
  assert.equal(a.cash, 22)
  assert.equal(g.circuit!.city!.players.a.omen, 'matinta')
  roll(g, 3)
  assert.equal(a.cash, 20)
  assert.equal(g.circuit!.city!.players.a.omen, undefined)
})

test('O prazo resolve dados pendentes sem gastar cartas guardadas nem repetir a jogada', () => {
  const { g, a, s } = table()
  s.hands.a = ['boat']
  roll(g, 1)
  assert.equal(expire(g, HOUR, () => 6), 1)
  assert.equal(expire(g, HOUR, () => 6), 0)
  assert.deepEqual([g.turn, a.pos, ...s.hands.a], [1, 1, 'boat'])
  assert.equal(g.deadline, HOUR * 2)
})
