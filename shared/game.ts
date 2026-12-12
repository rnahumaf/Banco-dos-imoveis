import { journeys, options, type Route, type Trip, type Way } from './routes'
export const HOUR = 3_600_000
export const periods = [1, 12, 24, 72, 168]
export const lengths = [8, 12, 20]
export const bids = [0, 60, 80, 100, 120, 150]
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
export const money = (value: number) => 'R$ ' + value.toLocaleString('pt-BR')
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
  place('Pão de Açúcar', 'Pão de Açúcar', 'Rio de Janeiro', 460, 7),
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
export type Rules = { bid: number; reserve: number; buy: boolean; way?: Way }
export const defaults: Rules = { bid: 80, reserve: 300, buy: true }
export type Player = Person & { color: number; cash: number; pos: number; out: boolean }
export type Lot = { owner: string; level: number }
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
  turn: number
  stage: 'roll' | 'buy' | 'route'
  improved: boolean
  deadline: number | null
  last: Trip | null
  log: string[]
}
export type Action =
  | { type: 'start' | 'roll' | 'buy' | 'pass' }
  | { type: 'route'; way: Way }
  | { type: 'improve'; tile: number }
  | { type: 'kick'; target: string }
  | { type: 'rules'; rules: Rules }
export type Room = Omit<Game, 'blocked' | 'rules'> & { settings: Rules; version: number }
export type Options = { name: string; hours: number; rounds: number }
export class RuleError extends Error {}
export function check(test: unknown, message: string): asserts test {
  if (!test) throw new RuleError(message)
}
function random(n: number) {
  return Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296) * n)
}
function log(g: Game, note: string) {
  g.log.unshift(note)
  g.log.length = Math.min(g.log.length, 80)
}
export function view(game: Game, id: string, version: number): Room {
  const { blocked, rules, ...room } = game
  return { ...room, settings: rules[id], version }
}
export function create(code: string, admin: Person, options: Options): Game {
  check(periods.includes(options.hours) && lengths.includes(options.rounds), 'Confira o prazo e as rodadas.')
  check(
    typeof options.name === 'string' && options.name.trim() && options.name.length <= 40,
    'Use de 1 a 40 caracteres no nome da sala.',
  )
  const game: Game = {
    code,
    name: options.name.trim(),
    admin: admin.id,
    hours: options.hours,
    rounds: options.rounds,
    round: 1,
    status: 'lobby',
    players: [],
    rules: {},
    blocked: [],
    lots: {},
    turn: 0,
    stage: 'roll',
    improved: false,
    deadline: null,
    last: null,
    log: [],
  }
  join(game, admin)
  return game
}
export function join(g: Game, user: Person) {
  if (g.players.some((p) => p.id === user.id)) return
  check(!g.blocked.includes(user.id), 'Você foi removido desta sala.')
  check(g.status === 'lobby', 'Esta partida já começou.')
  check(g.players.length < 6, 'A sala já tem seis jogadores.')
  const color = colors.findIndex((_, i) => !g.players.some((p) => p.color === i))
  g.players.push({ id: user.id, name: user.name, cash: 1800, pos: 0, out: false, color })
  g.rules[user.id] = { ...defaults }
  log(g, user.name + ' entrou na sala.')
}
type Assets = Pick<Game, 'lots' | 'players'>
export function holdings(g: Assets, id: string) {
  return Object.keys(g.lots)
    .map(Number)
    .filter((i) => g.lots[i].owner === id)
}
export function worth(g: Assets, p: Player) {
  return p.cash + holdings(g, p.id).reduce((sum, i) => sum + value(g, i), 0)
}
export function ranking(g: Assets) {
  return [...g.players].sort(
    (a, b) => Number(a.out) - Number(b.out) || worth(g, b) - worth(g, a) || b.cash - a.cash,
  )
}
export const cost = (i: number) => board[i].price / 2
function value(g: Assets, i: number) {
  return board[i].price + cost(i) * g.lots[i].level
}
export function rent(g: Assets, i: number) {
  const lot = g.lots[i]
  const pair = lot && holdings(g, lot.owner).some((j) => j !== i && board[i].group === board[j].group)
  return Math.round(board[i].price * 0.25 * (1 + (lot?.level ?? 0)) * (pair ? 1.5 : 1))
}
function finish(g: Game) {
  g.status = 'finished'
  g.deadline = null
  g.stage = 'roll'
  g.turn = 0
  const first = ranking(g)[0]
  log(g, `${first.name} venceu com ${money(worth(g, first))} em patrimônio!`)
}
// Procura a próxima pessoa na ordem original. A remoção de quem joga desloca o índice.
function advance(g: Game, now: number, removed = false) {
  if (g.players.filter((p) => !p.out).length <= 1) return finish(g)
  let index = g.turn + (removed ? 0 : 1)
  while (true) {
    if (index >= g.players.length) {
      if (g.round >= g.rounds) return finish(g)
      g.round++
      index = 0
    }
    if (!g.players[index].out) break
    index++
  }
  g.turn = index
  g.stage = 'roll'
  g.improved = false
  g.deadline = now + g.hours * HOUR
}
function pay(g: Game, p: Player, amount: number, recipient?: Player) {
  const assets = holdings(g, p.id).sort((a, b) => value(g, a) - value(g, b))
  for (const i of assets) {
    if (p.cash >= amount) break
    const proceeds = Math.round(value(g, i) / 2)
    p.cash += proceeds
    delete g.lots[i]
    log(g, `${p.name} vendeu ${board[i].name} por ${money(proceeds)} para quitar dívidas.`)
  }
  const paid = Math.min(p.cash, amount)
  p.cash -= paid
  if (recipient) recipient.cash += paid
  if (paid < amount) {
    p.out = true
    log(g, p.name + ' ficou sem recursos e saiu da disputa.')
  }
}
function sale(g: Game, i: number, buyer: Player, amount: number, auction: boolean) {
  buyer.cash -= amount
  g.lots[i] = { owner: buyer.id, level: 0 }
  log(g, `${buyer.name} ${auction ? 'arrematou' : 'comprou'} ${board[i].name} por ${money(amount)}.`)
}
// Leilão de segundo preço. Só o resultado fica visível aos outros participantes.
function auction(g: Game, seller: Player) {
  const i = seller.pos,
    price = board[i].price,
    minimum = Math.round(price * 0.6)
  const offers = g.players
    .filter((p) => !p.out && p.id !== seller.id)
    .map((p) => {
      const { bid, reserve } = g.rules[p.id]
      return { p, max: Math.min(p.cash - reserve, Math.round((price * bid) / 100)), tie: random(1e9) }
    })
    .filter((o) => o.max >= minimum)
    .sort((a, b) => b.max - a.max || a.tie - b.tie)
  const best = offers[0]
  if (!best) return log(g, 'Sem lances por ' + board[i].name + '.')
  const amount = offers[1] ? Math.min(best.max, offers[1].max + 10) : minimum
  sale(g, i, best.p, amount, true)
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
  const t = board[p.pos],
    lot = g.lots[p.pos]
  if (t.kind === 'property') {
    if (!lot) {
      if (p.cash >= t.price) g.stage = 'buy'
      else auction(g, p)
    } else if (lot.owner !== p.id) {
      const owner = g.players.find((u) => u.id === lot.owner)!
      const amount = rent(g, p.pos)
      log(g, 'Aluguel de ' + money(amount) + ' para ' + owner.name + '.')
      pay(g, p, amount, owner)
    }
    return
  }
  if (t.kind === 'start') return
  let amount = t.kind === 'tax' ? -100 : 150
  let detail =
    t.kind === 'tax' ? 'Contribuição para as obras da cidade.' : 'A temporada de festas lotou as pousadas!'
  if (p.pos === 28) {
    amount = [-80, 120, 280][pick(3)]
    detail = amount < 0 ? 'O passeio na mina exigiu reparos.' : 'Você encontrou uma pepita na mina!'
  } else if (p.pos === 34) {
    const asset = holdings(g, p.id)
      .filter((i) => g.lots[i].level < 2)
      .sort((a, b) => cost(b) - cost(a))[0]
    if (asset !== undefined) {
      g.lots[asset].level++
      amount = 0
      detail = board[asset].name + ' ganhou uma melhoria gratuita!'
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
}
function travel(g: Game, p: Player, route: Route, pick: (n: number) => number) {
  g.stage = 'roll'
  const last = g.last!
  last.path = route.path
  if (route.path.includes(0)) {
    p.cash += 300
    log(g, p.name + ' completou uma volta e recebeu R$ 300.')
  }
  p.pos = route.end
  log(
    g,
    p.name + (route.name ? ' seguiu por ' + route.name + ' e' : '') + ' chegou a ' + board[p.pos].name + '.',
  )
  arrive(g, p, pick)
}
function roll(g: Game, p: Player, pick: (n: number) => number) {
  const dice = [pick(6) + 1, pick(6) + 1]
  g.last = { id: p.id, dice, from: p.pos, n: (g.last?.n ?? 0) + 1 }
  const choices = options(g.last)
  log(g, p.name + ' tirou ' + (dice[0] + dice[1]) + ' nos dados.')
  if (choices.length > 1) g.stage = 'route'
  else travel(g, p, choices[0], pick)
}
export function act(g: Game, id: string, action: Action, now: number, pick = random) {
  check(g.status !== 'finished', 'A partida terminou.')
  check(
    g.players.some((p) => p.id === id),
    'Você não participa desta sala.',
  )
  if (action.type === 'rules') {
    const r = action.rules
    check(
      r &&
        bids.includes(r.bid) &&
        Number.isInteger(r.reserve) &&
        r.reserve >= 0 &&
        r.reserve <= 10000 &&
        typeof r.buy === 'boolean' &&
        (r.way === undefined || r.way === 0 || r.way === 1),
      'Confira as regras automáticas.',
    )
    g.rules[id] = { bid: r.bid, reserve: r.reserve, buy: r.buy, way: r.way ?? 0 }
    return
  }
  if (action.type === 'kick') {
    check(g.admin === id && id !== action.target, 'Só quem criou a sala pode remover outros jogadores.')
    const i = g.players.findIndex((p) => p.id === action.target)
    check(i >= 0, 'Jogador ausente.')
    const [removed] = g.players.splice(i, 1)
    g.blocked.push(removed.id)
    delete g.rules[removed.id]
    for (const j of holdings(g, removed.id)) delete g.lots[j]
    log(g, removed.name + ' foi removido da sala.')
    if (g.status === 'playing') {
      if (i === g.turn || g.players.filter((p) => !p.out).length <= 1) advance(g, now, true)
      else if (i < g.turn) g.turn--
    }
    return
  }
  if (action.type === 'start') {
    check(g.status === 'lobby' && id === g.admin, 'Só quem criou a sala pode iniciar a partida.')
    check(g.players.length >= 2, 'Convide pelo menos mais uma pessoa.')
    g.status = 'playing'
    g.deadline = now + g.hours * HOUR
    log(g, 'Partida iniciada. Cada jogador recebeu R$ 1.800.')
    return
  }
  const p = g.players[g.turn]
  check(g.status === 'playing' && id === p.id, 'Aguarde a sua vez.')
  check(g.deadline && now < g.deadline, 'O prazo deste turno terminou.')
  if (action.type === 'improve') {
    const i = action.tile,
      lot = g.lots[i]
    check(
      Number.isInteger(i) &&
        g.stage === 'roll' &&
        !g.improved &&
        lot?.owner === id &&
        lot.level < 2 &&
        p.cash >= cost(i),
      'Não é possível melhorar este imóvel agora.',
    )
    p.cash -= cost(i)
    lot.level++
    g.improved = true
    log(g, `${p.name} investiu ${money(cost(i))} em ${board[i].name}.`)
    return
  }
  if (action.type === 'roll' && g.stage === 'roll') {
    roll(g, p, pick)
    if ((g.stage as Game['stage']) !== 'roll') return
  } else if (action.type === 'route' && g.stage === 'route' && g.last) {
    check(action.way === 0 || action.way === 1, 'Escolha um dos caminhos disponíveis.')
    travel(g, p, options(g.last)[action.way], pick)
    if ((g.stage as Game['stage']) === 'buy') return
  } else if (g.stage === 'buy' && (action.type === 'buy' || action.type === 'pass')) {
    if (action.type === 'buy') sale(g, p.pos, p, board[p.pos].price, false)
    else auction(g, p)
  } else throw new RuleError('Essa ação não está disponível neste momento.')
  advance(g, now)
}
export function expire(g: Game, now: number, pick = random) {
  let turns = 0
  while (g.status === 'playing' && g.deadline !== null && g.deadline <= now) {
    const deadline = g.deadline
    const p = g.players[g.turn],
      rule = g.rules[p.id]
    log(g, 'Prazo encerrado. Jogada automática de ' + p.name + '.')
    if (g.stage === 'roll') roll(g, p, pick)
    if (g.stage === 'route' && g.last) travel(g, p, options(g.last)[rule.way ?? 0], pick)
    if (g.stage === 'buy') {
      const price = board[p.pos].price
      if (rule.buy && p.cash - price >= rule.reserve) sale(g, p.pos, p, price, false)
      else auction(g, p)
    }
    advance(g, deadline)
    turns++
  }
  return turns
}
