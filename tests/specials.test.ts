import { test } from 'node:test'
import assert from 'node:assert/strict'
import { act, create, expire, HOUR, join, RuleError, view, type Action, type Game } from '../shared/game'
import { circuitWinners, routeOf } from '../shared/circuit'
import { arrivalOffers, destinations, risky, stops } from '../shared/special-journey'
import { ridesOf } from '../shared/special-links'
import { connections } from '../src/circuit/connections'
import { freeFlight, geometry, isGesture, simulate, upper, type Frame, type Sides } from '../shared/die'
import { available, deck, specialReasons, specialStops, sides, simulatedGesture, symbols, type Card } from '../shared/specials'

function start(pick: (count: number) => number) {
  const g = create('SIM', { id: 'a', name: 'Ana' }, { world: 'circuit', name: 'Manaus', rounds: 0, hours: 1 })
  join(g, { id: 'b', name: 'Bia' })
  join(g, { id: 'c', name: 'Caio' })
  act(g, 'a', { type: 'start' }, 0, pick)
  return g
}
// Cenário sem cartas para testar cada efeito isoladamente.
function table(round = 1) {
  const g = start(() => 0)
  for (const player of g.players) g.circuit!.specials!.hands[player.id] = []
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

test('A largada sorteia uma carta sigilosa por pessoa e admite cartas repetidas', () => {
  for (let i = 0; i < deck(1).length; i++) {
    let draws = 0
    const g = start(n => {
      assert.equal(n, 6)
      return (i + draws++) % n
    })
    assert.equal(draws, 3)
    for (const [seat, p] of g.players.entries()) {
      assert.deepEqual(g.circuit!.specials!.hands[p.id], [deck(1)[(i + seat) % 6]])
    }
    assert.deepEqual(view(g, 'a', 1).circuit!.specials!.hands, { a: [deck(1)[i]] })
    assert.deepEqual(view(g, 'b', 1).circuit!.specials!.hands, {})
    assert.deepEqual(view(g, 'b', 1).circuit!.specials!.counts, { a: 1, b: 1, c: 1 })
    assert.throws(() => act(g, 'a', { type: 'start' }, 1), RuleError)
    assert.deepEqual(g.circuit!.specials!.hands.a, [deck(1)[i]])
  }
  assert.deepEqual(start(() => 0).circuit!.specials!.hands, { a: ['paddle'], b: ['paddle'], c: ['paddle'] })
})

test('Oito casas fixas e seis cartas equiprováveis por horário', () => {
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
  assert.deepEqual([same.players[0].pos,same.players[0].cash], [5,19])
  assert.deepEqual(available(same), ['boat'])
  invalid(same, { type: 'destination', delta: 0 })
  act(g, 'a', { type: 'destination', delta: -1 }, 5, () => 0)
  assert.deepEqual([a.pos,a.cash], [3,19])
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
    cast(g, 3)
    const expected = omen === 'owl' ? [8] : [8, 0]
    assert.deepEqual(stops(g, 3, 0, 3).map(o => o.coins), expected)
    act(g, 'a', { type: 'destination', delta: 0 }, 2, () => 1)
    assert.deepEqual([a.pos, a.cash], [3, 20 + expected.at(-1)!])
  }
  const { g, a, s } = table()
  g.circuit!.city!.players.a.omen = 'rush'
  cast(g, 4)
  act(g, 'a', { type: 'destination', delta: -1 }, 2, () => 0)
  assert.deepEqual([a.pos, a.cash, s.roll?.face], [3, 17, 4])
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
  assert.equal(a.cash, 20)
  assert.equal(g.turn, 1)
  s.hands.b = ['extra6', 'extra6']
  card(g, 'extra6')
  roll(g, 1)
  assert.equal(s.pending, undefined)
  assert.deepEqual(s.hands.b, ['extra6'])
  assert.throws(() => card(g, 'boat'), RuleError)
  roll(g, 4)
  assert.equal(g.turn, 2)
})

