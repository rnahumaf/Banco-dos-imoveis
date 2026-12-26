// Cada sorteio pertence ao assento e à rodada. Rodamos os perfis pelos mesmos assentos.
import assert from 'node:assert/strict'
import {
  act,
  bill,
  board,
  create,
  join,
  expire,
  festival,
  HOUR,
  holdings,
  isCity,
  lengths,
  maxStars,
  nextTaxRound,
  regionOf,
  settleTax,
  stamps,
  travelBudget,
  wonFestival,
  ranking,
  operations,
  rent,
  rentDue,
  value,
  worth,
  type Action,
  type Game,
  type Player,
} from '../shared/game'
import { marketQuote, onArrival } from '../shared/market'
import { interventions, prize, residents, taskReward, type Race, type Visit } from '../shared/neighborhood'
import { journeys, totalSteps, type Way } from '../shared/routes'
import { workAt, workOffers, type Inside } from '../shared/venues'
import { proposalError, type ProposalAction } from '../shared/proposals'
import { compare, quartet } from './compare'

function random(seed: number) {
  let s = seed >>> 0
  return (n: number) => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0
    return Math.floor((s / 4294967296) * n)
  }
}
type Classic =
  'esquerda' | 'direita' | 'misto' | 'recusar' | 'poupar' | 'automático' | 'investir' | 'passeio' | 'festival'
const profiles = [
  'simples', 'agressiva', 'conservadora', 'diversificada', 'bônus', 'crédito', 'atividades', 'negócios',
] as const
export type Profile = typeof profiles[number]
type Plan = Classic | Profile
const exploring = (plan: Plan): plan is Profile => profiles.some((name) => name === plan)
const aggressive = (plan: Plan) => plan === 'agressiva' || plan === 'crédito'

function reserve(g: Game, p: Player, plan: Plan) {
  if (aggressive(plan)) return 0
  if (plan === 'poupar') return 900
  if (plan === 'conservadora') return 700 + bill(g, p.id) + (p.debt ?? 0)
  return 300
}

// A caminhada livre permite parar antes do fim. As decisões abaixo só usam dados públicos.
function way(g: Game, p: Player, plan: Plan, pick: (n: number) => number): Way {
  if (plan === 'esquerda') return 0
  if (plan === 'direita') return 1
  if (!exploring(plan) || plan === 'simples') return pick(2) as Way
  const distance = totalSteps(g.last!) - (g.walk?.tiles.length ?? 0)
  if ((!isCity(g) && p.perks?.passes) || (distance >= 4 && distance < 6 && p.pos !== 6)) return 1
  if (plan === 'bônus' && (p.pos === 6 || p.pos === 18) && distance >= 2) return 1
  return 0
}

