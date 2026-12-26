import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { act, create, join, money, view, type Game } from '../shared/game'
import { cityEvent, quote } from '../shared/manaus/economy'
import { places } from '../shared/manaus/map'
import { catalog, projectOffer } from '../shared/manaus/projects'
import { residentAt } from '../shared/manaus/residents'
import { conversation, Residents } from '../src/manaus/residents'

function start() {
  const game = create('RIO', { id: 'a', name: 'Ana' }, { world: 'manaus', name: 'Legado', rounds: 0, hours: 1 })
  join(game, { id: 'b', name: 'Bia' })
  act(game, 'a', { type: 'start' }, 0)
  return game
}

function visit(game: Game) {
  const room = view(game, 'a', 1)
  const me = room.players[0]
  return { room, me, here: places[me.pos] }
}

test('Cada parada tem um morador próprio, histórias distintas e pistas sobre projetos e negócios válidos', () => {
  const names = new Set<string>()
  const stories = new Set<string>()
  const plans = new Set<string>()
  for (const place of places) {
    const person = residentAt(place.id)
    assert.ok(person.name && person.role && person.greeting)
    assert.ok(Number.isInteger(person.avatar) && person.avatar >= 0 && person.avatar <= 5)
    assert.ok(person.topics.length >= 2)
    names.add(person.name)
    plans.add(person.project)
    assert.ok(catalog.some((plan) => plan.id === person.project))
    assert.ok(places[person.business].price && !places[person.business].protected)
    for (const topic of person.topics) {
      assert.ok(topic.question.endsWith('?') && topic.answer)
      assert.ok(!stories.has(topic.answer))
      stories.add(topic.answer)
    }
  }
  assert.equal(names.size, places.length)
  assert.equal(plans.size, catalog.length)
  assert.throws(() => residentAt(-1), RangeError)
  assert.throws(() => residentAt(places.length), RangeError)
})

test('A conversa começa fechada e todas as perguntas são gratuitas mesmo sem dinheiro ou ações', () => {
  const game = start()
  const city = game.manaus!
  city.actions = 0
  city.remaining = 0
  game.players[0].cash = 0
  for (const { id } of places) {
    game.players[0].pos = id
    const board = visit(game)
    const before = structuredClone(board.room)
    const person = residentAt(id)
    const html = renderToStaticMarkup(createElement(Residents, { board }))
    assert.ok(html.includes('Conversar com ' + person.name))
    assert.doesNotMatch(html, /<details[^>]*\bopen\b/)
    assert.ok(!html.includes(person.greeting))
    const questions = conversation(board)
    assert.equal(new Set(questions.map((topic) => topic.question)).size, questions.length)
    assert.ok(questions.length >= person.topics.length + 2)
    assert.deepEqual(board.room, before)
  }
})

test('O morador aponta quem recebe a próxima etapa e desconta o apoio já pago pelo vizinho', () => {
  const game = start()
  act(game, 'a', { type: 'project', project: 'casarao' }, 1)
  const theater = places.find((p) => p.key === 'teatro')!
  const follow = () => conversation(visit(game)).find((topic) => topic.question.includes('Café cultural'))!.answer
  assert.ok(follow().includes(residentAt(theater.id).name))
  assert.ok(follow().includes('próximo ciclo'))
  act(game, 'a', { type: 'end' }, 1)
  game.players[1].pos = theater.id
  act(game, 'b', { type: 'project', project: 'casarao', owner: 'a' }, 1)
  act(game, 'b', { type: 'end' }, 1)
  game.players[0].pos = theater.id
  const offer = projectOffer(game, 'a', 'casarao')
  assert.ok(follow().includes('aqui comigo'))
  assert.ok(follow().includes(money(offer.cost)))
  assert.ok(follow().includes(offer.actions + ' PA'))
  assert.ok(!follow().includes('próximo ciclo'))
})

test('Na feira, a tarefa em andamento e a previsão local acompanham a partida', () => {
  const game = start()
  const festival = catalog.find((p) => p.id === 'festival')!
  game.players[0].pos = festival.stages[0].tile
  act(game, 'a', { type: 'project', project: festival.id }, 1)
  game.players[0].pos = festival.stages[1].tile
  const board = visit(game)
  const topics = conversation(board)
  assert.ok(topics.some(({ question, answer }) =>
    question.includes(festival.name) && answer.includes(festival.stages[1].title)))
  const business = residentAt(board.here.id).business
  const outlook = quote(game, business)
  assert.notEqual(outlook.demand, outlook.nextDemand)
  assert.ok(topics.some(({ answer }) => answer.includes(cityEvent(game.round + 1).name)
    && answer.includes(String(outlook.nextDemand)) && answer.includes(String(outlook.population))))
})
