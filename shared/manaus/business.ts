import { log, money, type Game, type Player, type Room } from '../game'
import { links, places } from './map'
import type { Place, Sector } from './model'
import { projectEffects } from './projects'

type CityEvent = {
  name: string
  detail: string
  flood: boolean
  rain: boolean
  lowWater?: boolean
  effects: Partial<Record<Sector, number>>
  zone?: 'centro' | 'arena' | 'torres' | 'aeroporto' | 'orla'
}

// Calendário público. A prévia, as rotas e o fechamento usam a mesma fase do rio.
const calendar: CityEvent[] = [
  {
    name: 'Festival no Centro Histórico',
    detail: 'O público do Teatro movimenta o Centro. Hotéis e passeios recebem mais visitantes.',
    flood: false, rain: false, zone: 'centro',
    effects: { hotelaria: 10, turismo: 10 },
  },
  {
    name: 'Chuvas de verão',
    detail: 'Os passeios perdem público e as entregas crescem. A chuva exige mais manutenção.',
    flood: false, rain: true,
    effects: { turismo: -20, comércio: -5, logística: 18, moradia: 10 },
  },
  {
    name: 'Cheia do Rio Negro',
    detail: 'Abrem os canais da cheia. Barcos, cargas e passeios ganham movimento mesmo com chuva.',
    flood: true, rain: true,
    effects: { transporte: 18, logística: 12, turismo: 18, moradia: -6 },
  },
  {
    name: 'Regata na Ponta Negra',
    detail: 'Os canais seguem abertos. A regata lota a orla e aquece a hotelaria.',
    flood: true, rain: false, zone: 'orla',
    effects: { turismo: 14, hotelaria: 14, comércio: 6 },
  },
  {
    name: 'Jogo na Arena',
    detail: 'A torcida procura transporte, comida e hospedagem no entorno da Arena.',
    flood: false, rain: false, zone: 'arena',
    effects: { transporte: 14, comércio: 12, hotelaria: 6 },
  },
  {
    name: 'Obras na Avenida das Torres',
    detail: 'Famílias buscam moradia perto do novo acesso. Os imóveis da avenida se valorizam.',
    flood: false, rain: false, zone: 'torres',
    effects: { moradia: 18, comércio: 6, transporte: -8 },
  },
  {
    name: 'Vazante',
    detail: 'Menos água nos canais reduz viagens de barco e encarece a operação dos portos.',
    flood: false, rain: false, lowWater: true,
    effects: { transporte: -16, logística: -16, turismo: -10, moradia: 8 },
  },
  {
    name: 'Carga aérea',
    detail: 'As encomendas movimentam o aeroporto. Aumenta a procura por depósitos e hotéis.',
    flood: false, rain: false, zone: 'aeroporto',
    effects: { logística: 18, hotelaria: 8, comércio: 8 },
  },
]

export function cityEvent(round: number): CityEvent {
  return calendar[(round - 1) % calendar.length]
}

// Receita e manutenção por mil reais de capital. Pressão e benefício em pontos por ciclo.
type Business = { revenue: number; upkeep: number; pressure: number; community: number; partners: Sector[] }
const sectors: Record<Sector, Business> = {
  comércio: { revenue: 125, upkeep: 32, pressure: 1, community: 3, partners: ['moradia', 'logística'] },
  moradia: { revenue: 96, upkeep: 23, pressure: 1, community: 4, partners: ['comércio', 'transporte'] },
  hotelaria: { revenue: 98, upkeep: 45, pressure: 2, community: 2, partners: ['turismo', 'transporte'] },
  turismo: { revenue: 121, upkeep: 48, pressure: 2, community: 2, partners: ['hotelaria', 'transporte'] },
  logística: { revenue: 104, upkeep: 44, pressure: 4, community: 1, partners: ['comércio', 'transporte'] },
  transporte: { revenue: 108, upkeep: 37, pressure: 2, community: 3, partners: ['logística', 'turismo'] },
}

type Assets = Pick<Game, 'lots' | 'players' | 'manaus'>
const priceOf = (place?: Place) => (!place?.protected && place?.sector && place.price) || 0
const extension = (price: number) => Math.round(price / 2)
export function appraisalManaus(g: Pick<Game, 'lots'>, tile: number) {
  const price = priceOf(places[tile])
  const lot = g.lots[tile]
  return price + extension(price) * (lot?.level ?? 0) + (lot?.appreciation ?? 0)
}

