import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, create, join, RuleError, type Game } from '../shared/game'
import { activities, arrival, offers } from '../shared/manaus/experiences'
import { places } from '../shared/manaus/map'
import type { Experience } from '../shared/manaus/model'

function visit(pos: number) {
  const g = create('RIO', { id: 'a', name: 'Lia' }, { name: 'Passeio', hours: 1, rounds: 0, world: 'manaus' })
  join(g, { id: 'b', name: 'Caio' })
  act(g, 'a', { type: 'start' }, 0)
  const p = g.players[g.turn]
  p.pos = pos
  const city = g.manaus!
  const choose = (activity: Experience, choice: number) =>
    act(g, p.id, { type: 'experience', activity, choice }, 1)
  return { g, p, city, journal: city.journals[p.id], choose }
}

test('Cada lugar oferece duas escolhas distintas e cobra exatamente o que a prévia informou', () => {
  const seen = new Set<Experience>()
  for (const place of places) {
    for (const activity of place.experiences) {
      seen.add(activity)
      for (const choice of [0, 1]) {
        const { g, p, city, journal, choose } = visit(place.id)
        const before = structuredClone(g)
        const options = offers(g, p, activity)
        assert.deepEqual(g, before)
        assert.equal(options.length, 2)
        assert.notEqual(options[0].title, options[1].title)
        const { cost, reward, reputation, disabled, contract } = options[choice]
        assert.equal(disabled, undefined)
        const cash = p.cash
        choose(activity, choice)
        assert.equal(p.cash, cash - cost + reward)
        assert.deepEqual(journal.discoveries, [activity])
        assert.equal(journal.reputation, reputation)
        assert.deepEqual(journal.contract, contract)
        if (contract) {
          assert.ok(places[contract.target])
          assert.notEqual(contract.target, p.pos)
        }
        assert.equal(city.visited, activity)
        assert.equal(city.worked, false)
        assert.equal(city.actions, 3)
        assert.equal(city.remaining, 8)
        assert.equal(g.stage, 'explore')
      }
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(activities).sort())
})

test('Lugar, saldo, escolha e limite por turno são validados antes de alterar a partida', () => {
  const { g, p, choose } = visit(13)
  p.cash = 0
  const before = structuredClone(g)
  assert.deepEqual(offers(g, p, 'feira'), [])
  assert.throws(() => choose('feira', 0), RuleError)
  assert.throws(() => choose('constructor' as Experience, 0), RuleError)
  for (const i of [-1, 0.5, 2, '0' as unknown as number]) assert.throws(() => choose('botos', i), RuleError)
  assert.ok(offers(g, p, 'botos')[1].disabled)
  assert.throws(() => choose('botos', 1), RuleError)
  assert.deepEqual(g, before)
  choose('botos', 0)
  const after = structuredClone(g)
  assert.throws(() => choose('botos', 0), RuleError)
  assert.deepEqual(g, after)
})

test('O diário reconhece a mesma experiência em outra parada e reduz o prêmio da repetição', () => {
  const { g, p, journal, city, choose } = visit(1)
  const first = offers(g, p, 'feira')[0]
  choose('feira', 0)
  g.round++
  delete city.visited
  p.pos = 4
  const repeat = offers(g, p, 'feira')[0]
  assert.ok(repeat.reward < first.reward)
  assert.ok(repeat.reputation < first.reputation)
  choose('feira', 0)
  assert.deepEqual(journal.discoveries, ['feira'])
  assert.equal(journal.reputation, first.reputation + repeat.reputation)
})

test('Contrato salvo resiste a outra visita e paga só ao titular uma vez, inclusive no prazo final', () => {
  const { g, choose } = visit(12)
  choose('igapó', 1)
  const saved: Game = JSON.parse(JSON.stringify(g))
  const city = saved.manaus!
  const p = saved.players[saved.turn]
  const other = saved.players.find((player) => player.id !== p.id)!
  const journal = city.journals[p.id]
  const contract = journal.contract!
  assert.equal(contract.due, g.round + 2)
  assert.equal(places[contract.target].key, 'porto')
  saved.round++
  delete city.visited
  p.pos = 11
  const action = { type: 'experience', activity: 'encontro', choice: 1 } as const
  assert.ok(offers(saved, p, 'encontro')[1].disabled)
  assert.throws(() => act(saved, p.id, action, 2), RuleError)
  act(saved, p.id, { ...action, choice: 0 }, 2)
  const balance = p.cash
  other.pos = contract.target
  const otherBalance = other.cash
  arrival(saved, other)
  arrival(saved, p)
  assert.equal(other.cash, otherBalance)
  assert.equal(p.cash, balance)
  assert.deepEqual(journal.contract, contract)
  saved.round = contract.due
  p.pos = contract.target
  arrival(saved, p)
  arrival(saved, p)
  assert.equal(p.cash, balance + contract.reward)
  assert.equal(journal.contract, undefined)
})

test('Contrato vencido não paga nem bloqueia outra encomenda, mesmo em uma partida longa', () => {
  const { g, p, journal, city, choose } = visit(1)
  choose('feira', 1)
  const balance = p.cash
  g.round = 257
  delete city.visited
  p.pos = journal.contract!.target
  arrival(g, p)
  assert.equal(p.cash, balance)
  choose('arena', 1)
  assert.equal(journal.contract!.due, 259)
  assert.equal(journal.contract!.target, 1)
  p.pos = 1
  arrival(g, p)
  assert.equal(journal.contract, undefined)
})

test('É possível aceitar uma entrega sem deslocamento restante e a repetição vale 60% da primeira', () => {
  const { g, p, journal, city, choose } = visit(12)
  const move = (path: number[]) => act(g, p.id, { type: 'move', path }, 2)
  choose('igapó', 1)
  const full = journal.contract!.reward
  move([12, 3])
  assert.equal(journal.contract, undefined)
  move([3, 12])
  g.round++
  delete city.visited
  city.remaining = 0
  choose('igapó', 1)
  const balance = p.cash
  g.round++
  city.remaining = 2
  move([12, 3])
  assert.equal(city.remaining, 0)
  assert.equal(p.cash, balance + Math.round(full * 0.6))
  assert.equal(journal.contract, undefined)
})

test('Sem PA, uma experiência não altera o diário, o saldo ou a descoberta do jogador', () => {
  const { g, city, choose } = visit(1)
  city.actions = 0
  const before = structuredClone(g)
  assert.throws(() => choose('feira', 0), RuleError)
  assert.deepEqual(g, before)
})