type Stop = { index: number; score: number; mode: Visit; option?: number }
function destination(g: Game, p: Player, plan: Plan) {
  const tiles = g.walk!.tiles
  const saved = reserve(g, p, plan)
  const owned = plan === 'diversificada' ? holdings(g, p.id) : []
  const districts = new Set(owned.map(regionOf))
  const kinds = new Set(owned.map((i) => marketQuote(g, i).kind))
  const leaders = plan === 'atividades' ? ranking(g).filter((q) => !q.out).slice(0, 2) : []
  const balance = (i: number, budget: ReturnType<typeof travelBudget>) => {
    const fee = g.lots[i] && g.lots[i].owner !== p.id ? Math.max(0, rent(g, i) - (p.perks?.cover ?? 0)) : 0
    const loss = budget.sold.reduce((sum, j) => sum + value(g, j), 0)
    return budget.cash - p.cash + (p.debt ?? 0) - budget.debt - fee - loss
  }
  let best: Stop = { index: 0, score: -Infinity, mode: 'enter' }
  for (const [index, stop] of tiles.entries()) {
    const position = { ...g, walk: { tiles, index } }
    const arrival = travelBudget(position, true)
    const tile = journeys[stop]?.to ?? stop
    const area = regionOf(tile), lot = g.lots[tile]
    let score = balance(tile, arrival) + 8 * index
    if (!isCity(g) && !stamps(p).includes(area) && stamps(p).length < 3) score += 35
    if (tile === 6 || tile === 18) score += 150
    if (tile === 28) score += plan === 'conservadora' ? -80 : 107
    if (tile === 34) score += 180
    if (!lot && board[tile].price && plan !== 'bônus' && arrival.cash >= board[tile].price + saved) {
      if (plan === 'simples') score += 110
      if (aggressive(plan) || plan === 'negócios') score += 95 + rent(g, tile, { owner: p.id, level: 0 })
      if (plan === 'conservadora') score += 85 - board[tile].price / 8
      if (plan === 'diversificada') {
        const q = marketQuote(onArrival(g, tile), tile)
        score += (districts.has(area) ? 0 : 55) + (kinds.has(q.kind) ? 0 : 45)
        score += Math.min(6, g.rounds - g.round + 1) * (q.income + q.appreciation - board[tile].price * 0.03)
      }
    }
    if (score > best.score) best = { index, score, mode: 'enter' }
    if (plan !== 'atividades' && plan !== 'bônus') continue
    const local = journeys[stop] || board[stop].kind === 'tax' ? travelBudget(position) : arrival
    if (local.shortfall) continue
    const potential = balance(stop, local) + 8 * index
    if (plan === 'atividades') {
      const activity = residents[stop][2]
      if (activity === 'notes' || activity === 'sums') {
        if (potential + prize > best.score) best = { index, score: potential + prize, mode: 'race' }
      } else if (activity === 'market' && local.cash >= 300 && potential + 35 > best.score) {
        best = { index, score: potential + 35, mode: 'deal', option: 2 }
      } else if (activity === 'square' && !leaders.includes(p) && local.cash >= interventions[2].price) {
        // O perfil pesa a perda dos dois líderes contra o custo de abrir mão de uma compra ou prêmio.
        const impact = leaders.reduce((sum, q) => sum + Math.min(q.cash, 60), 0) - interventions[2].price
        if (potential + impact > best.score) best = { index, score: potential + impact, mode: 'event', option: 2 }
      }
    }
    if (!p.mission && !p.completed?.includes(stop)) {
      if (potential + 30 > best.score) best = { index, score: potential + 30, mode: 'mission' }
    }
    const [job] = workOffers(stop, isCity(g))
    if (job.benefit === 'cash' && potential + job.amount > best.score) {
      best = { index, score: potential + job.amount, mode: 'work', option: 0 }
    }
  }
  return best
}

// Tenta cada opção do pedido visível uma vez. A solução só serve ao jogador fictício.
const solved = new Map<number, number[]>()
function workSolution(inside: Inside): number[] | undefined {
  const game = workAt(inside)
  if (!game || game.done) return game?.done ? inside.picks : undefined
  for (const n of game.available) {
    if (game.kind === 'lights' && n <= (inside.picks.at(-1) ?? -1)) continue
    const picks = workSolution({ ...inside, picks: [...inside.picks, n] })
    if (picks) return picks
  }
}

function solution(race: Race) {
  const ids = race.board.map((_, i) => i)
  if (race.kind === 'notes') return ids.sort((a, b) => race.board[a] - race.board[b])
  for (const a of ids) for (const b of ids) for (const c of ids) {
    if (a < b && b < c && race.board[a] + race.board[b] + race.board[c] === race.target) return [a, b, c]
  }
  throw new Error('Desafio sem solução')
}

