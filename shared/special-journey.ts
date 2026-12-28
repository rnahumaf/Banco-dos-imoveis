import { circuitLaps, circuitProgress, circuitTiles, finishCircuit, lapBonus, type CircuitMove, type Outcome } from './circuit'
import { clockHour, inCenter, isForest, riverRide, statusOf, trailing, type CityPlayer, type EventKey, type Table } from './circuit-events'
import { log, type Game, type Player } from './game'
import { drawCard } from './specials'
import { coffeePlace, specialOffers } from './special-events'
import { effectDeadline } from './special-links'

export function credit(g: Game, p: Player, amount: number, at = p.pos) {
  const old = p.cash
  p.cash = Math.max(0, old + amount)
  const coins = p.cash - old
  if (coins) (g.circuit!.specials!.payments ??= []).push({ id: p.id, at, coins })
  return coins
}

export function award(g: Game, player: Player, pick: (n: number) => number) {
  g.circuit!.specials!.hands[player.id].push(drawCard(g.round, pick))
  announce(g, player.name + ' recebeu uma carta especial.')
}
export const signed = (n: number) => n > 0 ? '+' + n : String(n)
export function announce(g: Game, text: string) {
  g.circuit!.specials!.notes.push(text)
  log(g, text)
}
export function stops(g: Table, pos: number, seat = g.turn, steps?: number, normal = true) {
  const options = specialOffers(seat === g.turn ? g : { ...g, turn: seat }, pos, steps, normal)
  const omen = normal && statusOf(g, g.players[seat].id).omen
  if (omen === 'owl' && options.length > 1) {
    const best = options.reduce((a, b) => a.coins >= b.coins ? a : b)
    return [{ ...best, text: 'A coruja escolheu o melhor valor. ' + best.text }]
  }
  if (omen === 'urutau') return options.map(o => o.coins < 0
    ? { ...o, coins: 0, text: o.text + ' O urutau cobriu a despesa.' } : o)
  return options
}

function withinBalance(o: Outcome, available: number): Outcome {
  if (o.coins >= -available) return o
  const text = available ? 'A cobrança se limita ao saldo disponível.' : 'Sem saldo, não há cobrança.'
  return { ...o, coins: available ? -available : 0, text: o.text + ' ' + text }
}

// O bônus e o presságio são liquidados antes da casa, inclusive com pouco saldo.
export function omenCoins(omen: CityPlayer['omen'], face: number) {
  if (omen === 'rush' && face >= 4) return -2
  if (omen === 'curupira' && (face === 1 || face === 5)) return 2
  return 0
}

export function arrivalOffers(g: Table, to: number, steps: number) {
  const p = g.players[g.turn]
  const omen = statusOf(g, p.id).omen
  const bonus = to < p.pos ? lapBonus : 0
  const change = omenCoins(omen, steps)
  return stops(g, to, g.turn, steps).map(o => withinBalance(o, Math.max(0, p.cash + bonus + change)))
}

// A prévia mostra o destino e o custo. Só a chegada resolve sorteios e caronas.
export function destinations(g: Table) {
  const p = g.players[g.turn]
  const face = g.circuit!.specials!.roll!.face
  const size = circuitTiles.length
  const remaining = circuitLaps * size - circuitProgress(p)
  const alternatives = p.cash > 0 && face < remaining ? [-1, 0, 1] : [0]
  return alternatives.filter(delta => face + delta > 0).map(delta => {
    const steps = Math.min(remaining, face + delta)
    const at = (p.pos + steps) % size
    return { delta, steps, at, tile: circuitTiles[at], fee: Math.abs(delta), finish: steps === remaining }
  })
}

// A escolha acontece antes do sorteio. Uma casa incerta pode dar prêmio ou prejuízo.
export function risky(g: Table, at: number, steps: number) {
  const options = arrivalOffers(g, at, steps)
  if (!options.length) return !g.circuit!.specials!.blackout
  return options.some(o => o.coins < 0 || o.event === 'rush' || o.event === 'blackout')
}

function consequence(g: Game, p: Player, event: EventKey, pick: (n: number) => number) {
  const city = g.circuit!.city!
  const s = g.circuit!.specials!
  const count = g.players.length
  const turn = (g.round - 1) * count + g.turn
  const until = turn + count
  const owner = p.id
  const from = p.pos
  const state = city.players[owner]
  const ride = (q: Player, steps: number) => { if (steps) s.rides.push({ id: q.id, steps }) }
  switch (event) {
    case 'blackout': s.blackout = owner; break
    case 'festival':
      for (const q of g.players) if (q !== p && inCenter(q.pos)) credit(g, q, 3, p.pos)
      break
    case 'beast':
    case 'ship':
      for (const q of g.players) if (q !== p && (event === 'beast' ? isForest(q.pos) : q.pos === 17))
        ride(q, event === 'beast' ? 2 : 1)
      break
    case 'dolphin': {
      const last = trailing(g, p, p.pos)
      if (last !== p) ride(last, riverRide(last.pos))
      break
    }
    case 'matinta':
      state.coffeeFrom = from
      state.coffee = coffeePlace(from)
      state.omen = event
      break
    case 'owl': case 'urutau': case 'rush': case 'curupira':
      state.omen = event
      break
    case 'help': {
      const other = g.players.find(q => q.id === city.active?.owner)
      if (other && other !== p) credit(g, other, 4, p.pos)
      delete city.active
      break
    }
    case 'taxi': delete city.active; break
    case 'flock':
      city.active = { event, owner, from, until, at: [8, 9, 11][pick(3)] }
      break
    case 'snake': case 'submerged':
      city.active = { event, owner, from, until: (g.round + Number(clockHour(g.round) === 18)) * count }
      break
    case 'warning':
      city.active = { event, owner, from, round: g.round + 1, until: (g.round + 1) * count }
      break
    case 'song': case 'research': case 'cuts': case 'spawn': case 'low':
      city.active = { event, owner, from, until }
      break
  }
}

