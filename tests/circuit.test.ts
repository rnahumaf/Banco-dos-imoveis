import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, create, expire, HOUR, join, ranking, RuleError, view, type Action, type Game } from '../shared/game'
import {
  automaticSteps, circuitProgress, circuitSteps, circuitTie, circuitTiles, circuitWinners,
  lapBonus, previewCircuit, startingCoins,
} from '../shared/circuit'

const noDraw = () => assert.fail('Sorteio inesperado.')
const move = (steps: number): Action => ({ type: 'advance', steps })
function lobby() {
  const game = create('SIM', { id: 'a', name: 'Ana' }, { name: 'Circuito', hours: 1, rounds: 0, world: 'circuit' })
  game.circuit = {} // Sala anterior ao ciclo de dia e noite.
  return game
}
function started(others = 'b') {
  const g = lobby()
  for (const id of others) join(g, { id, name: id.toUpperCase() })
  act(g, 'a', { type: 'start' }, 0, noDraw)
  return g
}
function reject(g: Game, action: Action, id = 'a', now = 1) {
  const before = structuredClone(g)
  assert.throws(() => act(g, id, action, now, noDraw), RuleError)
  assert.deepEqual(g, before)
}

test('Só a administração inicia a partida com pelo menos duas pessoas', () => {
  const g = lobby()
  reject(g, { type: 'start' })
  join(g, { id: 'b', name: 'Bia' })
  act(g, 'b', { type: 'avatar', avatar: 3 }, 0)
  reject(g, { type: 'start' }, 'b')
  reject(g, move(1))
  act(g, 'a', { type: 'start' }, 0, noDraw)
  assert.equal(g.players[1].avatar, 3)
  assert.equal(g.stage, 'advance')
  assert.equal(g.rounds, 0)
  assert.equal(g.market, undefined)
  assert.equal(g.manaus, undefined)
  assert.ok(g.players.every((p) => p.cash === startingCoins && p.laps === 0 && p.pos === 0))
  assert.throws(() => join(g, { id: 'c', name: 'Caio' }), RuleError)
})

test('A jogada aceita apenas o número inteiro de casas, na vez e no prazo', () => {
  const g = started()
  for (const steps of [0, -1, 6, 1.5, NaN, Infinity, '3', null]) reject(g, move(steps as number))
  reject(g, { type: 'advance', steps: 3, result: 8 } as Action)
  reject(g, move(3), 'b')
  reject(g, move(3), 'a', HOUR)
  for (const type of ['roll', 'pass', 'rules', 'respond', 'propose', 'move', 'buy', 'avatar', 'start'])
    reject(g, { type } as Action)
})

test('A prévia mostra as chances sem mudar a partida. Só o destino sorteia ao confirmar', () => {
  assert.equal(circuitTiles.length, 24)
  assert.deepEqual(circuitSteps, [1, 2, 3, 4, 5])
  for (const [to, tile] of circuitTiles.entries()) {
    for (const [index, result] of tile.outcomes.entries()) {
      const g = started()
      const p = g.players[0]
      p.pos = (to + 19) % 24
      const before = structuredClone(g)
      const preview = previewCircuit(p, 5)
      assert.equal(preview.to, to)
      assert.deepEqual(preview.tile, tile)
      assert.deepEqual(g, before)
      let draws = 0
      act(g, p.id, move(5), 1, (n) => {
        draws++
        assert.equal(n, tile.outcomes.length)
        return index
      })
      assert.equal(draws, tile.kind === 'luck' ? 1 : 0)
      const bonus = to < 5 ? lapBonus : 0
      assert.equal(p.cash, startingCoins + result.coins + bonus)
      assert.equal(circuitProgress(p), before.players[0].pos + 5)
      assert.equal(g.turn, 1)
      assert.equal(g.deadline, HOUR + 1)
      const room = view(JSON.parse(JSON.stringify(g)), 'b', 3)
      assert.deepEqual(room.circuit?.last, {
        n: 1, id: 'a', name: 'Ana', from: before.players[0].pos, to, steps: 5,
        laps: to < 5 ? 1 : 0, bonus, result, automatic: false,
      })
    }
  }
})

