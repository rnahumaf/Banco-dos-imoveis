import assert from 'node:assert/strict'
import { test } from 'node:test'
import { act, create, join, RuleError, view, type Game } from '../shared/game'
import { botManaus, cityEvent, quote, travelOptions } from '../shared/manaus/economy'
import { places } from '../shared/manaus/map'
import {
  catalog, closeProjects, dimensions, legacyRank, legacyWinners, projectEffects, projectOffer,
  type Project,
} from '../shared/manaus/projects'

function start(size = 2) {
  const g = create('RIO', { id: '0', name: 'Lia' }, { name: 'Legado', hours: 1, rounds: 0, world: 'manaus' })
  for (let i = 1; i < size; i++) join(g, { id: String(i), name: 'Pessoa ' + i })
  act(g, '0', { type: 'start' }, 0)
  return g
}
function step(g: Game, project: string, owner?: string) {
  act(g, g.players[g.turn].id, { type: 'project', project, owner }, 1)
}
function end(g: Game) {
  act(g, g.players[g.turn].id, { type: 'end' }, 1)
}
function go(g: Game, tile: number) {
  const p = g.players[g.turn]
  const route = travelOptions(p.pos, g.manaus!.remaining, cityEvent(g.round).flood)
    .find((r) => r.path.at(-1) === tile)
  assert.ok(route)
  act(g, p.id, { type: 'move', path: route.path, express: route.express }, 1)
}
const finished = (id: string, owner = '0'): Project =>
  ({ id, owner, stage: 3, started: 1, last: 3, recognized: 3, contributions: [] })
const none = { demand: 0, environment: 0, community: 0, income: 0 }

test('Cada dimensão permite serviços em bairros diferentes com três etapas presenciais e reconhecimento posterior', () => {
  assert.equal(new Set(catalog.map((b) => b.id)).size, catalog.length)
  for (const dimension of dimensions) {
    const projects = catalog.filter((b) => b.dimension === dimension)
    assert.ok(new Set(projects.map((b) => places[b.tile].district)).size >= 2)
  }
  for (const b of catalog) {
    const g = start()
    const p = g.players[0], city = g.manaus!
    assert.deepEqual(b.stages.map((s) => s.kind), ['participação', 'trabalho', 'entrega'])
    for (const [i, stage] of b.stages.entries()) {
      if (i) {
        assert.notEqual(p.pos, stage.tile)
        assert.throws(() => step(g, b.id), RuleError)
      }
      p.pos = stage.tile
      const proposal = projectOffer(view(g, p.id, i), p.id, b.id)
      const cash = p.cash
      assert.equal(proposal.disabled, undefined)
      step(g, b.id)
      assert.equal(p.cash, cash - stage.cost)
      assert.equal(city.actions, 4 - stage.actions)
      assert.equal(city.worked, i === 1)
      assert.equal(city.projects[0].stage, i + 1)
      assert.equal(city.projects[0].last, i + 1)
      if (i === 1)
        assert.throws(() => act(g, p.id, { type: 'invest', operation: 'work', tile: p.pos }, 1), RuleError)
      assert.equal(legacyRank(g, p.id), 0)
      assert.deepEqual(projectEffects(g, b.tile), none)
      end(g)
      assert.equal(legacyRank(g, p.id), 0)
      end(g)
    }
    assert.equal(city.projects[0].recognized, 3)
    assert.equal(legacyRank(g, p.id), 1)
    assert.deepEqual(projectEffects(g, b.tile), b.effects)
    assert.equal(quote(g, b.tile).projectIncome, b.effects.income)
    assert.throws(() => step(g, b.id), RuleError)
  }
})

test('Dinheiro e campos enviados pelo cliente não permitem saltar trabalho ou entrega', () => {
  const g = start()
  const p = g.players[0]
  p.cash = 1_000_000
  const forged = { type: 'project', project: 'casarao', stage: 3, cost: 0, recognized: 1 } as const
  act(g, p.id, forged, 1)
  assert.equal(g.manaus!.projects[0].stage, 1)
  assert.equal(p.cash, 999955)
  go(g, 2)
  const saved: Game = JSON.parse(JSON.stringify(g))
  const unchanged = structuredClone(saved)
  for (const id of ['constructor', '__proto__', 'casarao']) assert.throws(() => step(saved, id), RuleError)
  assert.throws(() => step(saved, 'casarao', '1'), RuleError)
  assert.throws(() => act(saved, '1', forged, 1), RuleError)
  assert.deepEqual(saved, unchanged)
  end(saved)
  end(saved)
  const initial = structuredClone(saved)
  for (const reason of ['saldo', 'trabalho', 'ações']) {
    const blocked = structuredClone(initial)
    if (reason === 'saldo') blocked.players[0].cash = 114
    if (reason === 'trabalho') blocked.manaus!.worked = true
    if (reason === 'ações') blocked.manaus!.actions = 1
    const snapshot = structuredClone(blocked)
    assert.throws(() => step(blocked, 'casarao'), RuleError)
    assert.deepEqual(blocked, snapshot)
  }
})

