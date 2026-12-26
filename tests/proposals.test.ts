import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, create, expire, HOUR, join, rentDue, RuleError, view, worth, type Game } from '../shared/game'
import { botResponse, canOffer, proposalError, proposalValue, type ProposalAction } from '../shared/proposals'

function start(code = 'SALA') {
  const g = create(code, { id: 'a', name: 'Ana' }, { name: 'Bairro', hours: 1, rounds: 8 })
  join(g, { id: 'b', name: 'Bia' })
  join(g, { id: 'c', name: 'Caio' })
  act(g, 'a', { type: 'start' }, 0)
  g.lots[1] = { owner: 'a', level: 0 }
  return g
}
const buy = (to = 'a', cash = 180, tile = 1): Extract<ProposalAction, { type: 'propose' }> =>
  ({ type: 'propose', to, give: { cash, tiles: [] }, want: { cash: 0, tiles: [tile] } })
const respond = (decision: 'accept' | 'decline' | 'cancel', proposal = 1): ProposalAction =>
  ({ type: 'respond', proposal, decision })

function rejected(g: Game, id: string, action: unknown) {
  const before = structuredClone(g)
  assert.throws(() => act(g, id, action as ProposalAction, 5), RuleError)
  assert.deepEqual(g, before)
}

test('Troca fora da vez preserva a exploração, a escritura, o patrimônio total e as atrações', () => {
  const g = start()
  g.lots[1] = { owner: 'b', level: 1, damage: 1, appreciation: -5 }
  g.lots[4] = { owner: 'c', level: 0 }
  g.players[0].pos = 7
  act(g, 'a', { type: 'roll', free: true }, 1, () => 0)
  const before = structuredClone(g)
  const give = { tiles: [1], cash: 0 }
  const want = { tiles: [4], cash: 18 }
  assert.equal(proposalValue(g, give), proposalValue(g, want))
  act(g, 'b', { type: 'propose', to: 'c', give, want }, 2)
  const turnFields = ['stage', 'turn', 'improved', 'deadline', 'last', 'walk', 'special', 'market'] as const
  for (const key of turnFields) assert.deepEqual(g[key], before[key])
  want.cash = 1000
  give.tiles.length = 0
  const saved: Game = JSON.parse(JSON.stringify(g))
  const restored = structuredClone(saved)
  const outsider = view(saved, 'a', 2)
  assert.deepEqual(outsider.proposals, [])
  assert.ok(!('proposalSends' in outsider || 'proposalSeq' in outsider))
  assert.deepEqual(outsider.log, before.log)
  assert.equal(outsider.logSeq, before.logSeq)
  assert.equal(view(saved, 'b', 2).proposalSent, true)
  assert.equal(view(saved, 'c', 2).proposals?.[0].want.cash, 18)
  act(saved, 'c', respond('accept'), 3)
  assert.deepEqual(saved.lots[1], { ...before.lots[1], owner: 'c' })
  assert.equal(saved.lots[4].owner, 'b')
  assert.deepEqual(saved.players.map((p) => p.cash), [1800, 1818, 1782])
  assert.deepEqual(saved.players.map((p) => worth(saved, p)), before.players.map((p) => worth(before, p)))
  for (const key of turnFields) assert.deepEqual(saved[key], restored[key])
  assert.deepEqual(saved.proposals, [])
  assert.match(saved.log[0], /fecharam negócio/)
  rejected(saved, 'c', respond('accept'))
})

test('Dados inválidos, presentes, hipotecas e valores além de 50% ficam fora da negociação', () => {
  const g = start()
  g.lots[2] = { owner: 'a', level: 0, mortgage: 121 }
  for (const cash of [0, -1, 1.5, '180', null, 119, 271, Infinity, NaN])
    rejected(g, 'b', { ...buy(), give: { cash, tiles: [] } })
  for (const tiles of [null, '1', [0], ['1'], [2], [1, 1], [1, 4, 5], [-1], [37]])
    rejected(g, 'b', { ...buy(), want: { cash: 0, tiles } })
  rejected(g, 'b', { ...buy(), want: null })
  rejected(g, 'b', { ...buy(), want: { tiles: [1], cash: 1 } })
  rejected(g, 'b', buy('b'))
  rejected(g, 'b', buy('c'))
  rejected(g, 'b', buy('x'))
  g.players[1].out = true
  rejected(g, 'b', buy())
  g.players[1].out = false
  assert.equal(proposalError(g, 'b', buy('a', 120)), undefined)
  assert.equal(proposalError(g, 'b', buy('a', 270)), undefined)
})

test('As partes controlam suas respostas e a cota não volta ao cancelar ou recusar', () => {
  for (const decision of ['decline', 'cancel'] as const) {
    const g = start()
    const log = [...g.log]
    act(g, 'b', buy(), 1)
    assert.match(canOffer(view(g, 'a', 2), 'a', 'b')!, /em aberto/)
    rejected(g, 'c', respond('accept'))
    rejected(g, 'a', respond('cancel'))
    rejected(g, 'b', respond('accept'))
    rejected(g, 'b', respond('decline'))
    rejected(g, 'a', { ...respond('accept'), decision: 'confirm' })
    act(g, decision === 'cancel' ? 'b' : 'a', respond(decision), 2)
    rejected(g, 'b', buy())
    assert.deepEqual(g.log, log)
    assert.match(canOffer(view(g, 'b', 3), 'b', 'c')!, /rodada/)
    g.round++
    act(g, 'b', buy(), 3)
    assert.equal(g.proposals?.[0].id, 2)
    rejected(g, 'a', respond('accept', 1))
  }
})

