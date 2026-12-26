import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, board, create, expire, join, rentDue, travelBudget, view, type Game } from '../shared/game'
import { residents, type Walk } from '../shared/neighborhood'
import { exits } from '../shared/routes'
import { changeDoor, chooseWork, quoteWork, venueAt, workAt, workOffers } from '../shared/venues'

const answers = {
  lights: [
    [1, 2, 3, 4],
    [1, 3, 5],
    [0, 3, 4],
  ],
  pour: [
    [0, 1, 1, 2, 2],
    [0, 0, 1, 2],
    [0, 0, 1, 1, 2],
  ],
  route: [
    [1, 2, 5, 4, 3, 6, 7, 8],
    [3, 0, 1, 4, 7, 8, 5, 2],
    [7, 6, 3, 4, 5, 2, 1, 0],
  ],
  match: [
    [2, 1, 0],
    [1, 0, 2],
    [0, 2, 1],
  ],
  pack: [
    [0, 3, 4],
    [0, 1, 2],
    [2, 3, 4],
  ],
}
function open(tile: number) {
  const g = create('SALA', { id: 'a', name: 'Ana' }, { name: 'Centro', rounds: 8, hours: 1 })
  join(g, { id: 'b', name: 'Bia' })
  act(g, 'a', { type: 'start' }, 0)
  const from = board.findIndex((_, i) => exits(i).includes(tile))
  g.players[0].pos = from
  act(g, 'a', { type: 'roll', free: true }, 1, () => 0)
  if (g.stage === 'route') act(g, 'a', { type: 'route', way: exits(from)[0] === tile ? 0 : 1 }, 2)
  act(g, 'a', { type: 'door', tile, enter: true }, 3)
  return g
}
function solve(w: Walk) {
  const game = workAt(w.inside!)!
  return answers[game.kind][w.inside!.variant]
}
function play(g: Game, option: number) {
  act(g, 'a', { type: 'choose', tile: g.players[0].pos, option }, 4)
}
const confirm = (g: Game, option: number) => act(g, 'a', { type: 'visit', mode: 'work', option }, 5)

test('Todas as variações dos 36 estabelecimentos podem ser resolvidas individualmente', () => {
  const kinds = new Set<string>()
  for (const [tile, place] of board.entries()) {
    assert.equal(venueAt(tile).host, residents[tile][0])
    const variants = new Set<number>()
    for (let turn = 0; turn < 3; turn++) {
      const w: Walk = { tiles: [tile], index: 0 }
      assert.ok(changeDoor(w, tile, true, turn))
      variants.add(w.inside!.variant)
      kinds.add(workAt(w.inside!)!.kind)
      for (const option of solve(w)) {
        assert.equal(quoteWork(w, 0), undefined, place.name)
        assert.ok(chooseWork(w, tile, option), place.name)
      }
      assert.deepEqual([quoteWork(w, 0), quoteWork(w, 1)], workOffers(tile))
      assert.notEqual(quoteWork(w, 0)!.benefit, quoteWork(w, 1)!.benefit)
      assert.equal(quoteWork(w, 2), undefined)
    }
    assert.equal(variants.size, 3)
  }
  assert.equal(kinds.size, 5)
})
test('Entrar e sair não cobram, nem permitem pular etapas, andar dentro da sala ou agir fora da vez', () => {
  const g = open(35)
  const snapshot = structuredClone(g)
  for (const option of [0.5, -1, 4, 9, NaN]) assert.throws(() => play(g, option))
  assert.throws(() => act(g, 'b', { type: 'choose', tile: 35, option: 1 }, 4))
  assert.throws(() => act(g, 'a', { type: 'door', tile: 33, enter: false }, 4))
  assert.throws(() => act(g, 'a', { type: 'door', tile: 35, enter: true }, 4))
  assert.throws(() => act(g, 'a', { type: 'choose', tile: 2, option: 1 }, 4))
  assert.throws(() => act(g, 'a', { type: 'step', index: 1 }, 4))
  assert.throws(() => confirm(g, 0))
  assert.deepEqual(g, snapshot)
  const [first] = solve(g.walk!)
  play(g, first)
  assert.throws(() => play(g, first))
  act(g, 'a', { type: 'choose', tile: 35, option: 'undo' }, 4)
  assert.deepEqual(g, snapshot)
  play(g, first)
  act(g, 'a', { type: 'door', tile: 35, enter: false }, 4)
  assert.equal(g.walk?.inside, undefined)
  assert.equal(g.players[0].cash, snapshot.players[0].cash)
  assert.equal(g.deadline, snapshot.deadline)
  act(g, 'a', { type: 'step', index: 1 }, 5)
  assert.equal(g.players[0].pos, 0)
})
test('A reconexão preserva cada escolha, a recompensa substitui a compra e o aluguel continua devido', () => {
  for (const tile of [2, 33, 19, 35])
    for (const option of [0, 1]) {
      let g = open(tile)
      if (option === 1) g.lots[tile] = { owner: 'b', level: 0 }
      const deadline = g.deadline
      const { cash } = travelBudget(g)
      for (const step of solve(g.walk!)) {
        play(g, step)
        const next: Game = JSON.parse(JSON.stringify(g))
        assert.deepEqual(view(next, 'a', 8).walk?.inside, g.walk!.inside)
        assert.equal(next.deadline, deadline)
        g = next
      }
      const reward = quoteWork(g.walk!, option)!
      assert.throws(() => confirm(g, 3))
      confirm(g, option)
      const player = g.players[0]
      const gain = reward.benefit === 'cash' ? reward.amount : 0
      assert.equal(player.cash, cash + gain - reward.cost)
      if (reward.benefit !== 'cash') assert.equal(player.perks![reward.benefit], reward.amount)
      assert.equal(g.walk, undefined)
      assert.equal(g.report?.tile, tile)
      assert.throws(() => confirm(g, option))
      if (option === 1) {
        assert.equal(g.stage, 'rent')
        const after = player.cash - rentDue(g, player)
        act(g, 'a', { type: 'pay' }, 6)
        assert.equal(player.cash, after)
      } else assert.equal(g.lots[tile], undefined)
      assert.equal(g.turn, 1)
    }
})
test('Saldo após o atalho limita o pedido. O prazo descarta a atividade sem confirmação', () => {
  const g = open(33)
  g.players[0].cash = 50
  for (const option of solve(g.walk!)) play(g, option)
  assert.equal(travelBudget(g).cash, 7)
  assert.throws(() => confirm(g, 1))
  assert.equal(g.players[0].cash, 50)
  assert.ok(g.walk?.inside)
  assert.equal(expire(g, g.deadline!), 1)
  assert.equal(g.players[0].cash, 7)
  assert.equal(g.players[0].perks?.boost, undefined)
  assert.equal(g.walk, undefined)
  assert.equal(g.turn, 1)
})