function action(g: Game, p: Player, plan: Plan, pick: (n: number) => number, allowEarlyUpgrade: boolean): Action {
  const i = p.pos
  const saved = reserve(g, p, plan)
  // Na cidade, o perfil de festival concentra as compras e reformas prévias no bairro com aluguel maior.
  const focus = plan === 'festival' && isCity(g) ? festival(g.round) : undefined
  const improve = (j: number) =>
    operations(g, j).find((op) => op.type !== 'mortgage' && p.cash - op.price >= (plan === 'poupar' ? 300 : saved))
  switch (g.stage) {
    case 'route':
      return { type: 'route', way: way(g, p, plan, pick) }
    case 'explore': {
      const walk = g.walk!
      if (walk.inside) {
        const id = walk.inside.tile * 3 + walk.inside.variant
        const solution = solved.get(id) ?? workSolution(walk.inside)
        assert.ok(solution, 'Atividade sem solução')
        solved.set(id, solution)
        const step = solution[walk.inside.picks.length]
        if (step !== undefined) return { type: 'choose', tile: i, option: step }
        return { type: 'visit', mode: 'work', option: 0 }
      }
      if (walk.tiles.length < totalSteps(g.last!)) {
        if (walk.index !== walk.tiles.length - 1) return { type: 'step', index: walk.tiles.length - 1 }
        return { type: 'extend', way: way(g, p, plan, pick) }
      }
      const { index, mode, option } = destination(g, p, plan)
      if (walk.index !== index) return { type: 'step', index }
      if (mode === 'work') return { type: 'door', tile: i, enter: true }
      return { type: 'visit', mode, option }
    }
    case 'rent':
      return { type: plan === 'recusar' || plan === 'crédito' || p.cash < rentDue(g, p) ? 'default' : 'pay' }
    case 'buy':
      if (focus !== undefined && regionOf(i) !== focus) return { type: 'pass' }
      return { type: plan !== 'bônus' && p.cash - board[i].price >= saved ? 'buy' : 'pass' }
    case 'manage': {
      const op = improve(i)
      return op ? { type: op.type, tile: i } : { type: 'pass' }
    }
    case 'roll': {
      const invest = plan === 'investir' || aggressive(plan) || plan === 'diversificada' || plan === 'negócios'
      if (!g.improved && (invest || focus !== undefined)) {
        const tiles = holdings(g, p.id)
        if (plan === 'crédito' && p.cash < 200) {
          const tile = tiles.find((j) => !g.lots[j].mortgage)
          if (tile !== undefined) return { type: 'mortgage', tile }
        }
        if (plan === 'diversificada') tiles.sort((a, b) => marketQuote(g, b).income - marketQuote(g, a).income)
        for (const j of tiles) {
          if (focus !== undefined && regionOf(j) !== focus) continue
          const op = improve(j)
          if (op?.type === 'improve' && !allowEarlyUpgrade) continue
          if (op) return { type: op.type, tile: j }
        }
      }
      const seekPrize = plan === 'festival' && !isCity(g) &&
        regionOf(p.pos) === festival(g.round) && !wonFestival(p, g.round)
      const stroll = plan === 'passeio' || seekPrize
      return { type: 'roll', dice: stroll ? 1 : 2, free: exploring(plan) }
    }
    case 'challenge':
      return { type: 'solve', roundId: g.race!.id, answer: solution(g.race!) }
  }
}
function stats() {
  return {
    games: 0, wealth: 0, cash: 0, sales: 0, buys: 0, income: 0, appreciation: 0,
    laps: 0, events: 0, festival: 0, passport: 0, rent: 0, missions: 0, challenges: 0, deals: 0,
    credit: 0, unpaid: 0, debt: 0, districts: 0, recovery: 0, shortage: 0, work: 0, trades: 0, sold: 0, fees: 0,
    interventions: 0, upgrades: 0, earlyUpgrades: 0, festivalRent: 0,
  }
}
type Stats = ReturnType<typeof stats>

// O comprador procura o segundo imóvel de um par. O vendedor aceita um prêmio de 10% se
// precisar de caixa. A transferência passa pela mesma validação e pelos mesmos prazos de uma sala.
function negotiate(g: Game, p: Player, results: Stats[], now: number) {
  const groups = new Set(holdings(g, p.id).map((i) => board[i].group))
  for (const [key, lot] of Object.entries(g.lots)) {
    const tile = Number(key)
    if (!groups.has(board[tile].group) || lot.owner === p.id || lot.mortgage || lot.damage) continue
    const cash = Math.round(value(g, tile) * 1.1)
    if (p.cash - cash < 300 + bill(g, p.id)) continue
    const proposal: ProposalAction = {
      type: 'propose', to: lot.owner, give: { cash, tiles: [] }, want: { cash: 0, tiles: [tile] },
    }
    if (proposalError(g, p.id, proposal)) continue
    const seller = g.players.find((other) => other.id === lot.owner)!
    act(g, p.id, proposal, now)
    const response: ProposalAction = { type: 'respond', proposal: g.proposalSeq!, decision: 'accept' }
    if (seller.cash >= 700 + bill(g, seller.id) || proposalError(g, seller.id, response)) {
      response.decision = 'decline'
    } else {
      results[+p.id].trades++
      results[+seller.id].sold++
    }
    act(g, seller.id, response, now)
    break
  }
}

// Ao abrir uma rodada de IPTU, o primeiro assento já pagou. Para comparar todos no mesmo
// instante, provisione os demais em uma cópia contábil, incluindo créditos e vendas forçadas.
function quarterStandings(g: Game) {
  const players = g.players.map((p) => ({ ...p, perks: { ...p.perks } }))
  const snapshot = { round: g.round, players, lots: { ...g.lots }, log: [] }
  for (const p of players) {
    if (!p.out && nextTaxRound(g, p) === g.round) settleTax(snapshot, p)
  }
  const order = ranking(snapshot).filter((p) => !p.out)
  if (order.length < 2) return {}
  return {
    leader: worth(snapshot, order[0]) > worth(snapshot, order[1]) ? order[0].id : undefined,
    bottom: worth(snapshot, order.at(-1)!) < worth(snapshot, order.at(-2)!) ? order.at(-1)!.id : undefined,
  }
}