function storyText(g: Game, result: Outcome) {
  const { event, text } = result
  const { city, specials } = g.circuit!
  const active = city!.active
  if (event === 'flock' && active?.at !== undefined) {
    const perch = active.at === 8 ? 'na Lanchonete' : active.at === 9 ? 'no Parque do Mindu' : 'no Bosque da Ciência'
    return 'A reserva comprou a foto da revoada. As araras pousaram ' + perch +
      '. ' + effectDeadline(g, active) + ', a primeira pessoa a parar lá ganha carona até o Jardim.'
  }
  if (event === 'festival' || event === 'help') {
    const names = g.players.filter(p => p !== g.players[g.turn] && specials!.payments?.some(pay => pay.id === p.id))
      .map(p => p.name)
    if (names.length) return text + ' ' + new Intl.ListFormat('pt-BR').format(names) +
      (names.length === 1 ? ' também recebeu.' : ' também receberam.')
  }
  if (event === 'dolphin' && specials!.rides.length)
    return 'A foto do salto do boto rendeu uma venda. O último peão ganhou carona no passeio.'
  return text
}

export function startSeat(g: Game) {
  const { city, specials } = g.circuit!
  if (city?.active && city.active.until <= (g.round - 1) * g.players.length + g.turn) delete city.active
  if (specials?.blackout === g.players[g.turn].id) delete specials.blackout
}

// Só a chegada direta do dado comum ativa a casa. Toda travessia ainda conta para a volta.
export function travel(g: Game, pick: (n: number) => number, automatic: boolean) {
  const circuit = g.circuit!
  const s = circuit.specials!
  const size = circuitTiles.length
  let animation: CircuitMove | undefined
  while (s.rides.length && !s.pending) {
    const { id, steps, activate } = s.rides.shift()!
    const seat = g.players.findIndex(q => q.id === id)
    const p = g.players[seat]
    const from = p.pos
    const before = circuitProgress(p)
    const after = Math.max(0, Math.min(before + steps, size * circuitLaps))
    const laps = Math.floor(after / size)
    const completed = laps - (p.laps ?? 0)
    const bonus = credit(g, p, completed * lapBonus, 0)
    p.laps = laps
    p.pos = after % size
    const distance = after - before
    const first = !animation
    if (!animation) {
      animation = circuit.last = {
        n: (circuit.last?.n ?? 0) + 1, round: g.round, id, name: p.name, from, steps: distance, to: p.pos, laps, bonus,
        result: { text: '', coins: 0 }, automatic,
      }
    } else if (animation.id === id) {
      animation.result.extra = (animation.result.extra ?? 0) + distance
    } else {
      const others = animation.effects ??= []
      const earlier = others.find(e => e.id === id)
      if (earlier) earlier.steps += distance
      else others.push({ id, from, steps: distance, coins: bonus })
    }
    if (bonus) announce(g, p.name + ' · Volta ' + signed(bonus))
    if (completed > 0) award(g, p, pick)
    if (laps === circuitLaps) {
      s.rides = []
      return finishCircuit(g)
    }

    const normal = first && s.roll?.kind === 'move'
    const state = statusOf(g, id)
    const rolled = normal ? s.roll!.face : steps
    const omen = normal ? state.omen : undefined
    const options = activate ? stops(g, p.pos, seat, Math.abs(steps), normal) : []
    if (normal) {
      delete state.omen
      delete state.coffee
      delete state.coffeeFrom
      const change = omenCoins(omen, rolled)
      if (change) announce(g, p.name + (change < 0 ? ' · Mototáxi na Djalma Batista ' : ' · Bônus do Curupira ') + signed(credit(g, p, change)))
    }
    const place = circuitTiles[p.pos].name
    if (!activate) {
      const origin = first ? '' : ' · ' + circuitTiles[from].name
      announce(g, p.name + origin + ' → ' + place)
      continue
    }
    if (!options.length) {
      if (!s.blackout) s.pending = { kind: 'special', id, orientation: pick(24) }
      announce(g, p.name + ' · ' + place + (s.blackout ? ' · Sem energia' : ''))
      continue
    }
    const result = withinBalance(options[options.length === 1 ? 0 : pick(options.length)], p.cash)
    const coins = credit(g, p, result.coins)
    if (result.extra) s.rides.unshift({ id, steps: result.extra })
    if (result.event) {
      s.event ??= result.event
      consequence(g, p, result.event, pick)
    }
    const text = storyText(g, result)
    if (first) animation.result = { text, label: result.label, coins }
    const summary = p.name + ' · ' + place + ' · ' + result.label + ' ' + signed(coins)
    const entry = summary + ' · ' + text
    s.notes.push(result.event ? summary : entry)
    log(g, entry)
  }
}
