import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  act,
  board,
  create,
  join,
  maxStars,
  operations,
  rent,
  stars,
  view,
} from '../shared/game'
import { changeInProperty, deed } from '../src/ownership'
import { script } from '../src/story'
import { music, track } from '../src/music'
import { highlights } from '../src/xray'

function start() {
  const g = create('SALA', { id: 'a', name: 'Ana' }, { name: 'Centro', hours: 24, rounds: 8 })
  join(g, { id: 'b', name: 'Bia' })
  act(g, 'a', { type: 'start' }, 0)
  return g
}
test('A compra dá a primeira estrela, as duas melhorias aumentam a cobrança e a quarta estrela é recusada', () => {
  const g = start()
  const before = structuredClone(view(g, 'a', 1))
  act(g, 'a', { type: 'roll' }, 1, () => 0)
  act(g, 'a', { type: 'route', way: 0 }, 2)
  assert.equal(stars(g.lots[2]), 0)
  assert.equal(deed(before, 2), undefined)
  act(g, 'a', { type: 'buy' }, 3)
  const room = view(g, 'a', 2)
  assert.equal(changeInProperty(before, room)?.tile, 2)
  assert.equal(deed(room, 2)?.name, 'Ana')
  assert.equal(deed(room, 2)?.stars, 1)
  assert.equal(rent(g, 2), 55)
  for (const n of [2, 3, 4]) {
    g.turn = 0
    g.improved = false
    const previous = structuredClone(view(g, 'a', n))
    const improve = () => act(g, 'a', { type: 'improve', tile: 2 }, 3 + n)
    if (n > 3) {
      assert.ok(!operations(g, 2).some((op) => op.type === 'improve'))
      assert.throws(improve)
      assert.equal(stars(g.lots[2]), 3)
      assert.equal(changeInProperty(previous, view(g, 'a', 5)), undefined)
    } else {
      const forecast = rent(g, 2, { ...g.lots[2], level: g.lots[2].level + 1 })
      improve()
      const next = view(g, 'a', n + 1)
      assert.equal(changeInProperty(previous, next)?.title, 'Nova estrela')
      assert.equal(deed(next, 2)?.stars, n)
      assert.equal(deed(next, 2)?.amount, 55 * n)
      assert.equal(forecast, rent(g, 2))
      assert.match(highlights(next, 'b', 'Donos')[2]!.detail, new RegExp('Ana · ' + n + ' estrelas'))
    }
  }
  g.turn = 1
  g.players[1].pos = 0
  act(g, 'b', { type: 'roll' }, 22, () => 0)
  act(g, 'b', { type: 'route', way: 0 }, 23)
  const cash = g.players[0].cash
  const tenantCash = g.players[1].cash
  const legacy = structuredClone(g)
  delete legacy.market
  act(legacy, 'b', { type: 'pay' }, 24)
  assert.equal(legacy.players[0].cash, cash + 165)
  assert.equal(legacy.players[1].cash, tenantCash - 165)
  act(g, 'b', { type: 'pay' }, 24)
  assert.equal(view(g, 'b', 6).lastTurn!.cash, tenantCash - 165)
  assert.equal(g.players[1].cash, tenantCash - 165 + 30)
  const income = g.market!.last.find((item) => item.owner === 'a')!.income
  assert.ok(income > 0)
  assert.equal(g.players[0].cash, cash + 165 + income)
})
test('As placas acompanham par, festival, danos, hipoteca e devolução do terreno', () => {
  const g = start()
  const room = view(g, 'a', 1)
  const sign = () => deed(room, 2)
  g.lots[1] = { owner: 'b', level: 0 }
  const preview = rent(g, 2, { owner: 'b', level: 0 })
  g.lots[2] = { owner: 'b', level: 0 }
  assert.equal(sign()?.amount, preview)
  assert.equal(preview, 83)
  assert.equal(sign()?.number, 2)
  assert.equal(sign()?.status, 'Aluga-se')
  room.round = 7
  assert.equal(sign()?.amount, 103)
  g.lots[2].damage = 1
  assert.equal(sign()?.status, 'Danificado')
  assert.equal(sign()?.amount, 52)
  g.lots[2].damage = 2
  assert.equal(sign()?.status, 'Interditado')
  assert.equal(sign()?.amount, 0)
  g.lots[2].damage = 0
  g.lots[2].mortgage = 121
  assert.equal(sign()?.status, 'Hipotecado')
  assert.equal(sign()?.amount, 0)
  act(g, 'a', { type: 'kick', target: 'b' }, 1)
  assert.equal(sign(), undefined)
})
test('A troca é uma única cena para as partes, sem disparar a atração ou interromper outro jogador', () => {
  const g = create('SALA', { id: 'a', name: 'Ana' }, { name: 'Centro', hours: 24, rounds: 8 })
  join(g, { id: 'b', name: 'Bia' })
  join(g, { id: 'c', name: 'Caio' })
  act(g, 'a', { type: 'start' }, 0)
  g.lots[1] = { owner: 'a', level: 0 }
  g.lots[2] = { owner: 'b', level: 0 }
  act(g, 'a', {
    type: 'propose',
    to: 'b',
    give: { cash: 40, tiles: [1] },
    want: { cash: 0, tiles: [2] },
  }, 1)
  const before = structuredClone(view(g, 'a', 1))
  act(g, 'b', { type: 'respond', proposal: before.proposals![0].id, decision: 'accept' }, 2)
  const after = view(g, 'a', 2)
  for (const id of ['a', 'b']) {
    const shots = script(before, after, id)
    assert.equal(shots.length, 1)
    assert.equal(shots[0].kind, 'deed')
    assert.equal(shots[0].card?.title, 'Negócio fechado')
    assert.equal(shots[0].tile, id === 'a' ? 2 : 1)
    assert.match(shots[0].card!.text, /Ver-o-Peso.*R\$ 40.*Teatro Amazonas/)
    assert.equal(shots[0].special, undefined)
  }
  assert.deepEqual(script(before, after, 'c'), [])
  assert.deepEqual(script(after, after, 'a'), [])
})
test('Remover o credor encerra a cobrança sem anunciar um pagamento inexistente', () => {
  const g = start()
  g.lots[2] = { owner: 'b', level: 0 }
  act(g, 'a', { type: 'roll' }, 1, () => 0)
  act(g, 'a', { type: 'route', way: 0 }, 2)
  const before = structuredClone(view(g, 'a', 1))
  assert.equal(before.stage, 'rent')
  act(g, 'a', { type: 'kick', target: 'b' }, 3)
  const after = view(g, 'a', 2)
  assert.equal(after.players[0].cash, before.players[0].cash)
  assert.deepEqual(script(before, after, 'a'), [])
})
test('Os 24 imóveis respeitam a mesma escala no aluguel e o limite de estrelas na colheita', () => {
  const g = start()
  assert.equal(maxStars, 3)
  let count = 0
  board.forEach((tile, i) => {
    if (!tile.price) return
    count++
    for (const level of [0, 1, 2]) {
      g.lots[i] = { owner: 'a', level }
      assert.equal(rent({ players: g.players, lots: g.lots }, i), Math.round(0.25 * tile.price * (1 + level)))
    }
    delete g.lots[i]
  })
  assert.equal(count, 24)
  g.lots[2] = { owner: 'a', level: 2 }
  g.players[0].pos = 33
  const cash = g.players[0].cash
  act(g, 'a', { type: 'roll', dice: 1 }, 1, () => 0)
  assert.equal(stars(g.lots[2]), 3)
  assert.ok(g.players[0].cash >= cash + 180)
})
test('Calçada mantém uma única fonte em loop ao ajustar o volume e silenciar a partida', async (t) => {
  const urls: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    urls.push(url)
    return new Response(new Uint8Array([1]))
  })
  const levels: number[] = []
  const source = { loop: false, connect() {}, disconnect() {}, start: t.mock.fn(), stop: t.mock.fn() }
  const ctx = {
    currentTime: 0,
    sampleRate: 32_000,
    createGain: () => ({
      gain: { value: 0, setTargetAtTime: (value: number) => levels.push(value) },
      connect() {},
    }),
    decodeAudioData: async () => ({}),
    createBufferSource: () => source,
  } as unknown as AudioContext
  const background = music(ctx, {} as AudioNode)
  background.sync(true, true, 36)
  background.sync(true, false, 0)
  assert.equal(urls.length, 0)
  background.sync(true, false, 36)
  background.sync(true, false, 40)
  await new Promise<void>((resolve) => setImmediate(resolve))
  assert.equal(track.url, '/audio/calcada.mp3')
  assert.deepEqual(urls, [track.url])
  assert.equal(source.loop, true)
  assert.equal(source.start.mock.callCount(), 1)
  assert.deepEqual(source.start.mock.calls[0].arguments, [])
  const normal = levels[0]
  assert.ok(normal > 0 && normal < 0.4)
  background.sync(true, false, 20)
  background.sync(true, true, 20)
  background.sync(true, false, 40)
  background.sync(true, false, 0)
  background.sync(true, false, 40)
  assert.deepEqual(levels, [normal, normal / 2, 0, normal, 0, normal])
  background.sync(true, false, 100)
  background.sync(true, true, 100)
  background.sync(true, false, 100)
  assert.deepEqual(levels.slice(-3), [1.8, 0, 1.8])
  assert.equal(source.start.mock.callCount(), 1)
  assert.equal(source.stop.mock.callCount(), 0)
  assert.deepEqual(urls, [track.url])
  background.dispose()
  assert.equal(source.stop.mock.callCount(), 1)
})
