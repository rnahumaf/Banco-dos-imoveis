// npm run simulate:manaus
// Sem sorteios. Para cada roteiro de projetos, todos os perfis passam por todos os assentos.
// A análise considera as decisões modeladas aqui e não estima as escolhas de pessoas reais.
import assert from 'node:assert/strict'
import { act, create, holdings, join, type Action, type Game, type Player } from '../shared/game'
import { cityEvent, quote, travelOptions } from '../shared/manaus/economy'
import { offers } from '../shared/manaus/experiences'
import { places } from '../shared/manaus/map'
import type { CityAction, Route } from '../shared/manaus/model'
import { dimensions, legacyRank, planProject, projectOffer } from '../shared/manaus/projects'

const profiles = ['direto', 'comércio', 'turismo', 'cooperação', 'expresso', 'imóveis'] as const
type Plan = typeof profiles[number]
type Play = (action: Action) => void

function paths(g: Game, p: Player) {
  return travelOptions(p.pos, g.manaus!.remaining, cityEvent(g.round).flood)
}

function move(route: Route): CityAction {
  return { type: 'move', path: route.path, express: route.express }
}

// Comércio busca a menor entrada. Imóveis prioriza a renda do bairro. Ambos podem
// recuperar capital com uma venda quando falta caixa para custear a próxima etapa.
function property(g: Game, p: Player, plan: Plan, play: Play) {
  if (plan !== 'comércio' && plan !== 'imóveis') return
  const assets = holdings(g, p.id)
  if (assets.length && p.cash < 130) {
    const tile = assets[0]
    const route = paths(g, p).find((r) => r.path.at(-1) === tile && r.fare <= p.cash)
    if (route) play(move(route))
    if (p.pos === tile) play({ type: 'invest', operation: 'sell', tile })
  } else if (g.round === 1) {
    const options = paths(g, p).filter((r) => !r.fare && r.cost <= 4)
    const available = options.filter((r) => {
      const i = r.path.at(-1)!
      return !g.lots[i] && places[i].price && places[i].price! + 140 <= p.cash
    })
    const score = (route: Route) => {
      const q = quote(g, route.path.at(-1)!)
      return plan === 'comércio' ? -q.price : q.expected
    }
    const best = available.sort((a, b) => score(b) - score(a))[0]
    if (best) {
      play(move(best))
      play({ type: 'invest', operation: 'buy', tile: p.pos })
    }
  }
}

// O perfil turístico procura uma entrega viável. Os demais usam uma oportunidade local
// livre no fim da vez. A tarifa e o custo do material saem do retorno da atividade.
function visit(g: Game, p: Player, plan: Plan, play: Play) {
  const city = g.manaus!
  const travel = plan === 'turismo'
  const here: Route = { path: [p.pos], cost: 0, fare: 0 }
  let value = 0
  let best: { route: Route; action: CityAction; delivery?: Route } | undefined
  for (const route of travel ? [here, ...paths(g, p)] : [here]) {
    if (route.fare > p.cash) continue
    const pos = route.path.at(-1)!
    const visitor = { ...p, cash: p.cash - route.fare, pos }
    for (const activity of places[pos].experiences) {
      for (const [choice, offer] of offers(g, visitor, activity).entries()) {
        if (offer.disabled) continue
        let delivery: Route | undefined
        if (offer.contract) {
          if (!travel) continue
          const options = travelOptions(pos, city.remaining - route.cost, cityEvent(g.round).flood)
          delivery = options.find((r) => r.path.at(-1) === offer.contract!.target && visitor.cash >= offer.cost + r.fare)
          if (!delivery) continue
        }
        const gain = offer.reward + (offer.contract?.reward ?? 0) - offer.cost - route.fare - (delivery?.fare ?? 0)
        if (gain <= value) continue
        value = gain
        best = { route, action: { type: 'experience', activity, choice }, delivery }
      }
    }
  }
  if (!best) return
  if (best.route.cost) play(move(best.route))
  play(best.action)
  if (best.delivery) play(move(best.delivery))
}

function turn(g: Game, p: Player, profile: Plan, preference: number, play: Play) {
  const city = g.manaus!
  property(g, p, profile, play)
  if (profile === 'cooperação' && p.cash >= 175) {
    for (const state of city.projects) {
      if (state.owner === p.id || projectOffer(g, p.id, state.id, state.owner).disabled) continue
      play({ type: 'project', project: state.id, owner: state.owner })
      break
    }
  }
  while (city.actions) {
    let action = planProject(g, p.id, preference)
    if (!action) break
    if (profile === 'expresso' && action.type === 'move' && !action.express && city.actions >= 2) {
      const destination = action.path.at(-1)
      const faster = paths(g, p).find((r) => r.express && r.path.at(-1) === destination && p.cash >= r.fare + 160)
      if (faster) action = move(faster)
    }
    play(action)
  }
  if (city.actions && !city.worked) play({ type: 'invest', operation: 'work', tile: p.pos })
  if (city.actions && !city.visited) visit(g, p, profile, play)
  play({ type: 'end' })
}

function stats() {
  return { wins: 0, cash: 0, work: 0, buys: 0, sales: 0, visits: 0, support: 0, expresses: 0, recognitions: 0 }
}
type Stats = ReturnType<typeof stats>