test('Remo recua o alvo sem ativar a casa. A volta mantém o custo e dá outra carta ao ser refeita', () => {
  const { g, a, b, s } = table()
  s.hands.a = ['paddle', 'boat']
  b.pos = 1
  b.laps = 1
  invalid(g, { type: 'playCard', card: 'paddle', target: 'a' })
  card(g, 'paddle', 'b')
  assert.throws(() => act(g, 'b', { type: 'throw', motion: simulatedGesture(12) }, 1), RuleError)
  roll(g, 3)
  assert.deepEqual([b.pos, b.laps, b.cash], [22, 0, 12])
  assert.deepEqual(s.payments, [{ id: b.id, at: 0, coins: -8 }])
  assert.equal(s.pending, undefined)
  assert.deepEqual([a.pos, a.cash, ...s.hands.a], [0, 20, 'boat'])
  invalid(g, { type: 'playCard', card: 'boat' })
  assert.equal(g.deadline, HOUR)
  roll(g, 5)
  assert.equal(g.turn, 1)
  roll(g, 3)
  assert.deepEqual([b.pos, b.laps, b.cash], [1, 1, 20])
  assert.equal(g.circuit!.specials!.pending?.kind, 'special')
  assert.deepEqual(s.hands.b, [deck(g.round)[0]])
  assert.deepEqual(view(g, 'a', 4).circuit!.specials!.hands, {})
  roll(g, 1, 1)
  assert.deepEqual(s.hands.b, ['paddle', 'boat'])
})

test('Recuar até o Teatro não ativa o Festival. A chegada direta premia o Centro e dá a carta da volta', () => {
  const { g, a, b, c, s } = table()
  b.pos = 2
  c.pos = 3
  s.hands.a = ['paddle']
  card(g, 'paddle', 'b')
  roll(g, 4)
  assert.deepEqual([b.pos, b.laps, b.cash, a.cash, c.cash], [0, 0, 20, 20, 20])
  assert.equal(s.event, undefined)
  assert.equal(g.circuit!.last!.steps, -2)
  a.pos = 23
  cast(g, 1)
  act(g, 'a', { type: 'destination', delta: 0 }, 2, n => n === 6 ? 2 : 0)
  assert.equal(s.event, 'festival')
  assert.deepEqual([a.cash, b.cash, c.cash], [31, 23, 20])
  assert.deepEqual(s.hands.a, [deck(1)[2]])
  assert.deepEqual(s.payments?.map(p => [p.id, p.coins]), [['a',8],['a',3],['b',3]])
})

test('Descartar protege a chegada, não gasta a ação e revela só o descarte. Pode ser uma carta de outro horário', () => {
  const { g, a, s } = table()
  a.pos = 5
  s.hands.a = ['boat','steal','boat']
  cast(g, 3)
  assert.equal(s.mayDiscard, true)
  assert.deepEqual(view(g, 'a', 3).circuit!.specials!.hands.a, s.hands.a)
  assert.deepEqual(view(g, 'b', 3).circuit!.specials!.hands, {})
  invalid(g, { type: 'destination', delta: 0, discard: 'paddle' })
  invalid(g, { type: 'destination', delta: 1, discard: 'boat' })
  act(g, 'a', { type: 'destination', delta: 0, discard: 'steal' }, 2)
  assert.deepEqual([a.pos, a.cash, s.pending, s.event, s.payments], [8,20,undefined,undefined,undefined])
  assert.deepEqual(available(g), ['boat','boat'])
  assert.match(view(g, 'b', 4).log.join(' '), /descartou Roubo/)
  invalid(g, { type: 'destination', delta: 0, discard: 'boat' })
  card(g, 'boat')
  assert.deepEqual([a.pos, a.cash, s.pending], [10,20,undefined])
  assert.deepEqual(s.hands.a, ['boat'])
})

test('Com saldo zero ainda dá para evitar o dado especial. Não se descarta em uma casa só de prêmio', () => {
  const { g, a, s } = table()
  a.cash = 0
  s.hands.a = ['paddle']
  cast(g, 1)
  assert.ok(s.deciding && s.mayDiscard)
  act(g, 'a', { type: 'destination', delta: 0, discard: 'paddle' }, 2)
  assert.deepEqual([a.pos, a.cash, s.pending, g.turn],[1,0,undefined,1])
  s.hands.b = ['boat']
  cast(g, 5)
  assert.equal(s.mayDiscard, undefined)
  assert.throws(() => act(g, 'b', { type: 'destination', delta: 0, discard: 'boat' }, 2), RuleError)
})

test('A Cobra Grande só resolve a Ponte. A chegada no Igarapé não sorteia outra história', () => {
  const { g, a, s } = table(4)
  roll(g, 2)
  assert.deepEqual([a.pos, a.cash, s.event], [3, 21, 'snake'])
  assert.equal(g.circuit!.last!.result.extra, 1)
  assert.equal(g.circuit!.city!.players.a.omen, undefined)
  assert.equal(s.notes.some(note => note.includes('Matinta')), false)
  assert.deepEqual(connections(g, g.circuit!.last).map(l => [l.from, l.to, l.shortcut]), [[2,3,true]])
  assert.deepEqual(connections(g), [])
})

