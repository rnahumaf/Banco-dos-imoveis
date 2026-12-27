import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, create, expire, HOUR, join, RuleError, type Game } from '../shared/game'
import { circuitProgress, circuitTiles, circuitWinners } from '../shared/circuit'
import {
  clockHour, events, previewTurn, statusOf, targets, type Advance, type EventKey,
} from '../shared/circuit-events'

function table(round = 1, pos = 0, count = 2) {
  const g = create('SIM', { id: 'a', name: 'Ana' }, { world: 'circuit', name: 'Cidade', rounds: 0, hours: 1 })
  g.circuit = { city: { players: {} } } // Reproduz uma sala da V14.
  for (const id of 'bcdef'.slice(0, count - 1)) join(g, { id, name: id.toUpperCase() })
  act(g, 'a', { type: 'start' }, 0)
  g.round = round
  g.players[0].pos = pos
  return g
}
function play(g: Game, steps: number, roll = 0, use: Partial<Advance> = {}) {
  let draws = 0
  act(g, g.players[g.turn].id, { type: 'advance', steps, ...use }, 1, (n) => {
    assert.equal(n, 6)
    assert.equal(++draws, 1)
    return roll
  })
  return g.circuit!.last!
}

test('O período é o mesmo para todos e gira por rodada, inclusive com prazos vencidos', () => {
  const g = table(1, 0, 3)
  for (const hour of [6, 12, 18, 0, 6]) {
    for (let i = 0; i < g.players.length; i++) {
      assert.equal(clockHour(g.round), hour)
      assert.equal(g.turn, i)
      assert.equal(expire(g, g.deadline!, () => 4), 1)
      assert.equal(g.circuit!.last!.automatic, true)
    }
  }
  assert.equal(g.circuit!.last!.n, 15)
  assert.equal(g.deadline, 16 * HOUR)
})

test('Cada sorteio executa a prévia do destino, sem disparar a casa de uma carona', () => {
  const seen = new Set<EventKey>()
  for (const round of [1, 2, 3, 4]) {
    for (let to = 0; to < circuitTiles.length; to++) {
      for (const draw of [0, 1, 2, 3, 4, 5]) {
        const g = table(round, (to + 19) % 24)
        const before = structuredClone(g)
        const { tile } = previewTurn(g, 5)
        assert.deepEqual(g, before)
        const expected = tile.outcomes[Math.floor(draw * tile.outcomes.length / 6)]
        const last = play(g, 5, draw)
        if (last.result.event) seen.add(last.result.event)
        assert.deepEqual(last.result, expected)
        assert.equal(last.to, to)
        assert.equal(circuitProgress(g.players[0]), circuitProgress(before.players[0]) + 5 + (expected.extra ?? 0))
        assert.equal(g.players[0].cash, 20 + expected.coins + last.bonus)
        assert.equal(g.turn, 1)
      }
    }
  }
  assert.deepEqual(Object.keys(events).filter((k) => !seen.has(k as EventKey)), [
    'repair', 'help', 'coffee', 'taxi', 'crossing', 'calm', 'beach', 'market', 'echo', 'swim', 'dark', 'swap', 'forecast',
  ])
})

test('Proteções e tarefas pessoais duram uma jogada, inclusive a previsão já conhecida', () => {
  for (const draw of [0, 2, 4, 5]) {
    const g = table(4, 0)
    const first = play(g, 3, draw)
    assert.equal(first.result.event, ['urutau', 'matinta', 'owl'][Math.floor(draw / 2)])
    play(g, 1)
    const steps = draw === 0 ? 5 : draw === 2 ? 2 : 4
    const turn = previewTurn(g, steps)
    const last = play(g, steps, 3)
    assert.equal(last.result.coins, draw === 0 ? 0 : draw === 2 ? 2 : draw === 4 ? 10 : -4)
    if (draw === 2) {
      assert.equal(last.result.event, 'coffee')
      assert.equal(g.players[0].pos, 8)
    }
    if (draw >= 4) {
      assert.equal(turn.tile.outcomes.length, 1)
      assert.equal(last.result.event, 'forecast')
    }
    assert.equal(statusOf(g, 'a').omen, undefined)
  }
  const g = table(1, 8)
  play(g, 1)
  play(g, 1)
  assert.equal(previewTurn(g, 1).source, 14)
  assert.equal(previewTurn(g, 5).source, 10)
  assert.equal(play(g, 1).to, 10)
  assert.equal(g.players[0].pos, 10)
})

