import { directions, exits, journeys, remaining, type Trip, type Way } from './routes'
import { adjustedSteps, attraction, toward, type Perks, type Special } from './attractions'
import { closeMarket, createMarket, demandIndex, recordVisit, type Market } from './market'
import { handleProposal, proposalsFor, pruneProposals, type Proposal, type ProposalAction } from './proposals'
import { changeDoor, chooseWork, performWork, quoteWork } from './venues'
import type { CityAction, Manaus } from './manaus/model'
import { legacyRank } from './manaus/projects'
import { automaticSteps, circuitRanking, moveCircuit, startingCoins, type Circuit } from './circuit'
import { drawCard, privateCircuit, type SpecialAction } from './specials'
import { expireSpecial, specialTurn } from './special-turn'
import type { Advance } from './circuit-events'
import {
  actManaus,
  appraisalManaus,
  expireManaus,
  newManaus,
  removeManaus,
  startManaus,
  worthManaus,
} from './manaus/economy'
import {
  residents,
  offersFor,
  interventions,
  openRoad,
  pendingTurn,
  createRace,
  solves,
  prize,
  taskReward,
  activityNames,
  itemCost,
  trade,
  affect,
  isShortcut,
  type StreetAction,
  type Mission,
  type Race,
  type Walk,
  type Report,
} from './neighborhood'
export const HOUR = 3_600_000
export const periods = [1, 12, 24, 72, 168]
export const lengths = [8, 12, 20]
export const colors = ['#e44135', '#1977d7', '#e7a00a', '#118a56', '#874ac6', '#e13f8f']
export const districts = [
  '#119e87',
  '#ee8751',
  '#488ddb',
  '#e15f7a',
  '#9a62ca',
  '#e9ad23',
  '#2aabba',
  '#73a536',
  '#068cb0',
  '#c86d34',
  '#ba4c9b',
  '#4d9a64',
]
const amountFormat = new Intl.NumberFormat('pt-BR')
export const money = (value: number) => 'R$ ' + amountFormat.format(value)
export const duration = (h: number) =>
  h === 1 ? '1 hora' : h < 24 ? h + ' horas' : h === 24 ? '1 dia' : h / 24 + ' dias'

export type Tile = {
  name: string
  short: string
  city: string
  price: number
  group: number
  kind: 'start' | 'event' | 'property' | 'bonus' | 'tax'
}
function place(name: string, short: string, city: string, price: number, group: number): Tile {
  return { name, short, city, price, group, kind: 'property' }
}
function special(name: string, short: string, kind: Tile['kind']): Tile {
  return { name, short, city: 'Brasil', price: 0, group: -1, kind }
}
export const board: Tile[] = [
  special('Ponto de partida', 'Partida', 'start'),
  place('Mercado Ver-o-Peso', 'Ver-o-Peso', 'Belém', 180, 0),
  place('Teatro Amazonas', 'Amazonas', 'Manaus', 220, 0),
  special('Festival de balões', 'Balão', 'event'),
  place('Farol da Barra', 'Farol', 'Salvador', 220, 1),
  place('Pelourinho', 'Pelourinho', 'Salvador', 260, 1),
  special('Festival de verão', 'Festival', 'bonus'),
  place('Marco Zero', 'Marco Zero', 'Recife', 240, 2),
  place('Praia de Ponta Negra', 'Ponta Negra', 'Natal', 280, 2),
  special('Ponte aérea', 'Avião', 'event'),
  place('Praça da Liberdade', 'Liberdade', 'Belo Horizonte', 280, 3),
  place('Igreja da Pampulha', 'Pampulha', 'Belo Horizonte', 320, 3),
  special('Taxa municipal', 'Taxa', 'tax'),
  place('Museu Oscar Niemeyer', 'MON', 'Curitiba', 300, 4),
  place('Jardim Botânico', 'Botânico', 'Curitiba', 340, 4),
  special('Voo panorâmico', 'Voo', 'event'),
  place('Catedral de Brasília', 'Catedral', 'Brasília', 320, 5),
  place('Ponte JK', 'Ponte JK', 'Brasília', 360, 5),
  special('Carnaval', 'Carnaval', 'bonus'),
  place('Edifício Copan', 'Copan', 'São Paulo', 360, 6),
  place('Avenida Paulista', 'Paulista', 'São Paulo', 400, 6),
  special('Regata da Bahia', 'Regata', 'event'),
  place('Arcos da Lapa', 'Lapa', 'Rio de Janeiro', 400, 7),
  place('Cristo Redentor', 'Cristo', 'Rio de Janeiro', 460, 7),
  place('Estação das Docas', 'Docas', 'Belém', 200, 8),
  special('Barco do Amazonas', 'Barco', 'event'),
  place('Forte do Presépio', 'Presépio', 'Belém', 240, 8),
  place('Casa dos Contos', 'Contos', 'Ouro Preto', 260, 9),
  special('Mina de ouro', 'Mina', 'event'),
  place('Praça Tiradentes', 'Tiradentes', 'Ouro Preto', 290, 9),
  place('Parque das Emas', 'Emas', 'Mineiros', 300, 10),
  special('Balão do Cerrado', 'Balão', 'event'),
  place('Chapada dos Veadeiros', 'Chapada', 'Alto Paraíso de Goiás', 340, 10),
  place('Museu do Café', 'Café', 'Santos', 350, 11),
  special('Festa da colheita', 'Colheita', 'event'),
  place('Estação da Luz', 'Luz', 'São Paulo', 390, 11),
]
export type Person = { id: string; name: string }
export type Rules = { reserve: number; buy: boolean; way?: Way; upgrade?: boolean }
export const defaults: Rules = { reserve: 300, buy: true }
export type Player = Person & {
  color: number
  avatar?: number
  cash: number
  pos: number
  laps?: number
  out: boolean
  debt?: number
  stamps?: number[]
  festivalVisit?: number
  perks?: Perks
  mission?: Mission
  completed?: number[]
}
export const avatarOf = (p: Pick<Player, 'color' | 'avatar'>) => p.avatar ?? p.color
export type Lot = { owner: string; level: number; damage?: number; mortgage?: number; appreciation?: number }
type TurnSummary = { round: number; cash: number; worth: number; logSeq: number }
export type Game = {
  code: string
  name: string
  admin: string
  hours: number
  rounds: number
  round: number
  status: 'lobby' | 'playing' | 'finished'
  players: Player[]
  rules: Record<string, Rules>
  blocked: string[]
  lots: Record<number, Lot>
  market?: Market
  manaus?: Manaus
  circuit?: Circuit
  proposals?: Proposal[]
  proposalSeq?: number
  proposalSends?: Record<string, number>
  turnSummaries?: Record<string, TurnSummary>
  turn: number
  walk?: Walk
  race?: Race
  report?: Report
  stage: 'explore' | 'challenge' | 'roll' | 'buy' | 'route' | 'manage' | 'rent' | 'advance'
  improved: boolean
  deadline: number | null
  last: Trip | null
  special?: Special
  log: string[]
  logSeq?: number
}
export type Action =
  | Advance
  | SpecialAction
  | { type: 'rollDie' }
  | CityAction
  | StreetAction
  | ProposalAction
  | { type: 'roll'; dice?: 1 | 2; free?: boolean }
  | { type: 'start' | 'buy' | 'pass' | 'pay' | 'default' }
  | { type: 'route'; way: Way }
  | { type: Operation; tile: number }
  | { type: 'kick'; target: string }
  | { type: 'avatar'; avatar: number }
  | { type: 'rules'; rules: Rules }