function match(
  plans: Plan[], rounds: number, run: number, version: 9 | 10 | 11,
  totals?: Map<Plan, Stats>, allowEarlyUpgrade = true,
) {
  const seed = Math.imul(Math.floor(run / plans.length) + 5, 2654435761) >>> 0
  const offset = run % plans.length
  const actor = (i: number) => ({
    id: String((i + offset) % plans.length),
    name: 'P' + ((i + offset) % plans.length),
  })
  const g = create('SIM', actor(0), { name: 'Simulação', hours: 24, rounds })
  if (version === 9) delete g.market
  else if (version === 10) delete g.market!.rules
  else assert.equal(g.market?.rules, 11)
  const city = isCity(g)
  for (let i = 1; i < plans.length; i++) join(g, actor(i))
  act(g, g.admin, { type: 'start' }, 0)
  const players = plans.map(() => stats())
  let turns = 0
  let quarter: ReturnType<typeof quarterStandings> = {}
  while (g.status === 'playing') {
    const p = g.players[g.turn],
      plan = plans[+p.id]
    const draw = random(seed ^ Math.imul(1 + g.round * 7 + p.color, 2246822507))
    const decision = random(seed ^ Math.imul(1 + g.round * 7 + p.color, 3266489909))
    const clock = g.deadline!
    let now = clock - g.hours * HOUR
    const keep = g.round
    const priorClose = g.market?.closed
    const data = players[+p.id]
    const priorStamps = city ? 0 : stamps(p).length, completed = p.completed?.length ?? 0
    let lap = 300 + (p.perks?.lap ?? 0)
    let picks = 0
    assert.ok(++turns <= plans.length * rounds)
    if (plan === 'negócios') negotiate(g, p, players, now)
    if (plan === 'automático') assert.equal(expire(g, clock, draw), 1)
    else
      for (let n = 0; g.status === 'playing' && p === g.players[g.turn] && g.round === keep; n++) {
        assert.ok(n - picks < 20 && picks <= 8, 'Turno sem saída')
        assert.equal(g.deadline, clock)
        const next = action(g, p, plan, decision, allowEarlyUpgrade)
        if (next.type === 'improve') {
          data.upgrades++
          if (g.stage === 'roll') data.earlyUpgrades++
        }
        if (next.type === 'choose') picks++
        if (next.type === 'roll') lap = 300 + (p.perks?.lap ?? 0)
        if (next.type === 'buy') data.buys++
        if (next.type === 'mortgage') data.credit++
        if (next.type === 'visit') data.fees += travelBudget(g).fees
        if (next.type === 'visit' && next.mode === 'deal') data.deals++
        if (next.type === 'visit' && next.mode === 'event') data.interventions++
        if (next.type === 'visit' && next.mode === 'work') data.work += workOffers(p.pos, city)[next.option!].amount
        if (next.type === 'pay' || next.type === 'default') {
          const owner = players[+g.lots[p.pos].owner]
          const amount = rent(g, p.pos)
          owner.rent += amount
          if (city && regionOf(p.pos) === festival(g.round)) owner.festivalRent += amount
          if (next.type === 'default') data.unpaid++
        }
        if (next.type === 'solve') {
          // Todos os participantes ativos têm a mesma chance de resolver primeiro.
          const candidates = g.players.filter((q) => !q.out)
          const winner = candidates[draw(candidates.length)]
          now = g.race!.starts + 1
          act(g, winner.id, next, now, draw)
          players[+winner.id].challenges += prize
        } else act(g, p.id, next, ++now, draw)
      }
    for (const tile of g.last?.path ?? []) {
      if (tile !== 0) continue
      data.laps += lap
      lap = 300
    }
    data.events += g.last?.event?.amount ?? 0
    if (!city) {
      data.festival += g.last?.prize ?? 0
      if (stamps(p).length === 4 && priorStamps < 4) data.passport += 240
    }
    if ((p.completed?.length ?? 0) > completed) data.missions += taskReward
    if (g.market && priorClose !== g.market.closed) {
      for (const entry of g.market.last) {
        players[+entry.owner].income += entry.income
        players[+entry.owner].appreciation += entry.appreciation
      }
    }
    if (g.round !== keep && keep === Math.ceil(rounds / 4)) quarter = quarterStandings(g)
    for (const person of g.players) {
      assert.ok(Number.isSafeInteger(person.cash) && person.cash >= 0)
      assert.ok(Number.isSafeInteger(person.debt ?? 0) && (person.debt ?? 0) >= 0)
      if (person.cash < 100 && !person.out) players[+person.id].shortage = 1
    }
  }
  assert.equal(g.status, 'finished')
  assert.equal(g.deadline, null)
  const result = ranking(g)
  for (const p of result) {
    const plan = plans[+p.id], data = players[+p.id]
    const assets = holdings(g, p.id)
    for (const tile of assets) {
      const { level } = g.lots[tile]
      assert.ok(Number.isInteger(level) && level >= 0 && level < maxStars)
      assert.ok(Number.isSafeInteger(value(g, tile)))
    }
    data.games++
    data.wealth += worth(g, p)
    data.cash += p.cash
    data.debt += p.debt ?? 0
    data.districts += new Set(assets.map(regionOf)).size
    data.sales += data.buys + data.trades - data.sold - assets.length
    data.recovery += Number(data.shortage && p.cash >= 300 && !p.out)
    if (exploring(plan)) {
      assert.ok(data.sales >= 0)
      if (!totals) continue
      const total = totals.get(plan) ?? stats()
      for (const key of Object.keys(data) as (keyof Stats)[]) total[key] += data[key]
      totals.set(plan, total)
    }
  }
  return {
    win: plans[+result[0].id],
    score: worth(g, result[0]) - worth(g, result[1]),
    first: result[0].color === 0,
    seat: result[0].color,
    leader: quarter.leader !== undefined ? result[0].id === quarter.leader : undefined,
    comeback: quarter.bottom !== undefined ? result[0].id === quarter.bottom : undefined,
    wealth: players.reduce((sum, p) => sum + p.wealth, 0) / players.length,
    turns,
    out: result.filter((p) => p.out).length,
  }
}
const args = process.argv.slice(2)
const paired = args.includes('--comparar')
const starts = args.filter((arg) => arg.startsWith('--inicio='))
const options = args.filter((arg) => arg.startsWith('--') && !arg.startsWith('--inicio='))
const count = args.filter((arg) => !arg.startsWith('--'))
const samples = Number(count[0] ?? (paired ? 100 : 200))
assert.ok(count.length <= 1 && Number.isSafeInteger(samples) && samples > 0, 'Informe um número de amostras positivo.')
assert.ok(starts.length <= 1 && (!starts.length || /^--inicio=\d+$/.test(starts[0])), 'Informe um único bloco inicial de sorteios.')
const start = starts.length ? Number(starts[0].slice('--inicio='.length)) : undefined
if (paired) {
  assert.equal(options.length, 1, 'A comparação usa o quarteto e os mesmos perfis nas duas versões.')
  compare(samples, match, start)
} else {
  simulate(options, samples, start)
}