test('As 24 casas explicam seus valores em cada horário. Consultar não antecipa sorteios nem viagens', () => {
  for (const round of [1, 2, 3, 4]) {
    const { g, a, c } = table(round)
    a.pos = 2
    c.pos = 3
    const saved = structuredClone(g)
    for (let at = 0; at < 24; at++) {
      const options = stops(g, at)
      if (specialStops.includes(at)) {
        assert.deepEqual(options, [])
        for (const symbol of symbols) assert.ok(specialReasons[at][symbol])
      } else {
        assert.ok(options.length)
        for (const o of options) assert.ok(o.label && o.text && Number.isInteger(o.coins))
      }
    }
    assert.deepEqual(connections(g), [])
    assert.deepEqual(g, saved)
  }
})

test('A Vazante remunera o passeio, reduz a conta e expira com a ligação antes da próxima vez do guia', () => {
  const { g, a, b, s } = table(2)
  assert.equal(stops(g, 20)[0].coins, -2)
  roll(g, 3, 1)
  assert.deepEqual([a.cash, s.event], [23, 'low'])
  assert.match(g.circuit!.last!.result.text, /passeio.*1 moeda/)
  assert.deepEqual(stops(g, 3).map(o => o.coins), [-2])
  assert.deepEqual(stops(g, 17).map(o => o.coins), [-1])
  assert.deepEqual(connections(g).map(l => [l.from, l.to, l.shortcut]), [[3,20,false]])
  b.pos = 18
  s.hands.b = ['boat']
  cast(g, 2)
  assert.ok(s.mayDiscard)
  assert.equal(arrivalOffers(g, 20, 2)[0].coins, -1)
  const restored = JSON.parse(JSON.stringify(g)) as Game
  act(restored, b.id, { type: 'destination', delta: 0, discard: 'boat' }, 2)
  assert.equal(restored.players[1].cash, 20)
  act(g, b.id, { type: 'destination', delta: 0 }, 2)
  assert.deepEqual([b.cash, s.event, g.circuit!.last!.result.coins], [19, 'beach', -1])
  assert.deepEqual(s.payments, [{ id: 'b', at: 20, coins: -1 }])
  assert.ok(g.log[0].includes(g.circuit!.last!.result.text))
  assert.match(g.log[0], /Prato do dia -1/)
  act(g, b.id, { type: 'endTurn' }, 3)
  roll(g, 5)
  assert.equal(g.turn, 0)
  assert.deepEqual(connections(g), [])
  assert.equal(stops(g, 20)[0].coins, -2)
})

test('A conta respeita o urutau e o saldo disponível. A prévia e o histórico conferem com a cobrança', () => {
  for (const [cash, guarded, price] of [[20,true,0],[1,false,-1],[0,false,0]] as const) {
    const { g, a } = table()
    a.pos = 18
    a.cash = cash
    if (guarded) g.circuit!.city!.players.a.omen = 'urutau'
    const [meal] = arrivalOffers(g, 20, 2)
    assert.equal(meal.coins, price)
    assert.equal(risky(g, 20, 2), price < 0)
    roll(g, 2)
    assert.equal(a.cash, cash + price)
    assert.equal(g.circuit!.last!.result.text, meal.text)
    assert.ok(g.log[0].includes(meal.text))
  }
})

test('O boto só mostra a carona realizada e não recalcula o último colocado após a chegada', () => {
  const { g, a, b, c } = table(2)
  a.pos = 14
  c.pos = 2
  assert.deepEqual(connections(g), [])
  roll(g, 1, 1)
  assert.deepEqual([a.pos, b.pos, c.pos], [15,3,2])
  const last = g.circuit!.last!
  assert.deepEqual(ridesOf(last), [{ id: 'b', from: 0, to: 3 }])
  assert.ok(g.log.includes(b.name + ' · Teatro Amazonas → Igarapé'))
  assert.deepEqual(connections(g, last).map(l => [l.from,l.to]), [[0,3]])
  assert.deepEqual(connections(g), [])
  const alone = table(2)
  alone.a.pos = 14
  alone.b.pos = 4
  alone.c.pos = 5
  assert.match(stops(alone.g, 15)[1].text, /não consegue/)
  roll(alone.g, 1, 0)
  assert.match(alone.g.circuit!.last!.result.text, /Não há outro peão/)
  assert.deepEqual(ridesOf(alone.g.circuit!.last!), [])
})

