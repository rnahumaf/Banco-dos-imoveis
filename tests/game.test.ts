import { journeys, paths, options, exits } from '../shared/routes'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { act, board, create, expire, HOUR, join, ranking, rent, view, worth } from '../shared/game'

const user = (id: string) => ({ id, name: 'Nome ' + id, email: id + '@example.invalid' })
function setup(n = 3) {
  const g = create('ABCD2345ABCD', user('0'), { name: 'Partida', hours: 168, rounds: 8 })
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
test('todas as rotas seguem conexões reais e têm um destino por escolha', () => {
  const stops = new Set<number>()
  for (let start = 0; start < board.length; start++) {
    for (let n = 2; n <= 12; n++) {
      const candidates = paths(start, n)
      assert.equal(new Set(candidates.map((c) => c.end)).size, candidates.length)
      for (const route of candidates) {
        assert.equal(route.path.length, n)
        let prev = start
        for (const i of route.path) {
          assert.ok(exits(prev).includes(i) && board[i])
          prev = i
        }
        stops.add(route.end)
      }
    }
  }
  assert.equal(stops.size, 36)
})
test('bifurcação sobrevive à reconexão e exige ação válida do jogador sem renovar o prazo', () => {
  const g = setup()
  act(g, '0', { type: 'start' }, 0)
  act(g, '0', { type: 'roll' }, 1, () => 0)
  const restored = JSON.parse(JSON.stringify(g)) as typeof g
  assert.equal(restored.stage, 'route')
  assert.deepEqual(
    options(restored.last!).map((o) => o.end),
    [2, 25],
  )
  assert.throws(() => act(restored, '1', { type: 'route', way: 0 }, 2))
  assert.throws(() => act(restored, '0', { type: 'roll' }, 2))
  assert.throws(() => act(restored, '0', { type: 'route', way: 8 as 0 }, 2))
  act(restored, '0', { type: 'route', way: 1 }, 3)
  assert.equal(restored.players[0].pos, 2)
  assert.equal(restored.last?.travel, 25)
  assert.deepEqual(restored.last?.path, [24, 25])
  assert.equal(restored.deadline, 168 * HOUR)
  assert.throws(() => act(restored, '0', { type: 'route', way: 0 }, 4))
  act(restored, '0', { type: 'buy' }, 4)
  assert.equal(restored.lots[2].owner, '0')
})
test('prazo vencido resolve caminho e compra respeitando preferência do jogador', () => {
  const g = setup()
  act(g, '0', { type: 'start' }, 0)
  act(g, '0', { type: 'rules', rules: { bid: 60, reserve: 300, buy: true, way: 1 } }, 0)
  act(g, '0', { type: 'roll' }, 36, () => 1)
  assert.equal(expire(g, 168 * HOUR), 1)
  assert.equal(g.players[0].pos, 6)
  assert.equal(g.players[0].cash, 1950)
  assert.equal(g.last?.n, 1)
  assert.equal(g.turn, 1)
  assert.equal(g.deadline, 336 * HOUR)
})
test('viagem leva ao destino e cobra aluguel sem pagar uma volta fictícia', () => {
  for (const [event, { to }] of Object.entries(journeys)) {
    const g = setup()
    act(g, '0', { type: 'start' }, 0)
    const from = Number(event)
    const origin = board.findIndex((_, i) => paths(i, 2).some((r) => r.end === from))
    assert.ok(origin >= 0)
    const way = paths(origin, 2).find((r) => r.end === from)!.way
    g.players[0].pos = origin
    g.lots[to] = { owner: '1', level: 1 }
    act(g, '0', { type: 'roll' }, 1, () => 0)
    if (g.stage === 'route') act(g, '0', { type: 'route', way }, 2)
    assert.equal(g.players[0].pos, to)
    assert.equal(g.last?.travel, from)
    assert.equal(g.players[0].cash, 1800 - rent(g, to))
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
  assert.equal(g.players[0].cash, 1720)
  act(g, '1', { type: 'roll' }, 3, () => 0)
  act(g, '1', { type: 'route', way: 1 }, 4)
  assert.equal(g.lots[19].level, 1)
  act(g, '2', { type: 'roll' }, 5, () => 0)
  assert.equal(g.players[2].cash, 2100)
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
test('uma compra não estende o prazo e um leilão respeita a reserva', () => {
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
  act(g, '0', { type: 'rules', rules: { bid: 0, reserve: 0, buy: false } }, 1)
  act(g, '2', { type: 'rules', rules: { bid: 150, reserve: 1650, buy: true } }, 1)
  assert.equal(expire(g, when), 1)
  assert.equal(g.turn, 1)
  assert.equal(g.lots[2].owner, '1')
  assert.equal(g.players[1].cash, 1640)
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
  act(g, '0', { type: 'roll' }, 2, () => 0)
  act(g, '0', { type: 'route', way: 0 }, 2)
  act(g, '1', { type: 'roll' }, 3, () => 0)
  act(g, '1', { type: 'route', way: 0 }, 3)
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
test('venda compulsória, insolvência e fim antecipado', () => {
  const g = setup(2)
  act(g, '0', { type: 'start' }, 0)
  g.lots[1] = { owner: '0', level: 0 }
  g.lots[2] = { owner: '1', level: 2 }
  g.players[0].cash = 5
  act(g, '0', { type: 'roll' }, 10, () => 0)
  act(g, '0', { type: 'route', way: 0 }, 10)
  assert.equal(g.lots[1], undefined)
  assert.equal(g.players[0].out, true)
  assert.equal(g.players[1].cash, 1895)
  assert.equal(g.status, 'finished')
  assert.equal(ranking(g)[0].id, '1')
})