function simulate(options: string[], samples: number, offset = 0) {
  const version = options.includes('--sem-mercado') ? 9 : options.includes('--v10') ? 10 : 11
  const early = !options.includes('--sem-reforma-previa')
  const supported = ['--livre', '--quarteto', '--v10', '--sem-mercado', '--sem-reforma-previa']
  assert.ok(options.every((key) => supported.includes(key)), 'Opção de simulação desconhecida.')
  assert.ok(!(version === 9 && options.includes('--v10')), 'A V10 já usa o mercado.')
  if (options.includes('--quarteto')) assert.equal(samples % quartet.length, 0, 'Use um múltiplo de quatro para completar as rotações do quarteto.')
  const totals = new Map<Plan, Stats>()
  const classic: Plan[][] = [
    ['direita', 'esquerda'],
    ['recusar', 'misto'],
    ['poupar', 'misto'],
    ['investir', 'misto'],
    ['esquerda', 'direita', 'misto'],
    ['passeio', 'misto'],
    ['festival', 'misto'],
    ['esquerda', 'direita', 'misto', 'passeio', 'festival'],
    ['investir', 'misto', 'recusar', 'automático'],
    ['esquerda', 'direita', 'misto', 'investir', 'recusar', 'automático'],
  ]
  const free: Profile[][] = [
    ['simples', 'agressiva'],
    ['simples', 'conservadora'],
    ['simples', 'diversificada'],
    ['agressiva', 'crédito'],
    ['bônus', 'diversificada'],
    ['conservadora', 'agressiva', 'diversificada'],
    quartet,
    ['simples', 'agressiva', 'conservadora', 'diversificada', 'negócios'],
    ['simples', 'agressiva', 'conservadora', 'diversificada', 'bônus'],
    ['simples', 'agressiva', 'conservadora', 'diversificada', 'bônus', 'atividades'],
  ]
  const scenarios = options.includes('--quarteto') ? [quartet] : options.includes('--livre') ? free : [...classic, ...free]
  const blocks = Math.ceil(samples / Math.min(...scenarios.map((plans) => plans.length)))
  assert.ok(Number.isSafeInteger(offset) && offset <= 2 ** 32 - blocks, 'Os índices das sementes devem ficar entre 0 e 4294967295.')
  function rate(n: number, size = samples) {
    return size ? (100 * n / size).toFixed(1) + '%' : '—'
  }
  console.log(version === 9 ? 'Controle sem mercado' : 'Mercado V' + version)
  if (offset) console.log('Bloco inicial de sorteios · ' + offset)
  if (!early) console.log('Diagnóstico · os perfis não melhoram imóveis antes de lançar os dados.')
  let turns = 0
  for (const plans of scenarios) {
    for (const rounds of lengths) {
      const wins = new Map<Plan, number>()
      let diff = 0, out = 0, first = 0, leaders = 0, held = 0, last = 0, comebacks = 0, wealth = 0
      for (let i = 0; i < samples; i++) {
        const stats = match(plans, rounds, offset * plans.length + i, version, totals, early)
        turns += stats.turns
        wins.set(stats.win, (wins.get(stats.win) ?? 0) + 1)
        diff += stats.score
        out += stats.out
        wealth += stats.wealth
        if (stats.first) first++
        if (stats.leader !== undefined) leaders++
        if (stats.leader) held++
        if (stats.comeback !== undefined) last++
        if (stats.comeback) comebacks++
      }
      console.log(
        rounds + ' rodadas · ' + plans.map((p) => p + ' ' + rate(wins.get(p) ?? 0)).join(' · ') +
        ' · patrimônio médio R$ ' + Math.round(wealth / samples) + ' · vantagem R$ ' + Math.round(diff / samples) +
        ' · 1º assento ' + rate(first) + ' · líder no 1º quarto venceu ' + rate(held, leaders) +
        ' · último no 1º quarto venceu ' + rate(comebacks, last) + ' · eliminações ' + out,
      )
    }
  }
  console.log('Caminhada livre · médias por participação em cada perfil, somando cenários e durações')
  for (const [profile, s] of totals) {
    const mean = (amount: number, digits = 0) => (amount / s.games).toFixed(digits)
    console.log(
      profile + ' (' + s.games + ') · patrimônio ' + mean(s.wealth) + ' · caixa ' + mean(s.cash) +
      ' · compras ' + mean(s.buys, 1) + ' · bairros ' + mean(s.districts, 1) +
      ' · reformas escolhidas ' + mean(s.upgrades, 2) + ' · antes dos dados ' + mean(s.earlyUpgrades, 2) +
      ' · renda ' + mean(s.income) + ' · valorização ' + mean(s.appreciation) + ' · aluguel ' + mean(s.rent) +
      (version === 11 ? ' (no bairro em festa ' + mean(s.festivalRent) + ')' : '') +
      ' · voltas ' + mean(s.laps) + ' · atalhos ' + mean(s.fees) + ' · eventos ' + mean(s.events) +
      (version === 11 ? '' : ' · festival ' + mean(s.festival) + ' · passaporte ' + mean(s.passport)) +
      ' · missões ' + mean(s.missions) + ' · desafios ' + mean(s.challenges) +
      ' · ofertas ' + mean(s.deals, 2) + ' · serviços ' + mean(s.work) + ' · ações na praça ' + mean(s.interventions, 2) +
      ' · propostas aceitas ' + mean(s.trades, 2) +
      ' · dívida ' + mean(s.debt) + ' · hipotecas ' + mean(s.credit, 2) +
      ' · inadimplências ' + mean(s.unpaid, 2) + ' · vendas forçadas ' + mean(s.sales, 2) +
      ' · caixa < 100 ' + rate(s.shortage, s.games) + ' · recuperou 300 ' + rate(s.recovery, s.shortage),
    )
  }
  console.log(scenarios.length * lengths.length * samples + ' partidas · ' + turns + ' turnos')
}
