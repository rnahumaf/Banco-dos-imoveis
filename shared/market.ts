import { board, log, money, regionOf, type Game, type Lot } from './game'

// Cada atividade reúne oito endereços. Imóveis do mesmo tipo na mesma ilha disputam público.
const kinds = ['Negócios', 'Cultura', 'Lazer'] as const
const sectors: Record<number, number> = {
  1: 0, 2: 1, 4: 2, 5: 2, 24: 0, 26: 1,
  7: 2, 8: 2, 10: 0, 11: 1, 27: 1, 29: 0,
  13: 1, 14: 2, 16: 1, 17: 0, 30: 2, 32: 2,
  19: 0, 20: 0, 22: 1, 23: 2, 33: 1, 35: 0,
}
const addresses = Object.keys(sectors).map(Number)
type Settlement = { owner: string; income: number; appreciation: number }
export type Market = {
  // Os mercados já salvos na V10 não têm este campo. Salas anteriores não têm mercado.
  rules?: 11
  closed: number
  visits: number[]
  demand: Record<number, number>
  last: Settlement[]
}
type State = Pick<Game, 'lots' | 'players' | 'market'> & { round?: number }

export function createMarket(): Market {
  return { rules: 11, closed: 0, visits: [], demand: {}, last: [] }
}

// Só a parada confirmada conta. Abrir o trecho, voltar e consultar o orçamento não geram procura.
export function recordVisit(g: Game, i: number) {
  if (g.market && g.market.closed < g.round) g.market.visits.push(i)
}

// A ficha do percurso e o simulador incluem a parada prevista, sem registrá-la antes da confirmação.
export function onArrival<T extends Pick<Game, 'market' | 'round'>>(g: T, i: number): T {
  if (!g.market || g.market.closed >= g.round) return g
  return { ...g, market: { ...g.market, visits: [...g.market.visits, i] } }
}

const active = (lot: Lot) => !lot.mortgage && (lot.damage ?? 0) < 2
const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n))
export const demandIndex = (g: Pick<Game, 'market'>, i: number) => g.market?.demand[i] ?? 100

function operatingIncome(rules: Market['rules'], price: number, demand: number, lot?: Lot) {
  const upgrades = lot?.level ?? 0
  const condition = 1 - (lot?.damage ?? 0) / 2
  if (rules === 11) {
    // Em milésimos do preço original. A primeira estrela atende a procura habitual.
    // A capacidade extra só gera receita sobre a parcela que excede 105% de demanda.
    const base = 2 * (demand - 65)
    const extra = upgrades * Math.max(0, demand - 105)
    return Math.round((price * (base + extra) * condition) / 1000)
  }
  // Mantém a ordem de cálculo e o arredondamento da V10 nas salas já abertas.
  const capital = price * (1 + upgrades / 2)
  return Math.round((capital * Math.max(0, demand - 75) * condition) / 500)
}

// O aluguel usa o índice já publicado. Renda e variação patrimonial projetam o fechamento
// com as paradas e ofertas atuais, sem antecipar o destino de quem ainda não jogou.
export function marketQuote(g: State, i: number, lot = g.lots[i]) {
  const market = g.market
  const sector = sectors[i]
  const kind = kinds[sector]
  const demand = demandIndex(g, i)
  const current = { kind, demand, rentFactor: demand / 100 }
  if (!market || sector === undefined || market.closed === g.round) {
    return { ...current, nextDemand: demand, visits: 0, kindVisits: 0, rivals: 0, income: 0, appreciation: 0 }
  }

  const area = regionOf(i)
  let visits = 0, kindVisits = 0, rivals = 0, neighbors = 0
  for (const tile of market.visits) {
    if (regionOf(tile) === area) visits++
    if (sectors[tile] === sector) kindVisits++
  }
  for (const tile of addresses) {
    if (tile === i || regionOf(tile) !== area) continue
    const other = g.lots[tile]
    if (other && active(other)) {
      neighbors++
      if (sectors[tile] === sector) rivals++
    }
  }
  // Os ciclos são independentes do festival. Em um duelo, uma só parada não deve representar
  // metade de toda a procura possível da ilha e do ramo de atividade ao mesmo tempo.
  const round = g.round ?? market.closed + 1
  const cycle = [6, 0, -6, 0][(round + area) % 4] + [5, -5, 0][(round + sector) % 3]
  const traffic = (32 * visits + 24 * kindVisits) / Math.max(3, g.players.filter((p) => !p.out).length)
  // O comércio de outros ramos disputa uma parte limitada do público local. A concorrência
  // direta continua pesando mesmo com a ilha quase toda ocupada.
  const supply = 2 * Math.min(2, neighbors) + 8 * rivals
  const pressure = (demand - 100) / 4 + cycle + traffic - 10 - supply
  const shift = clamp(Math.round(pressure), 35)
  const nextDemand = 100 + shift
  const forecast = { ...current, nextDemand, visits, kindVisits, rivals }
  if (lot && !active(lot)) return { ...forecast, income: 0, appreciation: 0 }

  const price = board[i].price
  const income = operatingIncome(market.rules, price, nextDemand, lot)
  const prior = lot?.appreciation ?? 0
  const variation = Math.round(price * shift / 600)
  const appreciation = clamp(prior + variation, Math.round(price * 0.22)) - prior
  return { ...forecast, income, appreciation }
}

export function closeMarket(g: Game): string | undefined {
  const market = g.market
  if (!market || market.closed >= g.round) return
  const demand: Market['demand'] = {}
  const last: Settlement[] = []
  for (const i of addresses) {
    const lot = g.lots[i]
    const quote = marketQuote(g, i)
    demand[i] = quote.nextDemand
    if (!lot || !active(lot)) continue
    const owner = g.players.find((p) => p.id === lot.owner && !p.out)
    if (!owner) continue
    owner.cash += quote.income
    lot.appreciation = (lot.appreciation ?? 0) + quote.appreciation
    let result = last.find((r) => r.owner === owner.id)
    if (!result) {
      result = { owner: owner.id, income: 0, appreciation: 0 }
      last.push(result)
    }
    result.income += quote.income
    result.appreciation += quote.appreciation
  }
  g.market = { ...market, closed: g.round, visits: [], demand, last }
  // A ordem dá prioridade na escolha dos imóveis. Compensa uma só vez, sem afetar
  // o caixa da primeira jogada nem confundir o crédito com a renda das escrituras.
  if (market.rules === 11 && g.round === 1) {
    // Limite de R$ 300 por mesa. Cinco pessoas somam 10 posições e seis somam 15.
    const perPosition = g.players.length === 6 ? 20 : 30
    const credits: string[] = []
    for (const [position, player] of g.players.entries()) {
      if (player.out || !position) continue
      const amount = perPosition * position
      player.cash += amount
      credits.push(player.name + ' ' + money(amount))
    }
    if (credits.length) log(g, 'Crédito pela ordem de jogo · ' + credits.join(' · '))
  }
  if (!last.length) return
  const income = last.map((r) => g.players.find((p) => p.id === r.owner)!.name + ' ' + money(r.income))
  return 'Renda dos imóveis na rodada ' + g.round + ' · ' + income.join(' · ')
}