export function worthManaus(g: Assets, p: Player) {
  let total = p.cash - (p.debt ?? 0)
  for (const i of Object.keys(g.lots)) if (g.lots[+i].owner === p.id) total += appraisalManaus(g, +i)
  return total
}

// O entorno acompanha as vias do mapa. Não depende da escala usada para desenhar a cidade.
function surroundings(key: string) {
  const site = places.find((place) => place.key === key)!
  const area = new Set<number>([site.id])
  for (const link of links) {
    if (link.mode !== 'rua') continue
    if (link.a === site.id) area.add(link.b)
    if (link.b === site.id) area.add(link.a)
  }
  return area
}
const zones = {
  centro: surroundings('largo'),
  orla: surroundings('ponta-negra'),
  arena: surroundings('arena'),
  aeroporto: surroundings('aeroporto'),
  torres: new Set(links.filter((l) => l.name.includes('das Torres')).flatMap((l) => [l.a, l.b])),
}
for (const place of places) {
  if (place.district.startsWith('Centro')) zones.centro.add(place.id)
  if (place.district === 'Ponta Negra') zones.orla.add(place.id)
  if (place.key === 'torres') zones.torres.add(place.id)
}

const addresses = places.filter(priceOf)
const sectorSize: Partial<Record<Sector, number>> = {}
for (const { sector } of addresses) if (sector) sectorSize[sector] = (sectorSize[sector] ?? 0) + 1
const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n))

// Cada distrito habitável começa com cem moradores fictícios. Parques e trechos do rio
// sem empreendimento continuam sem moradia, mas seus projetos também beneficiam visitantes.
const districts = new Map(places.map(({ district, id }) => [district, id]))
const inhabited = new Set(addresses.map(({ district }) => district))
export function initialPopulation() {
  return Object.fromEntries(Array.from(districts.keys(), (name) => [name, inhabited.has(name) ? 100 : 0]))
}

function districtOutlook(g: Game | Room, tile: number) {
  const district = places[tile].district
  const effects = projectEffects(g, tile, true)
  const population = g.manaus?.population[district] ?? 0
  let balance = effects.environment + effects.community
  for (const place of addresses) {
    if (place.district !== district || !g.lots[place.id]) continue
    const business = sectors[place.sector!]
    balance += business.community - business.pressure
    if (place.sector === 'moradia') balance += g.lots[place.id].level
  }
  // Quanto mais longe do tamanho inicial, maior a pressão por espaço ou por ocupação.
  const change = balance - Math.trunc((population - 100) / 6)
  const nextPopulation = population ? Math.min(160, Math.max(60, population + change)) : 0
  return { population, nextPopulation }
}