test('Toda escolha oferecida deixa o minijogo válido e permite retomar ou desfazer', () => {
  for (const tile of [2, 33, 19, 35, 1, 13])
    for (let turn = 0; turn < 3; turn++) {
      const seen = new Set<string>()
      function visit(w: Walk) {
        const game = workAt(w.inside!)!
        assert.ok(game)
        const picks = w.inside!.picks
        const key = (game.kind === 'lights' ? [...picks].sort() : picks).join(',')
        if (seen.has(key)) return
        seen.add(key)
        if (picks.length) {
          const undo = structuredClone(w)
          assert.ok(chooseWork(undo, tile, 'undo'))
          assert.ok(workAt(undo.inside!))
        }
        if (game.done) return
        for (const option of game.available) {
          const next = structuredClone(w)
          assert.ok(chooseWork(next, tile, option))
          visit(next)
        }
      }
      const w: Walk = { tiles: [tile], index: 0 }
      assert.ok(changeDoor(w, tile, true, turn))
      visit(w)
    }
})

test('Nove doses de espuma enchem a xícara de 135 ml. Ao voltar, ainda dá para corrigir o pedido', () => {
  const g = open(33)
  g.walk!.inside!.variant = 2
  for (let i = 0; i < 9; i++) play(g, 2)
  const saved: Game = JSON.parse(JSON.stringify(g))
  const puzzle = workAt(saved.walk!.inside!)
  assert.ok(puzzle?.kind === 'pour')
  assert.equal(puzzle.current, 135)
  assert.deepEqual(puzzle.available, [])
  assert.throws(() => play(saved, 2))
  assert.throws(() => confirm(saved, 0))
  for (let i = 0; i < 9; i++) act(saved, 'a', { type: 'choose', tile: 33, option: 'undo' }, 5)
  for (const step of solve(saved.walk!)) play(saved, step)
  confirm(saved, 0)
  assert.equal(saved.turn, 1)
})

test('Reabrir a porta preserva o pedido. O ganho da prefeitura não antecipa o pagamento da taxa', () => {
  const g = open(12)
  const player = g.players[0]
  player.cash = 99
  const before = structuredClone(g.walk)
  play(g, solve(g.walk!)[0])
  act(g, 'a', { type: 'door', tile: 12, enter: false }, 4)
  act(g, 'a', { type: 'door', tile: 12, enter: true }, 4)
  assert.deepEqual(g.walk, before)
  for (const step of solve(g.walk!)) play(g, step)
  assert.equal(travelBudget(g).shortfall, 1)
  assert.throws(() => confirm(g, 0))
  assert.equal(player.cash, 99)
  assert.ok(g.walk?.inside)
  player.cash = 100
  assert.equal(travelBudget(g).cash, 0)
  confirm(g, 0)
  assert.equal(player.cash, 35)
  assert.equal(g.last?.event?.amount, -100)
  assert.equal(g.turn, 1)
})

test('A cobertura contratada na praça já reduz o aluguel da parada e se esgota no acerto', () => {
  for (const tile of [7, 22]) {
    const g = open(tile)
    const p = g.players[0]
    g.lots[tile] = { owner: 'b', level: 0 }
    p.perks = { cover: 15 }
    const original = rentDue(g, p)
    const { cash } = travelBudget(g)
    for (const option of solve(g.walk!)) play(g, option)
    confirm(g, 1)
    assert.equal(g.stage, 'rent')
    assert.equal(rentDue(g, p), Math.max(0, original - 65))
    act(g, 'a', { type: 'pay' }, 6)
    assert.equal(p.cash, cash - 10 - Math.max(0, original - 65))
    assert.equal(p.perks.cover, undefined)
  }
})