test('A terceira volta encerra de imediato, após o bônus e o evento do destino', () => {
  const g = started('bc')
  const [a, b, c] = g.players
  Object.assign(a, { pos: 23, laps: 2 })
  Object.assign(b, { pos: 1, laps: 1, cash: 70 })
  Object.assign(c, { pos: 1, laps: 1, cash: 70 })
  assert.ok(previewCircuit(a, 3).finishes)
  act(g, 'a', move(3), 1, noDraw)
  assert.equal(circuitProgress(a), 74)
  assert.equal(a.cash, startingCoins + lapBonus - 2)
  assert.equal(g.status, 'finished')
  assert.equal(g.deadline, null)
  assert.ok(circuitTie(b, c))
  assert.deepEqual(circuitWinners(g), [b, c])
  assert.deepEqual(ranking(g), [b, c, a])
  reject(g, move(1), 'b')
  assert.equal(expire(g, 100 * HOUR, noDraw), 0)
})

test('Em saldos iguais, o progresso acumulado desempata mesmo com posição menor', () => {
  const g = started()
  const [a, b] = g.players
  Object.assign(a, { pos: 23, laps: 2 })
  Object.assign(b, { pos: 22, laps: 2, cash: startingCoins + lapBonus + 4 })
  act(g, 'a', move(1), 1, noDraw)
  assert.equal(a.cash, b.cash)
  assert.deepEqual(circuitWinners(g), [a])
})

test('Prazos sucessivos usam o horário de cada vencimento e param no fim', () => {
  const g = started()
  assert.equal(expire(g, HOUR - 1, noDraw), 0)
  assert.equal(expire(g, 2 * HOUR + 10, noDraw), 2)
  assert.equal(g.deadline, 3 * HOUR)
  assert.equal(g.round, 2)
  assert.ok(g.players.every((p) => p.pos === automaticSteps))
  assert.equal(g.circuit?.last?.n, 2)
  assert.equal(g.circuit?.last?.automatic, true)
  assert.equal(expire(g, 100 * HOUR, noDraw), 33)
  assert.equal(g.status, 'finished')
  assert.equal(g.circuit?.last?.n, 35)
  assert.equal(g.deadline, null)
})

test('A remoção só vale na espera e nunca antecipa a vitória de quem criou a sala', () => {
  const g = lobby()
  for (const id of ['b', 'c']) join(g, { id, name: id })
  reject(g, { type: 'kick', target: 'c' }, 'b')
  act(g, 'a', { type: 'kick', target: 'c' }, 0)
  assert.deepEqual(g.players.map((p) => p.id), ['a', 'b'])
  assert.throws(() => join(g, { id: 'c', name: 'Caio' }), RuleError)
  act(g, 'a', { type: 'start' }, 0)
  reject(g, { type: 'kick', target: 'b' })
  act(g, 'a', move(1), 1, noDraw)
  reject(g, { type: 'kick', target: 'b' })
  assert.equal(g.players[g.turn].id, 'b')
  assert.equal(g.deadline, HOUR + 1)
  assert.equal(g.status, 'playing')
})

test('O custo nunca passa do saldo e a prévia não altera o preço para os demais', () => {
  for (const cash of [0, 1]) {
    for (const steps of [2, 3]) {
      const g = started()
      const [a, b] = g.players
      a.cash = cash
      const preview = previewCircuit(a, steps)
      assert.equal(preview.tile.outcomes.at(-1)!.coins, cash ? -cash : 0)
      act(g, a.id, move(steps), 1, () => 1)
      assert.equal(a.cash, 0)
      assert.deepEqual(g.circuit!.last!.result, preview.tile.outcomes.at(-1))
      assert.equal(previewCircuit(b, steps).tile.outcomes.at(-1)!.coins, -2)
    }
  }
})
