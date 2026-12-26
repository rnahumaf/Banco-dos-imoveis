import { check, log, type Game, type Player } from './game'
import { routeOf, lapBonus, type CircuitMove } from './circuit'
import {
  clockHour, coffeeStop, events, inCenter, isForest, nextMove, powers, previewTurn, riverRide, statusOf, targets, trailing,
  type Advance, type CityPlayer,
} from './circuit-events'

function travel(p: Player, steps: number, size: number) {
  const end = p.pos + steps
  p.pos = end % size
  const laps = Math.floor(end / size)
  p.laps = (p.laps ?? 0) + laps
  p.cash += laps * lapBonus
  return laps * lapBonus
}

export function resolveCity(g: Game, action: Advance, pick: (count: number) => number, automatic: boolean) {
  const { steps, power, target, shift } = action
  const circuit = g.circuit!
  const city = circuit.city!
  const route = routeOf(g)
  const p = g.players[g.turn]
  const previous = statusOf(g, p.id)
  check(power === undefined || previous.hand.includes(power), 'Essa ação não está guardada.')
  const trip = previewTurn(g, steps, power, target, shift)
  const { tile, from, to, canJam, spent, grant, hand, swap, steps: distance } = trip
  const victim = target === undefined || shift ? undefined : targets(g).find((q) => q.id === target)
  check(shift || target === undefined || (victim && (power === 'jam' || canJam)), 'Escolha outro adversário.')
  check(power !== 'jam' || victim, 'Escolha quem vai pegar trânsito.')

  // Um único sorteio por chegada. A parte que sobra decide o aviso da coruja ou o pouso das araras.
  const n = nextMove(g)
  const draw = tile.outcomes.length > 1 ? pick(6) : 0
  const index = Math.floor(draw * tile.outcomes.length / 6)
  const result = tile.outcomes[index]
  const { event } = result
  const state: CityPlayer = { hand }
  if (power === 'shield') state.shield = true
  const notes: string[] = []
  if (victim) {
    city.players[victim.id] = { ...statusOf(g, victim.id), jam: p.name }
    notes.push((spent ? p.name + ' gastou a carta Trânsito. ' : 'Trânsito grátis. ') + victim.name +
      ' ganha até 2 moedas a menos na próxima jogada.')
  }
  if (power === 'shield') notes.push(p.name + ' usou o Escudo. Até a próxima vez, o Trânsito e o Remo dos outros não têm efeito.')
  if (power === 'boat') notes.push(p.name + ' avançou mais 2 casas de Lancha sem ativar outra parada.')
  if (grant) notes.push(p.name + ' ganhou ' + (grant === spent ? 'outra' : 'a') + ' carta ' + powers[grant].name + ' para usar depois.')
  if (previous.jam) {
    const cut = trip.discounts[index]
    notes.push(power === 'shield' || previous.omen === 'urutau' ? 'A proteção bloqueou o Trânsito.' :
      cut > 0 ? 'O Trânsito reduziu o prêmio em ' + cut + (cut === 1 ? ' moeda.' : ' moedas.') :
        'O Trânsito acabou sem desconto porque não havia prêmio.')
  }
  if (trip.fee) notes.push('O saldo já inclui a taxa de ' + trip.fee + ' moedas da Djalma Batista.')
  if (swap) notes.push('O Curupira trocou o efeito de ' + tile.short + ' pelo de ' + route.tiles[trip.source].short + '.')
  city.players[p.id] = state
  const last: CircuitMove = {
    n, from, to, steps, id: p.id, name: p.name, automatic, result, laps: p.laps ?? 0, bonus: 0,
    ...(shift && { shift }),
    ...(spent && { power: spent }), ...(target && { target }), ...(grant && { granted: grant }),
  }
  function accompany(q: Player, distance: number, reward = 0) {
    if (q === p || (!distance && !reward)) return
    const start = q.pos
    const bonus = travel(q, distance, route.length)
    q.cash += reward
    last.effects ??= []
    const earlier = last.effects.find((e) => e.id === q.id)
    if (earlier) {
      earlier.steps += distance
      earlier.coins += reward + bonus
    } else last.effects.push({ id: q.id, from: start, steps: distance, coins: reward + bonus })
  }
  if (shift) {
    const rower = g.players.find((q) => q.id === target)!
    notes.push('Com o Remo, ' + rower.name + (shift > 0 ? ' avançou' : ' recuou') + ' 2 casas.')
    accompany(rower, shift)
  }
  // A posição de quem chegou já foi considerada na prévia. Ninguém dispara uma segunda parada.
  const count = g.players.length
  const until = n + count - 1
  const endRound = until - g.turn
  switch (event) {
    case 'matinta':
    case 'curupira':
    case 'urutau':
    case 'rush':
    case 'owl':
      state.omen = event
      if (event === 'owl') state.prediction = draw % 2 as 0 | 1
      break
    case 'help':
    case 'repair': {
      const owner = g.players.find((q) => q.id === city.active?.owner)!
      accompany(owner, 0, event === 'repair' ? 3 : 4)
      delete city.active
      break
    }
    case 'taxi':
      delete city.active
      break
    case 'beast':
      for (const q of g.players) if (isForest(route.ids[q.pos])) accompany(q, 2)
      break
    case 'ship':
      for (const q of g.players) if (route.ids[q.pos] === 17) accompany(q, 1)
      break
    case 'festival':
      for (const q of g.players) if (inCenter(route.ids[q.pos])) accompany(q, 0, 3)
      break
    case 'dolphin': {
      const back = trailing(g, p, to)
      accompany(back, riverRide(back.pos, route))
      break
    }
    case 'submerged':
    case 'snake':
      city.active = { event, owner: p.id, until: endRound + (clockHour(g.round) === 18 ? count : 0) }
      break
    case 'warning':
      city.active = { event, owner: p.id, round: g.round + 1, until: endRound + count }
      break
    case 'flock':
      city.active = { event, owner: p.id, until, at: route.ids.indexOf([8, 10, 11][draw % 3]) }
      break
    case 'song':
    case 'low':
    case 'blackout':
    case 'storm':
    case 'cuts':
    case 'research':
    case 'monkeys':
    case 'spawn':
      city.active = { event, owner: p.id, until }
      break
  }
  if (city.active && city.active.until <= n) delete city.active
  last.bonus = travel(p, distance + (result.extra ?? 0), route.length)
  if (event === 'matinta') {
    state.coffee = coffeeStop(p.pos, route)
    notes.push('Na próxima vez, parar em ' + route.tiles[state.coffee].name + ' dá 2 moedas e uma carona de 3 casas.')
  }
  last.laps = p.laps!
  p.cash += result.coins
  if (notes.length) last.notice = notes.join(' ')
  circuit.last = last
  const change = result.coins + last.bonus
  const title = automatic ? 'Jogada automática de ' + p.name : p.name
  const detail = event ? ' · ' + events[event] : ''
  log(g, title + ' · ' + tile.name + detail + ' (' + (change > 0 ? '+' : '') + change + '). ' + (last.notice ?? ''))
}
