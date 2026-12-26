import { check, HOUR, log, money, type Action, type Game, type Player, type Room } from '../game'
import { botResponse, pruneProposals } from '../proposals'
import { cityEvent, initialPopulation, quote, settle, worthManaus } from './business'
import { arrival, experience, offers } from './experiences'
import { links, places, routes } from './map'
import { closeProjects, legacyWinners, planProject, projectAction, releaseProjects } from './projects'
import { routeFinder } from './routes'
import type { CityAction, Manaus, Route } from './model'

export { appraisalManaus, cityEvent, quote, worthManaus } from './business'

type Investment = Extract<CityAction, { type: 'invest' }>
type Move = Extract<CityAction, { type: 'move' }>
export const movementBudget = 8
export const actionBudget = 4

export function actionCost(operation: Investment['operation'] | 'experience') {
  return operation === 'buy' || operation === 'upgrade' ? 2 : 1
}

const byRoad = routeFinder(places.length, links.filter((link) => link.mode === 'rua'))

/** O expresso abre um destino ou deixa pelo menos dois pontos livres para continuar a viagem. */
export function travelOptions(from: number, budget: number, flood: boolean): Route[] {
  if (!Number.isInteger(budget) || budget <= 0 || budget > movementBudget) return []
  const options = routes(from, budget, flood)
  const shortest = new Map<number, number>()
  for (const route of options) {
    const tile = route.path.at(-1)!
    if (!shortest.has(tile)) shortest.set(tile, route.cost)
  }
  for (const { cost, path } of byRoad(from, 2 * budget, false)) {
    const destination = path.at(-1)!
    const discounted = Math.ceil(cost / 2)
    if ((shortest.get(destination) ?? Infinity) - discounted < 2) continue
    options.push({ path, cost: discounted, fare: 8 + 3 * cost, express: true })
    shortest.set(destination, discounted)
  }
  return options
}

export function newManaus(): Manaus {
  return {
    version: 2, remaining: movementBudget, actions: actionBudget, worked: false,
    journals: {}, projects: [], population: initialPopulation(),
  }
}

function announce(g: Game) {
  const event = cityEvent(g.round)
  log(g, `Ciclo ${g.round} · ${event.name}. ${event.detail}`)
}

export function startManaus(g: Game) {
  const city = g.manaus!
  g.rounds = 0
  g.stage = 'explore'
  for (const p of g.players) city.journals[p.id] = { reputation: 0, discoveries: [] }
  announce(g)
}

export function turnError(g: Game | Room, id: string) {
  if (g.status !== 'playing' || !g.manaus) return 'A partida não está em andamento.'
  if (g.players[g.turn]?.id !== id) return 'Aguarde a sua vez.'
}

export function investmentError(g: Game | Room, id: string, tile: number, operation: Investment['operation']) {
  const error = turnError(g, id)
  if (error) return error
  const city = g.manaus!
  const cost = actionCost(operation)
  if (city.actions < cost) return `Esta operação exige ${cost} PA.`
  const p = g.players[g.turn]
  if (tile !== p.pos) return 'Vá até o local para fazer essa operação.'
  if (operation === 'work') return city.worked ? 'Você já trabalhou neste turno.' : undefined
  const q = quote(g, tile)
  const lot = g.lots[tile]
  if (!q.price) return 'Este ponto não está à venda.'
  if (operation === 'buy') {
    if (lot) return 'Este imóvel já tem dono.'
    if (p.cash < q.price) return 'Falta dinheiro para a compra.'
    return
  }
  if (lot?.owner !== id) return 'Este imóvel não é seu.'
  if (operation === 'sell') return
  if (operation !== 'upgrade') return 'Escolha uma operação disponível.'
  if (!q.upgrade) return 'Este imóvel já tem três estrelas.'
  if (p.cash < q.upgrade) return 'Falta dinheiro para ampliar o imóvel.'
}