/** A projeção mantém a posição das pessoas e os demais negócios como estão agora. */
export function quote(g: Game | Room, tile: number) {
  const place = places[tile]
  const price = priceOf(place)
  const sector = place.sector
  const { population, nextPopulation } = districtOutlook(g, tile)
  const effects = projectEffects(g, tile)
  const factors: string[] = []
  if (!price || !sector) {
    return {
      price: 0, upgrade: 0, upgradeExpected: 0, work: 70 + effects.income, sell: 0, salePercent: 0, value: 0,
      demand: 0, nextDemand: 0, revenue: 0, maintenance: 0, mitigation: 0,
      net: 0, expected: 0, competition: 0, synergy: 0, appreciation: 0, factors,
      population, nextPopulation, environment: effects.environment, community: effects.community,
      projectIncome: effects.income,
    }
  }

  const business = sectors[sector]
  const lot = g.lots[tile]
  const level = lot?.level ?? 0
  let competition = 0, synergy = 0
  for (const other of addresses) {
    if (other.id === tile || !g.lots[other.id]) continue
    if (other.sector === sector) competition++
    if (business.partners.includes(other.sector!)) synergy += other.district === place.district ? 6 : 3
  }
  synergy = Math.min(synergy, 15)
  const traffic = g.players.filter((p) => !p.out && places[p.pos].district === place.district).length
  const factor = (label: string, n: number) => {
    if (n) factors.push(label + (n > 0 ? ' +' : ' −') + Math.abs(n))
    return n
  }
  let base = 100
  base += factor('Movimento no bairro', Math.min(traffic, 3) * 4)
  // Há menos hotéis que lojas. A oferta pesa pela fração dos demais endereços do setor em operação.
  base += factor('Concorrência', -Math.round(22 * competition / Math.max(1, sectorSize[sector]! - 1)))
  base += factor('Rede de ' + business.partners.join(' e '), synergy)
  base += factor('Projetos no bairro', effects.demand)
  if (zones.aeroporto.has(tile) && (sector === 'hotelaria' || sector === 'logística'))
    base += factor('Proximidade do aeroporto', 7)
  else if (zones.orla.has(tile) && (sector === 'turismo' || sector === 'hotelaria'))
    base += factor('Ponta Negra', 6)
  if (sector === 'turismo' || sector === 'hotelaria') {
    const owner = lot?.owner ?? g.players[g.turn]?.id
    const discoveries = g.manaus?.journals[owner]?.discoveries.length ?? 0
    base += factor('Descobertas de quem investe', discoveries)
  }
  const local = (event: CityEvent) => event.zone && zones[event.zone].has(tile) ? 22 : 0
  const event = cityEvent(g.round)
  const next = cityEvent(g.round + 1)
  const limit = (n: number) => Math.max(60, Math.min(n, 160))
  const residents = (n: number) => Math.round((n - 100) / 3)
  const projection = base + factor('Moradores', residents(population))
    + factor('Setor', event.effects[sector] ?? 0) + factor('Evento local', local(event))
  const demand = limit(projection)
  factor('Limite de demanda', demand - projection)
  const nextDemand = limit(base + residents(nextPopulation) + (next.effects[sector] ?? 0) + local(next))
  const value = appraisalManaus(g, tile)
  const portCost = place.port && event.lowWater ? 8 : 0
  const operating = (upgrades: number) => {
    // Cada ampliação acrescenta 65% de capacidade e custa 50% do preço inicial.
    const capacity = price * (1 + 0.65 * upgrades)
    const capital = price + extension(price) * upgrades
    const environment = effects.environment - business.pressure - upgrades
    const community = effects.community + business.community + (sector === 'moradia' ? 2 : 1) * upgrades
    const mitigation = Math.max(0, -environment)
    // O atendimento básico independe do porte. A parcela variável depende do movimento do bairro.
    const revenue = 8 + Math.round(capacity * business.revenue * demand / 100_000) + effects.income
    const maintenance = Math.round(capital * (business.upkeep + portCost) / 1000) + mitigation + Number(event.rain)
    const net = revenue - maintenance
    return { revenue, maintenance, net, expected: net, mitigation, environment, community }
  }
  const upgradeExpected = level < 2 ? operating(level + 1).expected : 0
  // O prêmio exige duas ampliações prévias. Uma compra seguida de revenda sempre tem deságio.
  const salePercent = level === 2 && demand >= 130 ? 120 : 90
  const prior = lot?.appreciation ?? 0
  const development = zones.torres.has(tile) ? (event.zone === 'torres' ? 12 : 2) : 0
  const growth = Math.round(price * (demand - 100) / 800) + development
  const appreciation = clamp(prior + growth, Math.round(price * 0.22)) - prior
  return {
    price, upgrade: level < 2 ? extension(price) : 0, upgradeExpected, work: Math.round(36 + demand * 0.46),
    sell: Math.round(value * salePercent / 100), salePercent, value, demand, nextDemand, ...operating(level),
    competition, synergy, appreciation, factors, population, nextPopulation, projectIncome: effects.income,
  }
}

export function settle(g: Game) {
  for (const p of g.players) {
    let income = 0, growth = 0, cost = 0
    for (const { id } of addresses) {
      const lot = g.lots[id]
      if (lot?.owner !== p.id) continue
      const q = quote(g, id)
      income += q.net
      cost += q.maintenance
      growth += q.appreciation
      lot.appreciation = (lot.appreciation ?? 0) + q.appreciation
    }
    if (!cost) continue
    p.cash += income
    log(g, `${p.name} · Renda líquida ${money(income)} · Manutenção ${money(cost)} · Variação dos imóveis ${money(growth)}`)
  }
  g.manaus!.population = Object.fromEntries(
    Array.from(districts, ([district, id]) => [district, districtOutlook(g, id).nextPopulation]),
  )
}