test('O prazo inclui uma vez completa de quem recebe, mesmo se o turno atual já começou', () => {
  const g = start()
  act(g, 'b', buy(), 1)
  act(g, 'a', { type: 'propose', to: 'c', give: buy().want, want: buy().give }, 2)
  assert.deepEqual(g.proposals?.map((p) => p.expiresRound), [2, 1])
  assert.equal(expire(g, 2 * HOUR, () => 0), 2)
  assert.equal(g.turn, 2)
  assert.equal(g.proposals?.length, 2)
  assert.equal(expire(g, 3 * HOUR, () => 0), 1)
  assert.equal(g.round, 2)
  assert.deepEqual(g.proposals?.map((p) => p.to), ['a'])
  assert.equal(expire(g, 4 * HOUR, () => 0), 1)
  assert.deepEqual(g.proposals, [])
})

test('O aceite reavalia caixa e cotação sem reservar bens nem repetir uma escritura', () => {
  const g = start()
  act(g, 'b', buy('a', 270), 1)
  act(g, 'c', buy(), 2)
  g.players[1].cash = 269
  rejected(g, 'a', respond('accept'))
  g.players[1].cash = 270
  g.lots[1].appreciation = -1
  rejected(g, 'a', respond('accept'))
  assert.equal(view(g, 'a', 3).proposals?.length, 2)
  act(g, 'a', respond('accept', 2), 3)
  assert.equal(g.lots[1].owner, 'c')
  assert.deepEqual(g.proposals, [])
  rejected(g, 'a', respond('accept'))
})

test('Alteração da escritura, eliminação, remoção e fim da partida encerram propostas', () => {
  for (const type of ['improve', 'mortgage'] as const) {
    const g = start()
    act(g, 'b', buy(), 1)
    act(g, 'a', { type, tile: 1 }, 2)
    assert.deepEqual(g.proposals, [])
  }
  const g = start()
  act(g, 'b', buy(), 1)
  g.lots[1].damage = 1
  rejected(g, 'a', respond('accept'))
  delete g.lots[1].damage
  g.players[1].out = true
  assert.deepEqual(view(g, 'a', 2).proposals, [])
  g.players[1].out = false
  act(g, 'a', { type: 'kick', target: 'b' }, 2)
  assert.deepEqual(g.proposals, [])
  act(g, 'c', buy(), 3)
  act(g, 'a', { type: 'kick', target: 'c' }, 4)
  assert.equal(g.status, 'finished')
  assert.deepEqual(g.proposals, [])
})

test('Aceitar não muda o aluguel do par, o caixa de quem já rolou nem o IPTU a vencer', () => {
  const g = start()
  g.lots[1].owner = 'b'
  g.lots[2] = { owner: 'b', level: 0 }
  g.players[0].pos = 1
  const due = rentDue(g, g.players[0])
  act(g, 'c', buy('b', 220, 2), 1)
  for (const stage of ['challenge', 'rent'] as const) {
    g.stage = stage
    rejected(g, 'b', respond('accept'))
  }
  act(g, 'a', { type: 'pay' }, 2)
  assert.equal(g.players[0].cash, 1800 - due)
  act(g, 'b', respond('accept'), 3)
  assert.equal(g.lots[2].owner, 'c')
  const taxed = start()
  taxed.round = 3
  act(taxed, 'b', buy(), 1)
  assert.match(proposalError(taxed, 'a', respond('accept'))!, /IPTU/)
  rejected(taxed, 'a', respond('accept'))
  expire(taxed, HOUR, () => 0)
  taxed.stage = 'buy'
  rejected(taxed, 'a', respond('accept'))
  taxed.stage = 'roll'
  act(taxed, 'a', respond('accept'), HOUR + 1)
  assert.equal(taxed.lots[1].owner, 'b')
})

test('No treino, a resposta do adversário depende do valor e da reserva e preserva o lance', () => {
  for (const [price, cash, decision] of [[180, 1800, 'accept'], [181, 1800, 'decline'], [180, 400, 'decline']] as const) {
    const g = start('treino')
    g.players[1].cash = cash
    act(g, 'a', { type: 'propose', to: 'b', give: buy().want, want: buy('a', price).give }, 1)
    assert.equal(botResponse(g, 'b'), undefined)
    g.turn = 1
    const action = botResponse(g, 'b')
    assert.deepEqual(action, respond(decision))
    act(g, 'b', action!, 2)
    assert.equal(g.lots[1].owner, decision === 'accept' ? 'b' : 'a')
    assert.equal(g.turn, 1)
    assert.equal(g.stage, 'roll')
    assert.equal(g.last, null)
  }
})