function invest(g: Game, p: Player, { tile, operation }: Investment) {
  const error = investmentError(g, p.id, tile, operation)
  if (error) check(false, error)
  const q = quote(g, tile)
  const name = places[tile].name
  switch (operation) {
    case 'buy':
      p.cash -= q.price
      g.lots[tile] = { owner: p.id, level: 0 }
      log(g, `${p.name} comprou ${name} por ${money(q.price)}.`)
      break
    case 'upgrade':
      p.cash -= q.upgrade
      g.lots[tile].level++
      log(g, `${p.name} ampliou ${name} por ${money(q.upgrade)}.`)
      break
    case 'sell':
      p.cash += q.sell
      delete g.lots[tile]
      log(g, `${p.name} vendeu ${name} por ${money(q.sell)}.`)
      break
    case 'work':
      g.manaus!.worked = true
      p.cash += q.work
      log(g, `${p.name} trabalhou em ${name} e recebeu ${money(q.work)}.`)
  }
  g.manaus!.actions -= actionCost(operation)
}

function reachable(g: Game, p: Player) {
  return travelOptions(p.pos, g.manaus!.remaining, cityEvent(g.round).flood)
}

function move(g: Game, p: Player, { path, express = false }: Move) {
  const city = g.manaus!
  check(Array.isArray(path) && path.length >= 2 && path[0] === p.pos, 'Confira a origem do caminho.')
  const route = reachable(g, p).find((r) =>
    (r.express ?? false) === express && r.path.length === path.length && r.path.every((tile, index) => tile === path[index]),
  )
  check(route, 'Confira o transporte e os pontos de deslocamento disponíveis.')
  check(route.fare <= p.cash, 'Falta dinheiro para pagar a passagem.')
  city.remaining -= route.cost
  city.journey = { ...route, path: [...route.path], actor: p.id, sequence: (city.journey?.sequence ?? 0) + 1 }
  p.pos = route.path.at(-1)!
  p.cash -= route.fare
  const fare = route.fare ? (express ? ' · Expresso ' : ' · Passagem ') + money(route.fare) : ''
  log(g, `${p.name} chegou a ${places[p.pos].name} · ${route.cost} de deslocamento${fare}.`)
  arrival(g, p)
}

function resetTurn(city: Manaus) {
  city.remaining = movementBudget
  city.actions = actionBudget
  city.worked = false
  delete city.visited
}

function finish(g: Game, winners: string[]) {
  const city = g.manaus!
  city.winners = winners
  city.remaining = 0
  city.actions = 0
  city.worked = false
  delete city.visited
  delete city.active
  for (const journal of Object.values(city.journals)) delete journal.contract
  g.status = 'finished'
  g.turn = 0
  g.deadline = null
  const names = g.players.filter((p) => winners.includes(p.id)).map((p) => p.name)
  if (!names.length) log(g, 'A partida terminou sem vencedor por falta de participantes.')
  else if (names.length === 1) log(g, `${names[0]} completou as quatro dimensões do Legado de Manaus!`)
  else log(g, 'Vitória compartilhada no Legado de Manaus · ' + names.join(', '))
}

function advance(g: Game, now: number, mode: 'played' | 'automatic' | 'removed') {
  const city = g.manaus!
  if (mode !== 'removed') {
    const p = g.players[g.turn]
    const journal = city.journals[p.id]
    if (journal.contract && journal.contract.due <= g.round) {
      log(g, `O prazo de ${p.name} para entregar em ${places[journal.contract.target].name} terminou.`)
      delete journal.contract
    }
    if (mode === 'played') {
      const summaries = (g.turnSummaries ??= {})
      summaries[p.id] = { round: g.round, cash: p.cash, worth: worthManaus(g, p), logSeq: g.logSeq ?? g.log.length }
    }
    g.turn++
  }
  if (g.turn >= g.players.length) {
    g.turn = 0
    // Pagar o ciclo que acaba antes de ativar os novos serviços. Todos têm a mesma oportunidade.
    if (city.active) {
      settle(g)
      closeProjects(g)
      const winners = legacyWinners(g)
      if (winners.length) return finish(g, winners)
      delete city.active
    }
    g.round++
    announce(g)
  }
  resetTurn(city)
  g.deadline = now + g.hours * HOUR
}

type LegacyPick = (n: number) => number

export function removeManaus(g: Game, index: number, now: number, _pick?: LegacyPick) {
  const city = g.manaus!
  for (const id of Object.keys(city.journals)) {
    if (g.players.some((p) => p.id === id)) continue
    releaseProjects(g, id)
    delete city.journals[id]
  }
  if (g.status !== 'playing') return
  if (g.players.length <= 1) return finish(g, [])
  if (index === g.turn) advance(g, now, 'removed')
  else if (index < g.turn) g.turn--
}