export type Room = Omit<Game, 'blocked' | 'rules' | 'proposalSeq' | 'proposalSends' | 'turnSummaries'> & {
  settings: Rules
  version: number
  proposalSent?: boolean
  lastTurn?: TurnSummary
}
export type Options = { name: string; hours: number; rounds: number; avatar?: number; world?: 'manaus' | 'circuit'; dice?: boolean; circuitSize?: 36 }
export class RuleError extends Error {}
export function check(test: unknown, message: string): asserts test {
  if (!test) throw new RuleError(message)
}
function random(n: number) {
  const limit = 4294967296 - 4294967296 % n
  let value
  do value = crypto.getRandomValues(new Uint32Array(1))[0]
  while (value >= limit)
  return value % n
}
export function log(g: Pick<Game, 'log' | 'logSeq'>, note: string) {
  g.logSeq = (g.logSeq ?? g.log.length) + 1
  g.log.unshift(note)
  g.log.length = Math.min(g.log.length, 80)
}
export function view(game: Game, id: string, version: number): Room {
  const { blocked, rules, proposalSeq, proposalSends, turnSummaries, ...room } = game
  const { reserve, buy, way, upgrade } = rules[id]
  if (game.circuit?.specials) room.circuit = privateCircuit(game, id)
  if (room.race && !room.race.closed) room.race = { ...room.race, serverTime: Date.now() }
  return {
    ...room,
    settings: { reserve, buy, way, upgrade },
    proposals: proposalsFor(game, id),
    proposalSent: proposalSends?.[id] === game.round,
    lastTurn: turnSummaries?.[id],
    logSeq: game.logSeq ?? game.log.length,
    version,
  }
}
export function create(code: string, admin: Person, options: Options): Game {
  check(options.world === undefined || options.world === 'manaus' || options.world === 'circuit', 'Mapa desconhecido.')
  check(periods.includes(options.hours), 'Confira o prazo por turno.')
  if (!options.world) check(lengths.includes(options.rounds), 'Confira o número de rodadas.')
  check(
    typeof options.name === 'string' && options.name.trim() && options.name.length <= 40,
    'Use de 1 a 40 caracteres no nome da sala.',
  )
  const game: Game = {
    code,
    name: options.name.trim(),
    admin: admin.id,
    hours: options.hours,
    rounds: options.world ? 0 : options.rounds,
    round: 1,
    status: 'lobby',
    players: [],
    rules: {},
    blocked: [],
    lots: {},
    ...(options.world === 'circuit'
      ? { circuit: {
          city: { players: {} },
          specials: { hands: {}, jammed: [], rides: [], notes: [] },
        } }
      : options.world === 'manaus'
        ? { manaus: newManaus() }
        : { market: createMarket() }),
    turn: 0,
    stage: options.world === 'circuit' ? 'advance' : options.world === 'manaus' ? 'explore' : 'roll',
    improved: false,
    deadline: null,
    last: null,
    log: [],
  }
  join(game, admin, options.avatar)
  return game
}
function checkedAvatar(avatar: number) {
  check(Number.isInteger(avatar) && avatar >= 0 && avatar <= 5, 'Escolha um dos seis personagens.')
  return avatar
}
export function join(g: Game, user: Person, avatar?: number) {
  if (g.players.some((p) => p.id === user.id)) return
  check(!g.blocked.includes(user.id), 'Você foi removido desta sala.')
  check(g.status === 'lobby', 'Esta partida já começou.')
  check(g.players.length < 6, 'A sala já tem seis jogadores.')
  const color = colors.findIndex((_, i) => !g.players.some((p) => p.color === i))
  const cash = g.circuit ? startingCoins : g.manaus ? 620 : 1800
  const player: Player = { id: user.id, name: user.name, cash, pos: 0, out: false, color }
  if (g.circuit) player.laps = 0
  if (avatar !== undefined) player.avatar = checkedAvatar(avatar)
  g.players.push(player)
  g.rules[user.id] = { ...defaults }
  log(g, user.name + ' entrou na sala.')
}
type Assets = Pick<Game, 'lots' | 'players' | 'market' | 'manaus' | 'circuit'>
export function holdings(g: Assets, id: string) {
  return Object.keys(g.lots)
    .map(Number)
    .filter((i) => g.lots[i].owner === id)
}
export function worth(g: Assets, p: Player) {
  if (g.manaus) return worthManaus(g, p)
  return p.cash - (p.debt ?? 0) + holdings(g, p.id).reduce((sum, i) => sum + value(g, i), 0)
}
export function ranking(g: Assets) {
  if (g.circuit) return circuitRanking(g)
  if (g.manaus) return [...g.players].sort((a, b) => legacyRank(g, b.id) - legacyRank(g, a.id))
  return [...g.players].sort(
    (a, b) => Number(a.out) - Number(b.out) || worth(g, b) - worth(g, a) || b.cash - a.cash,
  )
}
export const cost = (i: number) => board[i].price / 2
export const isCity = (g: Pick<Game, 'market'>) => g.market?.rules === 11
export const districtNames = ['Orla', 'Centro', 'Vila das Artes', 'Vale do Café']
export const islandNames = ['Baía das Cores', 'Costa do Sol', 'Ilha das Artes', 'Vale do Café']
export const regionOf = (i: number) => (i < 24 ? Math.floor(i / 6) : Math.floor((i - 24) / 3))
export const season = (round: number) => Math.ceil(round / 2)
export const festival = (round: number) => season(round) % 4
export function festivalPlace(g: Pick<Game, 'market' | 'round'>) {
  const area = festival(g.round)
  if (!isCity(g)) return 'em ' + islandNames[area]
  return (area === 0 || area === 2 ? 'na ' : 'no ') + districtNames[area]
}
export const festivalReward = 100
export const wonFestival = (p: Player, round: number) => p.festivalVisit === season(round)
export const repairCost = (i: number) => Math.round(board[i].price * 0.15)
export const shortcutFare = 43
export const municipalFee = 100
export const strollReward = 25
export const arrears = (amount: number, tile: number) => Math.round(amount * 1.2) + repairCost(tile)
export const stamps = (p: Player) => p.stamps ?? []
export function appraisal(g: Assets, i: number) {
  const lot = g.lots[i]
  return board[i].price + cost(i) * (lot?.level ?? 0)
}
export function value(g: Assets, i: number) {
  if (g.manaus) return appraisalManaus(g, i)
  const lot = g.lots[i]
  const adjusted = appraisal(g, i) + (lot?.appreciation ?? 0)
  return adjusted - repairCost(i) * (lot?.damage ?? 0) - (lot?.mortgage ?? 0)
}
export function tax(g: Assets, i: number) {
  return Math.round(appraisal(g, i) * 0.06)
}
export function bill(g: Assets, id: string) {
  return holdings(g, id).reduce((total, i) => total + tax(g, i), 0)
}
function taxStatement(g: Assets, p: Player) {
  const gross = bill(g, p.id)
  const credit = Math.min(gross, p.perks?.tax ?? 0)
  return { due: gross - credit, credit }
}
export const taxDue = (g: Assets, p: Player) => taxStatement(g, p).due
export function settleTax(g: Assets & Pick<Game, 'log' | 'logSeq' | 'round'>, p: Player) {
  const { due, credit } = taxStatement(g, p)
  if (credit && p.perks) {
    delete p.perks.tax
    log(g, p.name + ' abateu ' + money(credit) + ' do IPTU.')
  }
  if (due) {
    log(g, 'IPTU de ' + p.name + ' na rodada ' + g.round + ' · ' + money(due) + '.')
    pay(g, p, due)
  }
}
export function nextTaxRound(g: Pick<Game, 'round' | 'turn' | 'players'>, p: Player) {
  const pending = g.players.findIndex((o) => o.id === p.id) > g.turn
  if (pending && g.round >= 3 && g.round % 2 === 1) return g.round
  return g.round + (g.round % 2 === 0 ? 1 : 2)
}
// O nível salvo conta melhorias. A primeira estrela vem com a escritura.
export const maxStars = 3
export const stars = (lot?: Lot) => (lot ? Math.min(maxStars, 1 + lot.level) : 0)
export const starLabel = (lot: Lot) => (stars(lot) === 1 ? '1 estrela' : stars(lot) + ' estrelas')
// A prévia usa as mesmas regras da cobrança, inclusive quando a compra completa um par.
export function rent(g: Assets & { round?: number }, i: number, lot = g.lots[i]) {
  if (lot?.mortgage) return 0
  const pair =
    lot &&
    holdings(g, lot.owner).some(
      (j) =>
        j !== i && board[i].group === board[j].group && !g.lots[j].mortgage && (g.lots[j].damage ?? 0) < 2,
    )
  const season = g.round && festival(g.round) === regionOf(i) ? 1.25 : 1
  const base = board[i].price * 0.25 * (stars(lot) || 1) * (pair ? 1.5 : 1)
  const condition = 1 - (lot?.damage ?? 0) * 0.5
  return Math.round((base * season * demandIndex(g, i) * condition) / 100)
}
export type Operation = 'improve' | 'repair' | 'mortgage' | 'redeem'
export function operations(g: Assets, i: number) {
  const lot = g.lots[i]
  const choices: { type: Operation; label: string; price: number }[] = []
  if (!lot) return choices
  if (lot.mortgage) choices.push({ type: 'redeem', label: 'Quitar hipoteca', price: lot.mortgage })
  else {
    if (lot.damage) choices.push({ type: 'repair', label: 'Reparar dano', price: repairCost(i) })
    else if (stars(lot) < maxStars) {
      const discount = g.players.find((p) => p.id === lot.owner)?.perks?.discount ?? 0
      choices.push({ type: 'improve', label: 'Melhorar', price: Math.max(0, cost(i) - discount) })
    }
    choices.push({ type: 'mortgage', label: 'Hipotecar', price: -Math.round(value(g, i) / 2) })
  }
  return choices
}
export const redemption = (loan: number) => Math.round(loan * 1.1)
function manage(g: Game, p: Player, i: number, type: Operation) {
  const lot = g.lots[i]
  check(Number.isInteger(i) && lot?.owner === p.id, 'Este imóvel não é seu.')
  const op = operations(g, i).find((o) => o.type === type)
  check(op && p.cash >= op.price, 'Operação indisponível para este imóvel ou saldo.')
  p.cash -= op.price
  if (type === 'improve') lot.level++
  if (type === 'repair') lot.damage = (lot.damage ?? 1) - 1
  if (type === 'mortgage') lot.mortgage = redemption(-op.price)
  if (type === 'redeem') delete lot.mortgage
  const verb = {
    improve: 'melhorou',
    repair: 'reparou',
    mortgage: 'hipotecou',
    redeem: 'quitou a hipoteca de',
  }[type]
  const rating = type === 'improve' ? ' para ' + starLabel(lot) : ''
  log(g, p.name + ' ' + verb + ' ' + board[i].name + rating + ' por ' + money(Math.abs(op.price)) + '.')
  if (type === 'improve') {
    if (p.perks) delete p.perks.discount
    activate(g, p, i)
  }
}
function collectStamp(g: Pick<Game, 'log'>, p: Player, area = regionOf(p.pos)) {
  p.stamps ??= []
  if (p.stamps.includes(area)) return
  p.stamps.push(area)
  if (p.stamps.length === 4) {
    p.cash += 240
    log(g, p.name + ' completou o passaporte das quatro ilhas e ganhou R$ 240!')
  } else log(g, p.name + ' ganhou o carimbo de ' + islandNames[area] + '.')
}
export function rentDue(g: Assets & { round: number }, p: Player) {
  return Math.max(0, rent(g, p.pos) - (p.perks?.cover ?? 0))
}
export function protectedLot(g: Assets, i: number) {
  return !!g.players.find((p) => p.id === g.lots[i]?.owner)?.perks?.protection
}
export function defaultCost(g: Assets & { round: number }, p: Player) {
  return arrears(rentDue(g, p), p.pos) - (protectedLot(g, p.pos) ? repairCost(p.pos) : 0)
}
function settleRent(g: Game, p: Player, refuse: boolean, pick: (n: number) => number) {
  const i = p.pos,
    lot = g.lots[i],
    price = rent(g, i)
  const owner = g.players.find((q) => q.id === lot.owner)!
  const due = rentDue(g, p)
  const fee = defaultCost(g, p)
  if (!refuse || !due) check(p.cash >= due, 'Saldo insuficiente para pagar o aluguel.')
  if (p.perks) delete p.perks.cover
  if (owner.perks?.income) {
    const extra = owner.perks.income
    owner.cash += extra
    delete owner.perks.income
    log(g, owner.name + ' recebeu ' + money(extra) + ' de bilheteria.')
  }
  owner.cash += price
  if (!refuse || !due) {
    p.cash -= due
    log(
      g,
      p.name +
        ' pagou ' +
        money(due) +
        ' de aluguel para ' +
        owner.name +
        (price > due ? '. O farol cobriu ' + money(price - due) : '') +
        '.',
    )
    return
  }
  p.debt = (p.debt ?? 0) + fee
  if (owner.perks?.protection) {
    owner.perks.protection--
    log(
      g,
      'A muralha evitou o dano em ' +
        board[i].name +
        '. O seguro pagou o aluguel e ' +
        p.name +
        ' assumiu uma dívida de ' +
        money(fee) +
        '.',
    )
    return
  }
  lot.damage = (lot.damage ?? 0) + 1
  const [disaster, title] = (
    [
      ['flood', 'Alagamento'],
      ['slide', 'Deslizamento'],
      ['wind', 'Vendaval'],
    ] as const
  )[pick(3)]
  const detail =
    board[i].name +
    (lot.damage === 2 ? ' está sob interdição até o reparo.' : ' passou a render metade do aluguel.') +
    ' ' +
    p.name +
    ' assumiu uma dívida de ' +
    money(fee) +
    '. O seguro pagou ' +
    money(price) +
    ' a ' +
    owner.name +
    '.'
  g.last!.event = { disaster, title, detail }
  log(g, title + ' · ' + detail)
}
function finish(g: Game) {
  delete g.walk
  if (g.race) g.race.closed = true
  g.status = 'finished'
  g.deadline = null
  g.stage = 'roll'
  g.turn = 0
  const first = ranking(g)[0]
  log(g, `${first.name} venceu com ${money(worth(g, first))} em patrimônio!`)
}
function advance(g: Game, now: number, mode: 'played' | 'automatic' | 'removed' = 'played') {
  // Um período offline pode vencer vários turnos. O resumo parte da última jogada da pessoa.
  if (mode === 'played') {
    const p = g.players[g.turn]
    const summaries = (g.turnSummaries ??= {})
    summaries[p.id] = {
      round: g.round,
      cash: p.cash,
      worth: worth(g, p),
      logSeq: g.logSeq ?? g.log.length,
    }
  }
  delete g.walk
  if (g.race) g.race.closed = true
  if (g.players.filter((p) => !p.out).length <= 1) return finish(g)
  // A remoção de quem joga desloca o índice da próxima pessoa.
  let index = g.turn + (mode === 'removed' ? 0 : 1)
  while (true) {
    if (index >= g.players.length) {
      const summary = closeMarket(g)
      if (summary) log(g, summary)
      if (g.round >= g.rounds) return finish(g)
      g.round++
      index = 0
    }
    const next = g.players[index]
    if (!next.out) {
      if (g.round >= 3 && g.round % 2 === 1) {
        settleTax(g, next)
        if (next.out && g.players.filter((p) => !p.out).length <= 1) return finish(g)
      }
      if (!next.out) break
    }
    index++
  }
  g.turn = index
  g.stage = 'roll'
  g.improved = false
  g.deadline = now + g.hours * HOUR
}
function pay(g: Assets & Pick<Game, 'log' | 'logSeq'>, p: Player, amount: number) {
  const assets = holdings(g, p.id).sort((a, b) => value(g, a) - value(g, b))
  for (const i of assets) {
    if (p.cash >= amount) break
    // O desconto de venda incide no imóvel. A dívida com o banco não recebe desconto.
    const mortgage = g.lots[i].mortgage ?? 0
    const proceeds = Math.max(0, Math.round((value(g, i) + mortgage) / 2) - mortgage)
    p.cash += proceeds
    delete g.lots[i]
    log(
      g,
      mortgage
        ? 'O banco retomou ' + board[i].name + ' para encerrar a hipoteca de ' + p.name + '.'
        : `${p.name} vendeu ${board[i].name} por ${money(proceeds)} para quitar dívidas.`,
    )
  }
  const paid = Math.min(p.cash, amount)
  p.cash -= paid
  if (paid < amount) {
    p.out = true
    log(g, p.name + ' ficou sem recursos e saiu da disputa.')
  }
}
// A compra e toda nova estrela usam a mesma resolução, inclusive em turnos vencidos e na colheita.
function activate(g: Game, p: Player, i: number) {
  const level = g.lots[i].level
  const city = isCity(g)
  const { kind, title, amount: n, description } = attraction(i, level, city)
  const active = g.players.filter((q) => !q.out)
  const perks = (p.perks ??= {})
  const result: Special = {
    serial: (g.special?.serial ?? 0) + 1,
    tile: i,
    owner: p.id,
    level,
    detail: description,
  }
  const credit = (amount: number) => {
    p.cash += amount
    result.detail = p.name + ' recebeu ' + money(amount) + '.'
  }
  switch (kind) {
    case 'market':
      credit(city ? n : n * new Set([...stamps(p), regionOf(i)]).size)
      break
    case 'concert':
    case 'tram': {
      const moving =
        kind === 'concert'
          ? active
          : ranking(g)
              .filter((q) => !q.out && q !== p)
              .slice(0, 1)
      result.moves = moving
        .map((q) => {
          const from = q.pos
          const path = toward(from, i, n)
          q.pos = path.at(-1) ?? from
          return { id: q.id, from, path }
        })
        .filter((m) => m.path.length > 0)
      if (kind === 'concert') {
        const crowd = active.filter((q) => q.pos === i).length
        const count = result.moves.length
        const audience = count === 1 ? 'Uma pessoa se aproximou' : count + ' pessoas se aproximaram'
        result.detail = count
          ? audience + ' do teatro. ' + crowd + ' de ' + active.length + ' na plateia.'
          : 'Todos já estavam no teatro para o concerto.'
      } else if (moving[0]) {
        result.detail =
          moving[0].name +
          (result.moves.length
            ? ' seguiu de bondinho até ' + board[moving[0].pos].name + '.'
            : ' já estava nos Arcos da Lapa.')
      }
      break
    }
    case 'insurance':
      perks.cover = (perks.cover ?? 0) + n
      break
    case 'parade':
      for (const q of active) {
        const state = (q.perks ??= {})
        state.boost = (state.boost ?? 0) + n
      }
      break
    case 'lap':
    case 'express':
      perks.lap = (perks.lap ?? 0) + n
      if (kind === 'express' && !city) perks.passes = (perks.passes ?? 0) + 1
      break
    case 'coffee':
    case 'wind':
      if (kind === 'coffee') {
        delete perks.slow
        delete perks.checkpoint
      }
      perks.boost = (perks.boost ?? 0) + n
      break
    case 'tax':
      perks.tax = (perks.tax ?? 0) + n
      break
    case 'repair': {
      let repaired = 0
      for (const j of holdings(g, p.id).sort((a, b) => board[b].price - board[a].price)) {
        const lot = g.lots[j]
        const count = Math.min(lot.damage ?? 0, n - repaired)
        if (count) {
          lot.damage = lot.damage! - count
          repaired += count
        }
      }
      if (repaired) result.detail = 'A equipe reparou ' + repaired + (repaired === 1 ? ' dano.' : ' danos.')
      else credit(n * 20)
      break
    }
    case 'exhibit':
      perks.income = (perks.income ?? 0) + n
      break
    case 'gardens':
      credit(n * new Set(holdings(g, p.id).map(regionOf)).size)
      break
    case 'bells':
      for (const other of active) other.cash += other === p ? n * 2 : n
      break
    case 'flats':
      credit(n * Math.min(6, holdings(g, p.id).filter((j) => rent(g, j) > 0).length))
      break
    case 'sunday':
      perks.stroll = (perks.stroll ?? 0) + n
      break
    case 'view':
      p.cash += n
      perks.slow = true
      break
    case 'cargo':
      credit(n + 10 * active.filter((q) => q !== p && regionOf(q.pos) === regionOf(i)).length)
      break
    case 'fort':
      perks.protection = (perks.protection ?? 0) + n
      break
    case 'debt':
      if (p.debt) {
        const paid = Math.min(n, p.debt)
        p.debt -= paid
        result.detail = 'O tesouro abateu ' + money(paid) + ' da dívida de ' + p.name + '.'
      } else credit(Math.floor(n / 2))
      break
    case 'craft':
    case 'bridge':
      if (kind === 'bridge' && !city) perks.passes = (perks.passes ?? 0) + n
      else perks.discount = (perks.discount ?? 0) + n
      break
    case 'race':
      perks.minimum = Math.max(perks.minimum ?? 0, n)
      break
    case 'trail': {
      if (city) {
        perks.boost = (perks.boost ?? 0) + n
        break
      }
      const area = islandNames.findIndex((_, j) => !stamps(p).includes(j))
      if (area === -1) credit(n)
      else {
        collectStamp(g, p, area)
        result.detail =
          p.name +
          ' ganhou o carimbo de ' +
          islandNames[area] +
          (stamps(p).length === 4 ? ' e R$ 240 pelo passaporte completo.' : '.')
      }
      break
    }
    default: {
      const neverKind: never = kind
      throw new RuleError('Atração inválida ' + neverKind)
    }
  }
  g.special = result
  log(g, p.name + ' · ' + title + ' · ' + result.detail)
}
function sale(g: Game, buyer: Player) {
  const i = buyer.pos,
    amount = board[i].price
  check(amount > 0 && !g.lots[i] && buyer.cash >= amount, 'Compra indisponível.')
  buyer.cash -= amount
  g.lots[i] = { owner: buyer.id, level: 0 }
  log(g, buyer.name + ' comprou ' + board[i].name + ' por ' + money(amount) + '.')
  activate(g, buyer, i)
}
function decline(g: Game, p: Player) {
  log(g, p.name + ' deixou ' + board[p.pos].name + ' à venda.')
}
type JourneyState = Pick<Game, 'last' | 'log' | 'report' | 'round' | 'market'>
function visitRewards(g: JourneyState, p: Player) {
  const last = g.last!
  if (p.mission?.target === p.pos) {
    const { from } = p.mission
    p.cash += taskReward
    ;(p.completed ??= []).push(from)
    delete p.mission
    report(g, p, {
      personal: p.id,
      title: 'Missão concluída',
      detail: residents[from][3] + ' · +' + money(taskReward),
    })
  }
  if (isCity(g)) return
  collectStamp(g, p)
  // A visita conta no destino, depois de uma eventual viagem. Cada edição paga uma vez por pessoa.
  if (regionOf(p.pos) === festival(g.round) && !wonFestival(p, g.round)) {
    p.festivalVisit = season(g.round)
    p.cash += festivalReward
    last.prize = festivalReward
    log(
      g,
      p.name +
        ' visitou o festival ' +
        festivalPlace(g) +
        ' e ganhou ' +
        money(festivalReward) +
        '.',
    )
  }
}
// Antes do mercado, a taxa era exclusiva da visita direta à prefeitura.
function municipalCharge(g: Pick<Game, 'market'>, tile: number, direct: boolean) {
  return board[tile].kind === 'tax' && (direct || g.market) ? municipalFee : 0
}
// A prévia do orçamento simula a visita. Só a decisão final entra na demanda do mercado.
function confirmStop(g: Game, p: Player, direct: boolean) {
  visitRewards(g, p)
  recordVisit(g, p.pos)
  const fee = municipalCharge(g, p.pos, direct)
  if (fee) {
    const title = board[p.pos].name
    g.last!.event = { title, detail: 'Contribuição para as obras da cidade.', amount: -fee }
    log(g, title + ' · ' + p.name + ' · − ' + money(fee))
    pay(g, p, fee)
  }
}
function arrive(g: Game, p: Player, pick: (n: number) => number) {
  const last = g.last!
  const journey = journeys[p.pos]
  if (journey) {
    last.travel = p.pos
    last.event = { title: board[p.pos].name, detail: journey.story }
    p.pos = journey.to
    log(g, board[last.travel].name + ' · ' + p.name + ' viajou até ' + board[p.pos].name + '.')
  }
  confirmStop(g, p, true)
  const t = board[p.pos],
    lot = g.lots[p.pos]
  if (t.kind === 'property') {
    if (!lot) {
      if (p.cash >= t.price) g.stage = 'buy'
      else decline(g, p)
    } else if (lot.owner === p.id) g.stage = 'manage'
    else if (rent(g, p.pos) > 0) g.stage = 'rent'
    else log(g, t.name + ' está ' + (lot.mortgage ? 'com hipoteca' : 'em interdição') + '. Não há aluguel.')
    return
  }
  if (t.kind === 'start' || t.kind === 'tax') return
  let upgraded: number | undefined
  let amount = 150
  let detail = 'A temporada de festas lotou as pousadas!'
  if (p.pos === 28) {
    amount = [-80, 120, 280][pick(3)]
    detail = amount < 0 ? 'O passeio na mina exigiu reparos.' : 'Você encontrou uma pepita na mina!'
  } else if (p.pos === 34) {
    const asset = holdings(g, p.id)
      .filter((i) => stars(g.lots[i]) < maxStars && !g.lots[i].damage && !g.lots[i].mortgage)
      .sort((a, b) => cost(b) - cost(a))[0]
    if (asset !== undefined) {
      g.lots[asset].level++
      upgraded = asset
      amount = 0
      detail =
        board[asset].name + ' ganhou uma melhoria gratuita e agora tem ' + starLabel(g.lots[asset]) + '!'
    } else {
      amount = 180
      detail = 'A venda da safra rendeu um bônus.'
    }
  }
  last.event = { title: t.name, detail, amount }
  log(
    g,
    t.name +
      ' · ' +
      p.name +
      ' · ' +
      (amount ? (amount > 0 ? '+' : '−') + ' ' + money(Math.abs(amount)) : detail),
  )
  if (amount < 0) pay(g, p, -amount)
  else p.cash += amount
  if (upgraded !== undefined) {
    activate(g, p, upgraded)
    const { title } = attraction(upgraded, g.lots[upgraded].level, isCity(g))
    last.event.detail += ' ' + title + ' · ' + g.special!.detail
  }
}
function followStreet(g: JourneyState, p: Player, to: number) {
  const shortcut = isShortcut(p.pos, to)
  if (shortcut && p.perks?.passes) {
    p.perks.passes--
    log(g, p.name + ' usou um passe e pegou o atalho grátis.')
  } else if (shortcut) {
    const paid = Math.min(shortcutFare, p.cash)
    p.cash -= paid
    if (paid < shortcutFare) p.debt = (p.debt ?? 0) + shortcutFare - paid
    log(g, p.name + ' usou o atalho por ' + money(shortcutFare) + '.')
  }
  p.pos = to
  g.last!.path!.push(to)
  if (p.pos === 0) {
    const bonus = 300 + (p.perks?.lap ?? 0)
    if (p.perks) delete p.perks.lap
    const debit = Math.min(bonus, p.debt ?? 0)
    p.cash += bonus - debit
    p.debt = (p.debt ?? 0) - debit
    log(
      g,
      p.name +
        ' completou uma volta e recebeu ' +
        money(bonus - debit) +
        (debit ? ' após descontar ' + money(debit) + ' da dívida.' : '.'),
    )
  }
}
// Uma ação percorre apenas o trecho já decidido. Nenhum destino futuro fica no estado.
function walk(g: Game, p: Player, pick: (n: number) => number, choice?: Way) {
  const last = g.last!
  last.path ??= []
  g.stage = 'roll'
  while (remaining(last) > 0) {
    const next = exits(p.pos)
    if (next.length > 1 && choice === undefined) {
      g.stage = 'route'
      log(g, p.name + ' chegou a uma bifurcação. A próxima direção ainda está em aberto.')
      return
    }
    followStreet(g, p, next[choice ?? 0])
    choice = undefined
  }
  log(g, p.name + ' chegou a ' + board[p.pos].name + '.')
  arrive(g, p, pick)
}
function roll(g: Game, p: Player, pick: (n: number) => number, count = 2, free = false) {
  check(count === 1 || count === 2, 'Escolha um ou dois dados.')
  const dice = Array.from({ length: count }, () => pick(6) + 1)
  if (count === 1) {
    const bonus = strollReward + (p.perks?.stroll ?? 0)
    if (p.perks) delete p.perks.stroll
    p.cash += bonus
    log(g, p.name + ' ganhou ' + money(bonus) + ' no passeio.')
  }
  const raw = dice.reduce((a, b) => a + b, 0)
  const steps = adjustedSteps(raw, p.perks)
  const modifier = p.perks?.checkpoint
    ? 'Batida policial'
    : p.perks?.slow
      ? 'Vista do Corcovado'
      : p.perks?.delay
        ? 'Atraso na barraca'
        : steps !== raw
          ? 'Passos extras'
          : undefined
  if (p.perks) delete p.perks.delay
  if (p.perks?.slow || p.perks?.checkpoint) {
    delete p.perks.slow
    delete p.perks.checkpoint
  } else if (p.perks) {
    delete p.perks.boost
    delete p.perks.minimum
  }
  g.last = { id: p.id, dice, steps, modifier, free, from: p.pos, n: (g.last?.n ?? 0) + 1, path: [] }
  log(
    g,
    p.name +
      ' tirou ' +
      raw +
      (count === 1 ? ' no dado' : ' nos dados') +
      (modifier ? ' · ' + modifier + ' · ' + steps + (steps === 1 ? ' passo' : ' passos') : '') +
      '.',
  )
  if (free) unlock(g, p)
  else walk(g, p, pick)
}
function unlock(g: Game, p: Player, way?: Way) {
  const walk = openRoad(g.last!, g.walk?.tiles ?? [], way)
  if (!walk.tiles.length) {
    g.stage = 'route'
    log(g, p.name + ' chegou à bifurcação. Escolha a direção para liberar as casas.')
    return
  }
  g.walk = walk
  p.pos = walk.tiles[walk.index]
  g.stage = 'explore'
  log(g, p.name + ' pode explorar ' + walk.tiles.length + (walk.tiles.length === 1 ? ' casa.' : ' casas.'))
}
function commitWalk(g: Game, p: Player) {
  const { tiles, index } = g.walk!
  const last = g.last!
  delete g.walk
  g.stage = 'roll'
  p.pos = last.from
  last.path = []
  for (const to of tiles.slice(0, index + 1)) followStreet(g, p, to)
  log(g, p.name + ' parou em ' + board[p.pos].name + '.')
}
// Simula o mesmo percurso e os mesmos créditos numa cópia só dos dados que a parada altera.
export function travelBudget(g: Room | Game, travel = false) {
  const player = g.players[g.turn],
    walk = g.walk,
    last = g.last
  const sold: number[] = []
  if (!walk || !last)
    return {
      cash: player.cash,
      debt: player.debt ?? 0,
      fees: 0,
      passes: 0,
      lap: false,
      lapCredit: 0,
      bonus: 0,
      municipal: 0,
      shortfall: 0,
      sold,
      out: player.out,
    }
  const p = {
    ...player,
    pos: last.from,
    perks: { ...player.perks },
    stamps: [...(player.stamps ?? [])],
    completed: [...(player.completed ?? [])],
  }
  const preview: JourneyState = { last: { ...last, path: [] }, log: [], round: g.round, market: g.market }
  let count = 0,
    lapCredit = 0
  for (const to of walk.tiles.slice(0, walk.index + 1)) {
    if (isShortcut(p.pos, to)) count++
    const prior = p.cash
    followStreet(preview, p, to)
    if (to === 0) lapCredit += p.cash - prior
  }
  const passes = Math.min(count, player.perks?.passes ?? 0)
  const fees = shortcutFare * (count - passes)
  const lap = preview.last!.path!.includes(0)
  if (travel && journeys[p.pos]) p.pos = journeys[p.pos].to
  const before = p.cash
  visitRewards(preview, p)
  const bonus = p.cash - before
  const municipal = municipalCharge(g, p.pos, travel)
  const shortfall = Math.max(0, municipal - p.cash)
  if (shortfall) {
    const lots = { ...g.lots }
    pay({ lots, players: g.players, log: [] }, p, municipal)
    for (const tile of holdings(g, p.id)) if (!lots[tile]) sold.push(tile)
  } else p.cash -= municipal
  return {
    cash: p.cash,
    debt: p.debt ?? 0,
    fees,
    passes,
    lap,
    lapCredit,
    bonus,
    municipal,
    shortfall,
    sold,
    out: p.out,
  }
}
function report(g: JourneyState, p: Player, result: Omit<Report, 'turn'>) {
  g.report = { ...result, turn: g.last!.n }
  log(g, p.name + ' · ' + result.title + ' · ' + result.detail)
}
function resolveRace(g: Game, now: number, winner?: Player) {
  const race = g.race!
  race.closed = true
  if (winner) {
    race.winner = winner.id
    winner.cash += prize
  }
  const host = g.players[g.turn]
  report(g, host, {
    title: activityNames[race.kind],
    detail: winner
      ? winner.name + ' resolveu primeiro e ganhou ' + money(prize) + '.'
      : 'O tempo acabou sem uma solução.',
  })
  if (owesRent(g, host)) {
    g.stage = 'rent'
    // Se o desafio passou do prazo, a próxima vez começa após o resultado e o acerto.
    if (g.deadline !== null && g.deadline < now) g.deadline = now
  } else advance(g, now, winner === host ? 'played' : 'automatic')
}
function owesRent(g: Game, p: Player) {
  const lot = g.lots[p.pos]
  return !!lot && lot.owner !== p.id && rent(g, p.pos) > 0
}
function visit(
  g: Game,
  p: Player,
  action: Extract<StreetAction, { type: 'visit' }>,
  now: number,
  pick: (n: number) => number,
) {
  const i = p.pos,
    lot = g.lots[i]
  const { mode, option = -1 } = action
  const city = isCity(g)
  const [name, , kind, quest, target] = residents[i]
  const { cash: funds, shortfall } = travelBudget(g)
  check(mode === 'enter' || !shortfall, 'O saldo deve cobrir a taxa municipal antes da atividade.')
  const work = mode === 'work' ? quoteWork(g.walk!, option, city) : undefined
  if (mode === 'buy')
    check(!lot && board[i].price > 0 && funds >= board[i].price, 'Saldo insuficiente ou imóvel indisponível.')
  else if (mode === 'work') check(work && funds >= work.cost, 'Confira a atividade e o saldo disponível.')
  else if (mode === 'pass') check(!lot && board[i].price > 0, 'Esta casa não está à venda.')
  else if (mode === 'mission')
    check(!p.mission && !p.completed?.includes(i), 'Conclua sua missão atual ou procure outro morador.')
  else if (mode === 'race') check(kind === 'notes' || kind === 'sums', 'Não há desafio nesta casa.')
  else if (mode === 'deal') {
    check(
      kind === 'market' && Number.isInteger(option) && offersFor(city)[option] && funds >= itemCost,
      'Oferta ou saldo indisponível.',
    )
  } else if (mode === 'event') {
    check(
      kind === 'square' &&
        Number.isInteger(option) &&
        interventions[option] &&
        funds >= interventions[option].price,
      'Evento ou saldo indisponível.',
    )
    check(
      option !== 0 || Object.values(g.lots).some((l) => (l.damage ?? 0) < 2),
      'Não há imóveis disponíveis para o sorteio.',
    )
  } else check(mode === 'enter', 'Escolha uma interação disponível.')
  commitWalk(g, p)
  if (mode === 'enter' || mode === 'buy' || mode === 'pass') {
    arrive(g, p, pick)
    if (mode === 'enter' && g.stage !== 'roll') return
    if (mode === 'buy') sale(g, p)
    if (mode === 'pass' && g.stage === 'buy') decline(g, p)
  } else {
    confirmStop(g, p, false)
    if (work) report(g, p, { ...performWork(p, work), personal: p.id })
    else if (mode === 'mission') {
      p.mission = { from: i, target }
      report(g, p, {
        personal: p.id,
        title: quest,
        detail:
          name + ' pediu uma visita a ' + board[target].name + '. Recompensa de ' + money(taskReward) + '.',
      })
    } else if (mode === 'race' && (kind === 'notes' || kind === 'sums')) {
      g.race = createRace(g.last!.n, p.id, kind, now, pick, g.code === 'treino')
      g.stage = 'challenge'
      log(g, activityNames[kind] + ' · A primeira solução válida vale ' + money(prize) + '.')
      return
    } else if (mode === 'deal') report(g, p, { ...trade(p, option, pick, city), personal: p.id })
    else {
      const list = ranking(g).filter((q) => !q.out)
      p.cash -= interventions[option].price
      const result = affect(g, list, option, pick)
      if (result.tile !== undefined) result.detail = board[result.tile].name + ' · ' + result.detail
      report(g, p, result)
    }
    if (owesRent(g, p)) {
      g.stage = 'rent'
      return
    }
  }
  advance(g, now)
}
export function act(g: Game, id: string, action: Action, now: number, pick = random) {
  applyAction(g, id, action, now, pick)
  pruneProposals(g)
}
function applyAction(g: Game, id: string, action: Action, now: number, pick: (n: number) => number) {
  check(g.status !== 'finished', 'A partida terminou.')
  const member = g.players.find((p) => p.id === id)
  check(member, 'Você não participa desta sala.')
  if (action.type === 'avatar') {
    check(g.status === 'lobby', 'Escolha o personagem antes de iniciar a partida.')
    member.avatar = checkedAvatar(action.avatar)
    return
  }
  if (g.circuit && action.type !== 'start' && action.type !== 'kick') {
    check(g.status === 'playing' && g.players[g.turn].id === id, 'Aguarde a sua vez.')
    check(g.deadline !== null && now < g.deadline, 'O prazo deste turno terminou.')
    if (g.circuit.specials) return specialTurn(g, action, now, pick)
    const city = g.circuit.city
    if (action.type === 'rollDie') {
      check(city?.die === 0 && Object.keys(action).length === 1, 'O dado não está disponível.')
      city.die = pick(6) + 1
      return
    }
    const allowed = city ? ['type', 'steps', 'power', 'target'] : ['type', 'steps']
    if (city?.die !== undefined) allowed.push('shift')
    check(action.type === 'advance' && Object.keys(action).every((key) => allowed.includes(key)),
      'Confira a jogada.')
    return moveCircuit(g, action, now, pick)
  }
  check(action.type !== 'destination' && action.type !== 'keepCard' && action.type !== 'throw' && action.type !== 'playCard' && action.type !== 'takeCard' && action.type !== 'endTurn',
    'Ação indisponível.')
  check(action.type !== 'rollDie', 'O dado não está disponível.')
  if (action.type === 'propose' || action.type === 'respond') return handleProposal(g, id, action, now)
  if (action.type === 'rules') {
    const r = action.rules
    check(
      r &&
        Number.isInteger(r.reserve) &&
        r.reserve >= 0 &&
        r.reserve <= 10000 &&
        typeof r.buy === 'boolean' &&
        (r.upgrade === undefined || typeof r.upgrade === 'boolean') &&
        (r.way === undefined || r.way === 0 || r.way === 1),
      'Confira as regras automáticas.',
    )
    g.rules[id] = { reserve: r.reserve, buy: r.buy, way: r.way ?? 0, upgrade: r.upgrade ?? false }
    return
  }
  if (action.type === 'kick') {
    check(g.admin === id && id !== action.target, 'Só quem criou a sala pode remover outros jogadores.')
    check(!g.circuit || g.status === 'lobby', 'Só é possível remover alguém antes da partida.')
    const i = g.players.findIndex((p) => p.id === action.target)
    check(i >= 0, 'Jogador ausente.')
    const creditor = g.stage === 'rent' && g.lots[g.players[g.turn].pos]?.owner === action.target
    const [removed] = g.players.splice(i, 1)
    g.blocked.push(removed.id)
    delete g.rules[removed.id]
    if (g.turnSummaries) delete g.turnSummaries[removed.id]
    if (g.proposalSends) delete g.proposalSends[removed.id]
    for (const j of holdings(g, removed.id)) delete g.lots[j]
    log(g, removed.name + ' foi removido da sala.')
    if (g.manaus) return removeManaus(g, i, now, pick)
    if (g.status === 'playing') {
      if (i === g.turn || g.players.filter((p) => !p.out).length <= 1) advance(g, now, 'removed')
      else {
        if (i < g.turn) g.turn--
        if (creditor) advance(g, now, 'automatic')
      }
    }
    return
  }
  if (action.type === 'start') {
    check(g.status === 'lobby' && id === g.admin, 'Só quem criou a sala pode iniciar a partida.')
    check(g.players.length >= 2, 'Convide pelo menos mais uma pessoa.')
    g.status = 'playing'
    const city = g.circuit?.city
    if (g.circuit?.specials && city) for (const p of g.players) {
      g.circuit.specials.hands[p.id] = [drawCard(g.round, pick)]
      city.players[p.id] = { hand: [] }
    }
    if (city?.die !== undefined) for (const p of g.players) city.players[p.id] = { hand: ['paddle'] }
    g.deadline = now + g.hours * HOUR
    const balance = g.circuit ? startingCoins + ' moedas' : money(g.players[0].cash)
    log(g, 'Partida iniciada. Cada jogador recebeu ' + balance + (g.circuit?.specials ? ' e uma carta especial.' : '.'))
    if (g.manaus) startManaus(g)
    return
  }
  if (g.manaus) return actManaus(g, id, action, now, pick)
  if (action.type === 'solve' || action.type === 'raceEnd') {
    const race = g.race,
      who = g.players.find((q) => q.id === id)
    check(
      g.status === 'playing' && g.stage === 'challenge' && who && !who.out && race && !race.closed,
      'Este desafio já terminou.',
    )
    if (action.type === 'raceEnd') {
      check(g.code === 'treino' && race.botTime && now >= race.botTime, 'O desafio ainda está aberto.')
      resolveRace(g, now, now < race.ends ? g.players.find((q) => !q.out && q.id !== id) : undefined)
    } else {
      check(
        now >= race.starts &&
          now < race.ends &&
          action.roundId === race.id &&
          (!race.botTime || now < race.botTime),
        'Fora do prazo deste desafio.',
      )
      check(solves(race, action.answer), 'Solução incorreta. Tente outra vez.')
      resolveRace(g, now, who)
    }
    if (g.deadline !== null && g.deadline <= now) expire(g, now, pick)
    return
  }
  const p = g.players[g.turn]
  check(g.status === 'playing' && id === p.id, 'Aguarde a sua vez.')
  check(g.deadline && now < g.deadline, 'O prazo deste turno terminou.')
  if (g.stage === 'explore' && g.walk && g.last) {
    const w = g.walk
    if (action.type === 'step' || action.type === 'extend')
      check(!w.inside, 'Saia do estabelecimento antes de continuar o passeio.')
    if (action.type === 'step') {
      check(
        Number.isInteger(action.index) && action.index >= 0 && action.index < w.tiles.length,
        'Casa fora do alcance.',
      )
      w.index = action.index
      p.pos = w.tiles[w.index]
    } else if (action.type === 'extend') {
      check(
        (action.way === 0 || action.way === 1) && pendingTurn(w, g.last),
        'Não há mais bifurcações neste trecho.',
      )
      unlock(g, p, action.way)
    } else if (action.type === 'door') {
      check(
        action.tile === p.pos && changeDoor(w, action.tile, action.enter, g.last.n),
        'Confira a entrada ou a saída deste estabelecimento.',
      )
    } else if (action.type === 'choose') {
      check(
        action.tile === p.pos && chooseWork(w, action.tile, action.option),
        'Esta escolha não está disponível aqui.',
      )
    } else if (action.type === 'visit') visit(g, p, action, now, pick)
    else throw new RuleError('Escolha uma casa liberada.')
    return
  }
  if (
    action.type === 'improve' ||
    action.type === 'repair' ||
    action.type === 'mortgage' ||
    action.type === 'redeem'
  ) {
    const ownVisit = g.stage === 'manage' && action.tile === p.pos
    check(
      ownVisit || (g.stage === 'roll' && !g.improved),
      'Aguarde a próxima oportunidade de administrar o imóvel.',
    )
    manage(g, p, action.tile, action.type)
    if (ownVisit) advance(g, now)
    else g.improved = true
    return
  }
  if (action.type === 'roll' && g.stage === 'roll') {
    roll(g, p, pick, action.dice, action.free === true)
    if ((g.stage as Game['stage']) !== 'roll') return
  } else if (action.type === 'route' && g.stage === 'route' && g.last) {
    check(
      (action.way === 0 || action.way === 1) && exits(p.pos).length === 2 && remaining(g.last) > 0,
      'Escolha uma direção disponível.',
    )
    log(g, p.name + ' seguiu à ' + directions[action.way].toLowerCase() + '.')
    if (g.last.free) unlock(g, p, action.way)
    else walk(g, p, pick, action.way)
    if ((g.stage as Game['stage']) !== 'roll') return
  } else if (g.stage === 'buy' && (action.type === 'buy' || action.type === 'pass')) {
    if (action.type === 'buy') sale(g, p)
    else decline(g, p)
  } else if (g.stage === 'rent' && (action.type === 'pay' || action.type === 'default')) {
    settleRent(g, p, action.type === 'default', pick)
  } else if (g.stage === 'manage' && action.type === 'pass') {
    log(g, p.name + ' manteve ' + board[p.pos].name + ' como está.')
  } else throw new RuleError('Essa ação não está disponível neste momento.')
  advance(g, now)
}
export function expire(g: Game, now: number, pick = random) {
  if (g.manaus) return expireManaus(g, now, pick)
  let turns = 0
  if (g.status === 'playing' && g.stage === 'challenge' && g.race && !g.race.closed && g.race.ends <= now) {
    resolveRace(g, g.race.ends)
    pruneProposals(g)
    turns++
  }
  while (g.status === 'playing' && g.deadline !== null && g.deadline <= now) {
    const deadline = g.deadline
    if (g.circuit?.specials) {
      expireSpecial(g, deadline, pick)
      turns++
      continue
    }
    if (g.circuit) {
      const city = g.circuit.city
      if (city?.die === 0) city.die = 1 + pick(6)
      moveCircuit(g, { type: 'advance', steps: city?.die ?? automaticSteps }, deadline, pick, true)
      turns++
      continue
    }
    const p = g.players[g.turn],
      rule = g.rules[p.id]
    if (g.stage === 'challenge' && g.race && !g.race.closed) break
    log(g, 'Prazo encerrado. Jogada automática de ' + p.name + '.')
    if (g.stage === 'explore' && g.walk) {
      commitWalk(g, p)
      arrive(g, p, pick)
    } else if (g.stage === 'roll') roll(g, p, pick)
    while (g.stage === 'route' && g.last) walk(g, p, pick, rule.way ?? 0)
    if (g.stage === 'buy') {
      const price = board[p.pos].price
      if (rule.buy && p.cash - price >= rule.reserve) sale(g, p)
      else decline(g, p)
    } else if (g.stage === 'rent') settleRent(g, p, p.cash < rentDue(g, p), pick)
    else if (g.stage === 'manage' && rule.upgrade) {
      const op = operations(g, p.pos).find((o) => o.type === 'repair' || o.type === 'improve')
      if (op && p.cash - op.price >= rule.reserve) manage(g, p, p.pos, op.type)
    }
    advance(g, deadline, 'automatic')
    pruneProposals(g)
    turns++
  }
  return turns
}