test('O apoio paga parte da etapa, preserva o trabalho do titular e dá cinco retornos em ciclos ativos', () => {
  const g = start()
  const [owner, partner] = g.players
  const city = g.manaus!
  step(g, 'casarao')
  end(g)
  assert.throws(() => step(g, 'casarao', owner.id), RuleError)
  go(g, 2)
  const balance = partner.cash
  step(g, 'casarao', owner.id)
  assert.equal(partner.cash, balance - 35)
  assert.equal(city.actions, 3)
  assert.equal(city.journals[partner.id].reputation, 1)
  assert.equal(city.projects[0].stage, 1)
  assert.throws(() => step(g, 'casarao', owner.id), RuleError)
  end(g)
  go(g, 2)
  const cash = owner.cash
  assert.equal(projectOffer(g, owner.id, 'casarao').cost, 80)
  step(g, 'casarao')
  assert.equal(owner.cash, cash - 80)
  end(g)
  end(g)
  go(g, 24)
  step(g, 'casarao')
  end(g)
  assert.equal(partner.cash, balance - 35)
  end(g)
  assert.equal(partner.cash, balance - 35 + 12)
  assert.equal(legacyRank(g, partner.id), 0)
  const restored: Game = JSON.parse(JSON.stringify(g))
  restored.round = 3
  closeProjects(restored)
  assert.equal(restored.players[1].cash, partner.cash)
  for (let i = 0; i < 7; i++) {
    restored.round += 10
    closeProjects(restored)
  }
  assert.equal(restored.players[1].cash, balance - 35 + 5 * 12)
  assert.equal(restored.manaus!.projects[0].payments, 5)
})

test('A saída do titular devolve o apoio pendente e conserva serviços já reconhecidos na cidade', () => {
  const g = start(3)
  const [, owner, partner] = g.players
  end(g)
  step(g, 'casarao')
  end(g)
  go(g, 2)
  const balance = partner.cash
  step(g, 'casarao', owner.id)
  g.manaus!.projects.push(finished('horta', owner.id))
  act(g, '0', { type: 'kick', target: owner.id }, 1)
  assert.equal(partner.cash, balance)
  assert.deepEqual(g.manaus!.projects.map((p) => p.id), ['horta'])
  assert.equal(projectEffects(g, 15).community, 5)
  assert.equal(projectEffects(g, 1).community, 5)
  assert.deepEqual(projectEffects(g, 1, true), none)
  assert.deepEqual(projectEffects(g, 29), none)
})

test('Várias cotas reduzem só a etapa escolhida, sem criar troco para o titular', () => {
  const g = start(5)
  step(g, 'casarao')
  end(g)
  for (let i = 1; i <= 4; i++) {
    go(g, 2)
    if (i < 4) step(g, 'casarao', '0')
    else {
      const snapshot = structuredClone(g)
      assert.throws(() => step(g, 'casarao', '0'), RuleError)
      assert.deepEqual(g, snapshot)
    }
    end(g)
  }
  go(g, 2)
  assert.equal(projectOffer(g, '0', 'casarao').cost, 10)
  const before = g.players[0].cash
  step(g, 'casarao')
  assert.equal(g.players[0].cash, before - 10)
  assert.equal(projectOffer(g, '0', 'casarao').cost, 55)
})

test('Dois projetos da mesma dimensão valem uma, e os vencedores do ciclo dividem o título sem desempate por caixa', () => {
  const g = start(3)
  g.round = 4
  const city = g.manaus!
  for (const p of g.players) {
    for (const id of ['casarao', 'festival', 'igarape', 'horta']) city.projects.push(finished(id, p.id))
    assert.equal(legacyRank(g, p.id), 3)
    if (p.id === '2') continue
    city.projects.push({ id: 'frete', owner: p.id, stage: 2, started: 2, last: 3, contributions: [] })
    p.pos = 29
    p.cash = p.id === '0' ? 55 : 2300
  }
  g.players[2].cash = 200_000
  assert.deepEqual(legacyWinners(g), [])
  for (let i = 0; i < 2; i++) {
    step(g, 'frete')
    end(g)
    assert.deepEqual(legacyWinners(g), [])
    assert.equal(g.status, 'playing')
  }
  end(g)
  assert.equal(g.status, 'finished')
  assert.deepEqual(city.winners, ['0', '1'])
  assert.deepEqual(legacyWinners(view(g, '2', 1)), ['0', '1'])
  assert.equal(legacyRank(g, '2'), 3)
  assert.equal(projectEffects(g, 7).demand, 30)
})

test('A estratégia automática percorre rotas legais e conclui as quatro dimensões', () => {
  const g = start(4)
  for (let action = 0; action < 1000 && g.status === 'playing'; action++) {
    const p = g.players[g.turn]
    const next = botManaus(g)
    act(g, p.id, next, action + 1)
    assert.ok(p.cash >= 0)
  }
  assert.equal(g.status, 'finished')
  assert.ok(legacyWinners(g).length)
  for (const id of legacyWinners(g)) assert.equal(legacyRank(g, id), 4)
  assert.ok(g.round >= 6)
})