test('A Matinta conserva a origem do pedido. O café só vira trajeto quando é servido', () => {
  for (const [from, cafe] of [[3,5],[11,14]]) {
    const { g, a } = table(4)
    a.pos = from - 1
    roll(g, 1, 1)
    assert.deepEqual(connections(g).map(l => [l.from, l.to, l.shortcut]), [[from,cafe,false]])
    roll(g, 5)
    roll(g, 5)
    roll(g, cafe - from)
    assert.equal(g.circuit!.specials!.event, 'coffee')
    assert.deepEqual(connections(g), [])
    assert.deepEqual(ridesOf(g.circuit!.last!), [{ id: 'a', from: cafe, to: cafe + 3 }])
  }
})

test('O INPA só liga o Jardim quando falta a coleta de lá, até a segunda participação', () => {
  for (const choice of [0,1]) {
    const { g, a, b } = table()
    a.pos = 10
    roll(g, 1, choice)
    assert.deepEqual(connections(g).map(l => [l.from, l.to]), choice ? [] : [[11,12]])
    b.pos = choice ? 10 : 11
    roll(g, 1)
    assert.deepEqual([a.cash, b.cash], [27, 24])
    assert.deepEqual(connections(g), [])
  }
})

test('A revoada indica o pouso sorteado. O lanche é pago e a viagem ao Jardim é gratuita', () => {
  const { g, a, b } = table()
  a.pos = 8
  roll(g, 1, 1, 0)
  assert.deepEqual(connections(g).map(l => [l.from, l.to, l.shortcut]), [[9,8,false]])
  assert.match(g.circuit!.last!.result.text, /Lanchonete/)
  b.pos = 6
  roll(g, 2)
  assert.deepEqual([b.pos,b.cash], [12,18])
  assert.deepEqual(connections(g), [])
  assert.deepEqual(ridesOf(g.circuit!.last!), [{ id: 'b', from: 8, to: 12 }])
})

test('Piracema e reflexos respeitam o dado roxo. O Porto só recebe por um serviço', () => {
  for (const round of [2,3]) {
    const { g, a } = table(round)
    a.pos = 17
    roll(g, 1)
    assert.deepEqual(stops(g, 19), [])
    assert.ok(connections(g).every(l => l.from !== 19 && l.to !== 19 && !l.shortcut))
    if (round === 2) {
      assert.doesNotMatch(g.circuit!.last!.result.text, /Canoa/)
      assert.deepEqual(connections(g).map(l => l.to), [3,15])
    } else {
      assert.equal(stops(g, 20)[0].coins, -2)
      assert.equal(stops(g, 17)[0].coins, 2)
      assert.match(stops(g, 17)[0].text, /descarregar/)
    }
  }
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
      else assert.deepEqual([a.pos, a.cash, s.pending], [i === 1 ? 1 : 7, 2, undefined])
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
      assert.deepEqual([b.pos, b.cash], [3, 20])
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
  cast(g, 1)
  act(g, 'a', { type: 'destination', delta: 0 }, 2, n => n === 6 ? 0 : 1)
  assert.equal(s.blackout, 'a')
  assert.deepEqual(s.hands.a, [deck(3)[0]])
  act(g, 'a', { type: 'endTurn' }, 3)
  roll(g, 1)
  assert.equal(s.pending, undefined)
  assert.equal(g.turn, 2)
  roll(g, 5)
  assert.equal(s.blackout, undefined)
  assert.equal(g.turn, 0)
})

test('Caronas ignoram o destino de todos os peões. A terceira volta encerra e empata por moedas', () => {
  const { g, a, b, c, s } = table()
  a.pos = 10
  b.pos = 11
  roll(g, 2)
  assert.deepEqual([a.pos, a.cash, b.pos], [14, 22, 13])
  assert.equal(s.pending, undefined)
  assert.equal(g.turn, 1)
  b.laps = 2
  b.pos = 22
  c.cash = 28
  roll(g, 3)
  assert.deepEqual(s.hands.b, [deck(1)[0]])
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
  assert.equal(a.cash, 20)
  assert.equal(g.circuit!.city!.players.a.omen, 'matinta')
  roll(g, 3)
  assert.equal(a.cash, 18)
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
