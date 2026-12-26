import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, board, create, join, money, rent, view, type Game } from '../shared/game'
import { residents } from '../shared/neighborhood'
import { exits, journeys } from '../shared/routes'
import { script } from '../src/story'
import { Playback } from '../src/playback'

function room() {
  const g = create('SALA', { id: 'a', name: 'Ana' }, { name: 'Rua', hours: 24, rounds: 12 })
  join(g, { id: 'b', name: 'Bia' })
  join(g, { id: 'c', name: 'Caio' })
  act(g, 'a', { type: 'start' }, 0)
  return g
}
const snapshot = (g: Game) => structuredClone(view(g, 'a', g.last?.n ?? 0))
function explore(tile: number) {
  const g = room()
  const from = board.findIndex((_, i) => exits(i).includes(tile))
  g.players[0].pos = from
  act(g, 'a', { type: 'roll', free: true }, 1, () => 0)
  if (g.stage === 'route') act(g, 'a', { type: 'route', way: exits(from)[0] === tile ? 0 : 1 }, 2)
  assert.equal(g.players[0].pos, tile)
  return g
}
test('Cada compra separa o convite do morador do efeito e do aluguel real', () => {
  const voices = new Set<string>()
  for (const [i, tile] of board.entries()) {
    if (!tile.price) continue
    const g = explore(i)
    const before = snapshot(g)
    act(g, 'a', { type: 'visit', mode: 'buy' }, 3)
    const after = snapshot(g)
    const shots = script(before, after, 'a')
    const [intro, result] = shots.slice(-2)
    assert.equal(intro.kind, 'deed', tile.name)
    assert.equal(result.kind, 'attraction', tile.name)
    assert.ok(intro.card!.speaker!.startsWith(residents[i][0]))
    voices.add(intro.card!.text)
    assert.ok(result.subtitle!.includes(money(rent(after, i))))
    assert.deepEqual(script(after, snapshot(g), 'a'), [])
  }
  assert.equal(voices.size, 24)
})
test('Sem limite de leitura, uma confirmação por fala e fila independente dos demais turnos', () => {
  const g = explore(2)
  const reel = new Playback()
  const cue = () => reel.cue!
  reel.receive(snapshot(g), 'a', false)
  act(g, 'a', { type: 'visit', mode: 'buy' }, 3)
  const purchase = snapshot(g)
  reel.receive(purchase, 'a', false)
  const opening = cue()
  assert.equal(opening.ready, false)
  reel.advance(opening)
  const speech = cue()
  assert.equal(speech.ready, true)
  assert.equal(speech.shot.kind, 'deed')
  assert.equal(speech.pages, 2)
  reel.advance(opening)
  assert.equal(cue(), speech)
  act(g, 'b', { type: 'roll', free: true }, 4, () => 1)
  const other = snapshot(g)
  reel.receive(other, 'a', false)
  reel.tick(7 * 86400000)
  assert.equal(cue(), speech)
  assert.equal(reel.room, purchase)
  reel.advance(speech)
  reel.advance(speech)
  assert.equal(cue().shot.kind, 'attraction')
  assert.ok(!cue().ready)
  reel.tick(60000)
  const result = cue()
  assert.equal(result.page, 2)
  assert.equal(result.shot.card!.title, 'Casa cheia')
  assert.match(result.shot.card!.text, /Bia e Caio chegaram/)
  reel.advance(result)
  assert.equal(reel.room, other)
  assert.equal(cue().shot.actor, 'b')
  assert.equal(cue().shot.kind, 'dice')
  reel.receive(null, 'a', false)
  assert.equal(reel.cue, null)
  assert.equal(reel.room, null)
})
test('Movimento reduzido mantém a confirmação e não repete o trecho já explorado', () => {
  const g = room()
  const reel = new Playback()
  const before = snapshot(g)
  reel.receive(before, 'a', true)
  act(g, 'a', { type: 'roll', free: true }, 1, () => 1)
  reel.receive(snapshot(g), 'a', true)
  assert.ok(reel.cue?.ready)
  reel.advance(reel.cue)
  act(g, 'a', { type: 'route', way: 0 }, 2)
  const street = snapshot(g)
  reel.receive(street, 'a', true)
  assert.equal(reel.cue, null)
  act(g, 'a', { type: 'step', index: 2 }, 3)
  const stop = snapshot(g)
  assert.deepEqual(script(street, stop, 'a'), [])
  act(g, 'a', { type: 'visit', mode: 'mission' }, 4)
  const after = snapshot(g)
  assert.deepEqual(
    script(stop, after, 'a').map((s) => s.kind),
    ['report'],
  )
  assert.deepEqual(script(stop, after, 'c'), [])
})
test('Alterar movimento durante uma cena conserva a fala em leitura e respeita a preferência na fila', () => {
  const g = room()
  const reel = new Playback()
  const cue = () => reel.cue!
  reel.receive(snapshot(g), 'a', false)
  act(g, 'a', { type: 'roll', free: true }, 1, () => 1)
  reel.receive(snapshot(g), 'a', false)
  const roll = cue()
  reel.tick(200)
  reel.setReduced(true)
  const card = cue()
  assert.equal(card.shot, roll.shot)
  assert.equal(card.ready, true)
  assert.equal(card.clock.ms, roll.shot.duration)
  reel.advance(roll)
  assert.equal(cue(), card)
  act(g, 'a', { type: 'route', way: 0 }, 2)
  const street = snapshot(g)
  reel.receive(street, 'a', true)
  reel.setReduced(false)
  assert.equal(cue(), card)
  reel.advance(card)
  assert.equal(cue().shot.kind, 'walk')
  assert.equal(cue().ready, false)
  reel.setReduced(true)
  assert.equal(reel.cue, null)
  assert.equal(reel.room, street)
  reel.setReduced(false)
  assert.equal(reel.cue, null)
})
test('Cada viagem mostra a partida e o destino, sem duplicar a caminhada', () => {
  for (const [id, route] of Object.entries(journeys)) {
    const g = explore(Number(id)),
      before = snapshot(g)
    act(g, 'a', { type: 'visit', mode: 'enter' }, 3)
    const shots = script(before, snapshot(g), 'a')
    assert.deepEqual(
      shots.slice(0, 2).map((s) => [s.kind, s.tile]),
      [
        ['departure', Number(id)],
        ['travel', route.to],
      ],
    )
    assert.ok(shots[1].card?.title.includes(board[route.to].city))
  }
})
test('Duas ações na mesma atualização preservam a volta pela rua e a ordem de chegada', () => {
  const g = room()
  act(g, 'a', { type: 'roll', free: true }, 1, () => 2)
  act(g, 'a', { type: 'route', way: 0 }, 2)
  act(g, 'a', { type: 'step', index: 4 }, 3)
  const earlier = snapshot(g)
  act(g, 'a', { type: 'step', index: 1 }, 4)
  const last = snapshot(g)
  act(g, 'a', { type: 'visit', mode: 'buy' }, 5)
  const returnTrip = script(earlier, snapshot(g), 'c')
  assert.equal(returnTrip[0].tile, 5)
  assert.deepEqual(returnTrip[0].path, [4, 3, 2])
  act(g, 'b', { type: 'roll', free: true }, 6, () => 1)
  const shots = script(last, snapshot(g), 'c')
  assert.deepEqual(
    shots.map((s) => s.kind),
    ['deed', 'attraction', 'dice', 'walk'],
  )
  assert.equal(shots[2].actor, 'b')
})
test('O acerto de aluguel só apresenta o desastre sorteado ou o pagamento confirmado', () => {
  for (const pick of [-1, 0, 1, 2]) {
    const g = explore(2)
    g.lots[2] = { owner: 'c', level: 1 }
    act(g, 'a', { type: 'visit', mode: 'enter' }, 3)
    const before = snapshot(g)
    act(g, 'a', { type: pick < 0 ? 'pay' : 'default' }, 4, () => pick)
    const shots = script(before, snapshot(g), 'a')
    assert.equal(shots.length, 1)
    assert.equal(shots[0].card?.title, ['Aluguel pago', 'Alagamento', 'Deslizamento', 'Vendaval'][pick + 1])
    assert.equal(shots[0].actor, 'a')
  }
})