export function actManaus(g: Game, id: string, action: Action, now: number, _pick?: LegacyPick) {
  const error = turnError(g, id)
  if (error) check(false, error)
  check(g.deadline !== null && now < g.deadline, 'O prazo deste turno terminou.')
  check(g.stage === 'explore', 'Aguarde o início do turno.')
  const p = g.players[g.turn]
  const city = g.manaus!
  switch (action.type) {
    case 'move':
      move(g, p, action)
      break
    case 'invest':
      invest(g, p, action)
      break
    case 'experience': {
      const cost = actionCost('experience')
      check(city.actions >= cost, 'A atividade exige 1 PA.')
      experience(g, p, action)
      city.actions -= cost
      break
    }
    case 'project':
      projectAction(g, id, action)
      break
    case 'end':
      return advance(g, now, 'played')
    default:
      check(false, 'Escolha uma ação disponível em Manaus.')
  }
  city.active = true
}

function localJob(g: Game, p: Player): Investment | undefined {
  const tile = p.pos
  const rules = g.rules[p.id]
  const q = quote(g, tile)
  if (rules.buy && p.cash - q.price >= rules.reserve && !investmentError(g, p.id, tile, 'buy'))
    return { type: 'invest', tile, operation: 'buy' }
  if (rules.upgrade && p.cash - q.upgrade >= rules.reserve && !investmentError(g, p.id, tile, 'upgrade'))
    return { type: 'invest', tile, operation: 'upgrade' }
  if (!investmentError(g, p.id, tile, 'work')) return { type: 'invest', tile, operation: 'work' }
}

export function botManaus(g: Game): Action {
  const city = g.manaus!
  const p = g.players[g.turn]
  const reply = botResponse(g, p.id)
  if (reply) return reply
  if (!city.actions) return { type: 'end' }
  const project = planProject(g, p.id, p.color)
  if (project) return project
  const target = city.journals[p.id].contract?.target
  if (target !== undefined) {
    const route = reachable(g, p).find((r) => r.path.at(-1) === target && r.fare <= p.cash)
    if (route) return { type: 'move', path: route.path, express: route.express }
  }
  if (!city.visited) {
    for (const activity of places[p.pos].experiences) {
      const choice = offers(g, p, activity).findIndex((o) => !o.disabled)
      if (choice >= 0) return { type: 'experience', activity, choice }
    }
  }
  return localJob(g, p) ?? { type: 'end' }
}

export function expireManaus(g: Game, now: number, _pick?: LegacyPick) {
  if (g.status !== 'playing' || g.deadline === null || !(now >= g.deadline)) return 0
  const city = g.manaus!
  const size = g.players.length
  const period = g.hours * HOUR
  // Sem último ciclo, uma consulta com prazo infinito resolve apenas uma volta da mesa.
  const due = Number.isFinite(now) ? 1 + Math.floor((now - g.deadline) / period) : size
  let turns = 0
  if (city.actions < actionBudget || city.remaining < movementBudget) {
    const p = g.players[g.turn]
    const job = localJob(g, p)
    if (job) invest(g, p, job)
    log(g, 'Prazo encerrado para ' + p.name + '.')
  }
  // Só o ciclo já iniciado pode render ou reconhecer obras. Uma ausência de anos não
  // multiplica renda nem obriga o servidor a reproduzir todos os turnos intermediários.
  while (city.active && turns < due && g.deadline !== null) {
    advance(g, g.deadline, 'automatic')
    turns++
  }
  if (g.deadline !== null && turns < due) {
    const skipped = due - turns
    const cycles = Math.floor((g.turn + skipped) / size)
    g.round += cycles
    g.turn = (g.turn + skipped) % size
    g.deadline += skipped * period
    resetTurn(city)
    for (const [i, p] of g.players.entries()) {
      const journal = city.journals[p.id]
      const dueCycle = journal.contract?.due
      if (dueCycle !== undefined && (dueCycle < g.round || (dueCycle === g.round && i < g.turn)))
        delete journal.contract
    }
    log(g, skipped === 1 ? 'Um turno terminou sem ações.' : `${skipped} turnos terminaram sem ações.`)
    if (cycles) announce(g)
    turns = due
  }
  pruneProposals(g)
  return turns
}