test('Cada efeito coletivo altera só as casas indicadas e expira', () => {
  const cases: [number, number, number, number, EventKey, number][] = [
    [3, 2, 0, 2, 'crossing', 1], [1, 12, 5, 13, 'calm', 0], [1, 4, 0, 5, 'market', 0],
    [1, 4, 0, 4, 'repair', 0], [1, 11, 0, 12, 'help', 0], [1, 11, 4, 11, 'help', 0],
    [2, 3, 5, 20, 'beach', 0], [3, 18, 0, 17, 'echo', 0], [2, 18, 0, 19, 'swim', 2],
    [3, 22, 0, 7, 'dark', 0], [1, 16, 0, 1, 'swap', 0], [1, 9, 4, 10, 'taxi', 2],
  ]
  for (const [round, source, draw, to, event, extra] of cases) {
    const g = table(round, source - 1)
    g.players[1].pos = to - 1
    play(g, 1, draw)
    const before = g.players[0].cash
    const next = play(g, 1)
    assert.equal(next.result.event, event)
    assert.equal(next.result.extra ?? 0, extra)
    if (event === 'calm' || event === 'dark') assert.equal(next.result.coins, 0)
    if (event === 'help' || event === 'repair') assert.equal(g.players[0].cash, before + next.result.coins)
    if (round === 3) {
      play(g, 1)
      play(g, 1)
    }
    assert.equal(g.circuit?.city?.active, undefined)
  }
})

test('Aviso de cheia, carona coletiva e bônus do festival chegam a todos os envolvidos', () => {
  const g = table(1, 16)
  play(g, 1, 5)
  play(g, 1)
  g.players[1].pos = 16
  play(g, 1)
  assert.equal(play(g, 1).result.event, 'flood')
  assert.equal(g.players[1].pos, 21)
  assert.equal(g.circuit?.city?.active, undefined)
  for (const [round, to, companion, steps, coins] of [[4, 17, 17, 1, 0], [1, 12, 9, 2, 0], [1, 22, 0, 0, 3], [2, 15, 13, 2, 0]]) {
    const game = table(round, to - 1)
    game.players[1].pos = companion
    const last = play(game, 1, to === 15 ? 5 : 0)
    assert.deepEqual(last.effects, [{ id: 'b', from: companion, steps, coins }])
    assert.equal(game.players[1].pos, companion + steps)
    assert.equal(game.players[1].cash, 20 + coins)
  }
})

test('A ação é opcional, só vale após confirmar e não pode ser forjada ou acumulada no alvo', () => {
  const g = table(1, 3, 3)
  const invalid = (use: Partial<Advance>) => {
    const before = structuredClone(g)
    assert.throws(() => play(g, 1, 0, use), RuleError)
    assert.deepEqual(g, before)
  }
  invalid({ power: 'boat' })
  invalid({ target: 'b' })
  invalid({ power: 'jam', target: 'a' })
  invalid({ power: 'outro' as 'jam' })
  play(g, 5)
  assert.deepEqual(statusOf(g, 'a').hand, ['jam'])
  play(g, 5)
  play(g, 5)
  for (const target of [undefined, 'a', 'x']) invalid({ power: 'jam', target })
  play(g, 1, 5, { power: 'jam', target: 'c' })
  assert.deepEqual(statusOf(g, 'a').hand, [])
  assert.equal(statusOf(g, 'c').jam, 'Ana')
  assert.deepEqual(targets(g).map((q) => q.id), ['a'])
  invalid({ steps: 5, target: 'c' })
  play(g, 5, 0, { target: 'a' })
  const shield = play(g, 1, 0, { power: 'shield' })
  assert.equal(shield.result.coins, 3)
  assert.equal(statusOf(g, 'c').shield, true)
  assert.equal(play(g, 1).result.coins, 4)
  assert.equal(statusOf(g, 'a').jam, undefined)
  g.players[1].pos = 6
  invalid({ steps: 1, target: 'c' })
})

test('Duas ações diferentes no máximo, sem gasto automático, e a lancha pode encerrar a partida', () => {
  const g = table(1, 4)
  for (const steps of [1, 3, 5]) {
    play(g, steps)
    play(g, 1)
  }
  assert.deepEqual(statusOf(g, 'a').hand, ['shield', 'jam'])
  assert.equal(expire(g, g.deadline!, () => 0), 1)
  assert.deepEqual(statusOf(g, 'a').hand, ['shield', 'jam'])
  const end = table(1, 20)
  play(end, 3)
  play(end, 1)
  assert.deepEqual(statusOf(end, 'a').hand, ['boat'])
  Object.assign(end.players[0], { laps: 2, pos: 21 })
  const last = play(end, 2, 0, { power: 'boat' })
  assert.equal(last.to, 23)
  assert.equal(last.bonus, 8)
  assert.equal(end.players[0].pos, 1)
  assert.equal(end.status, 'finished')
  assert.equal(end.deadline, null)
  assert.equal(circuitWinners(end)[0].id, 'a')
})

test('Usar o trânsito da Arena preserva a ação guardada', () => {
  const g = table(1, 7)
  play(g, 1)
  play(g, 1)
  const last = play(g, 2, 0, { target: 'b', power: 'jam' })
  assert.deepEqual(statusOf(g, 'a').hand, ['jam'])
  assert.equal(last.power, undefined)
  assert.equal(statusOf(g, 'b').jam, 'Ana')
})