function campaign(plans: Plan[], offset: number, totals: Map<Plan, Stats>, cash?: number) {
  const g = create('SIM', { id: '0', name: 'A' }, { name: 'Legado', hours: 1, rounds: 0, world: 'manaus' })
  for (let i = 1; i < plans.length; i++) join(g, { id: String(i), name: String(i) })
  if (cash !== undefined) for (const p of g.players) p.cash = cash
  act(g, '0', { type: 'start' }, 0)
  const city = g.manaus!
  const low = new Set<string>()
  const recovered = new Set<string>()
  let now = 0, turns = 0, peak = g.players[0].cash
  let early: number[] = []
  while (g.status === 'playing') {
    const p = g.players[g.turn]
    const profile = plans[g.turn]
    const data = totals.get(profile)!
    let decisions = 0
    const play: Play = (action) => {
      assert.ok(++decisions <= 13, 'O turno não progrediu.')
      const before = p.cash
      const contract = city.journals[p.id].contract
      act(g, p.id, action, ++now, () => assert.fail('Sorteio no Legado.'))
      if (action.type === 'move') {
        const delivery = contract?.target === p.pos ? contract.reward : 0
        assert.equal(p.cash, before - city.journey!.fare + delivery)
        if (action.express) data.expresses++
      }
      if (action.type === 'experience') data.visits++
      if (action.type === 'project' && action.owner && action.owner !== p.id) data.support++
      if (action.type === 'invest') {
        if (action.operation === 'buy') data.buys++
        if (action.operation === 'sell') data.sales++
        if (action.operation === 'work') data.work++
      }
      assert.ok(city.actions >= 0 && city.actions <= 4 && city.remaining >= 0 && city.remaining <= 8)
      if (p.cash < 60) low.add(p.id)
      if (low.has(p.id) && p.cash >= 120) recovered.add(p.id)
    }
    turn(g, p, profile, (offset + 5 * g.turn) % 16, play)
    turns++
    // Limite de diagnóstico do simulador. O motor não encerra a partida por tempo.
    assert.ok(turns <= 60 * plans.length, 'Campanha sem progresso em sessenta ciclos.')
    if (turns === 3 * plans.length) early = g.players.map((q) => legacyRank(g, q.id))
    for (const player of g.players) {
      assert.ok(player.cash >= 0 && Number.isSafeInteger(player.cash))
      peak = Math.max(peak, player.cash)
    }
    for (const [key, lot] of Object.entries(g.lots))
      assert.ok(Math.abs(lot.appreciation ?? 0) <= Math.round(places[+key].price! * 0.22))
  }
  assert.equal(turns, g.round * plans.length)
  assert.equal(g.deadline, null)
  const winners = city.winners!
  assert.ok(winners.length)
  for (const p of g.players) {
    const data = totals.get(plans[+p.id])!
    const earned = legacyRank(g, p.id)
    assert.equal(winners.includes(p.id), earned === dimensions.length)
    data.recognitions += earned
    data.cash += p.cash
    if (winners.includes(p.id)) data.wins += 1 / winners.length
  }
  const lead = Math.max(...early)
  return {
    turns, cycles: g.round, shared: winners.length > 1, peak,
    behind: Math.min(...early) < lead, comeback: winners.some((id) => early[+id] < lead),
    low: low.size, recovered: recovered.size,
  }
}

const count = Number(process.argv[2] ?? 16)
const start = Number(process.argv[3] ?? 0)
assert.ok(Number.isInteger(count) && count > 0 && count <= 16, 'Escolha de 1 a 16 combinações de projetos.')
assert.ok(Number.isSafeInteger(start) && start >= 0 && start < 16, 'Escolha a primeira combinação entre 0 e 15.')
const groups: { plans: Plan[]; cash?: number }[] = [
  { plans: profiles.slice(0, 2) }, { plans: profiles.slice(0, 4) }, { plans: [...profiles] },
  ...[0, 720, 1800].map((cash) => ({ plans: profiles.slice(0, 4), cash })),
]
let games = 0, turns = 0
for (const { plans, cash } of groups) {
  const totals = new Map(plans.map((plan) => [plan, stats()]))
  const results = []
  for (let offset = start; offset < start + count; offset++) {
    for (let shift = 0; shift < plans.length; shift++) {
      const order = [...plans.slice(shift), ...plans.slice(0, shift)]
      const m = campaign(order, offset, totals, cash)
      results.push(m)
      games++
      turns += m.turns
    }
  }
  const mean = (n: number) => Math.round(n * 100 / results.length) / 100
  const rate = (n: number, total = results.length) => total ? (100 * n / total).toFixed(1) + '%' : '—'
  const cycles = results.map((r) => r.cycles)
  const behind = results.filter((r) => r.behind).length
  console.log(`${results.length} partidas · ${plans.length} pessoas · caixa inicial ${cash === undefined ? 'do jogo' : 'R$ ' + cash}`)
  console.log(`Ciclos ${Math.min(...cycles)} a ${Math.max(...cycles)} · média ${mean(cycles.reduce((a, b) => a + b))}` +
    ` · vitória compartilhada ${rate(results.filter((r) => r.shared).length)} · pico de caixa R$ ${Math.max(...results.map((r) => r.peak))}`)
  console.log('Venceu alguém atrás em reconhecimentos no 3º ciclo em ' +
    rate(results.filter((r) => r.comeback).length, behind) + ` dos ${behind} jogos com diferença. ` +
    'De menos de R$ 60 a pelo menos R$ 120 · ' +
    rate(results.reduce((sum, r) => sum + r.recovered, 0), results.reduce((sum, r) => sum + r.low, 0)))
  console.table([...totals].map(([perfil, s]) => ({
    perfil, vitóriaDividida: rate(s.wins), caixaFinal: mean(s.cash), dimensões: mean(s.recognitions),
    compras: mean(s.buys), vendas: mean(s.sales), trabalhos: mean(s.work), visitas: mean(s.visits),
    apoios: mean(s.support), expressos: mean(s.expresses),
  })))
}
console.log(`${games} partidas · ${turns} turnos · vitória compartilhada conta uma fração para cada vencedor.`)
