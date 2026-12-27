import { circuitLaps, circuitProgress, circuitTiles, finishCircuit, lapBonus, type CircuitMove } from './circuit'
import { cityOffer, clockHour, events, inCenter, isForest, riverRide, statusOf, trailing, type EventKey, type Table } from './circuit-events'
import { log, type Game, type Player } from './game'
import { drawCard, specialStops } from './specials'

export const tales: Partial<Record<EventKey, string>> = {
  festival: 'Quem está no Centro ganha 3 moedas.',
  blackout: 'As casas roxas ficam sem energia por uma rodada.',
  ghost: 'A sombra repete seus passos.',
  snake: 'Até amanhecer, a cobra leva quem parar na ponte ao Igarapé.',
  crossing: 'A cobra leva você ao Igarapé.',
  rush: 'No próximo dado comum, 4 ou mais custa 2 moedas.',
  mother: 'A correnteza leva você à Ponta Negra.',
  lily: 'As folhas abrem caminho até a Ponta Negra.',
  low: 'O rio baixou! O Restaurante agora paga 4 moedas.',
  beach: 'Hoje o almoço é na praia.',
  tropical: 'Viu o vulto? Quem está só avança 2 casas.',
  curupira: 'Tire 1 ou 5 no próximo dado comum e ganhe 2 moedas.',
  urutau: 'Na próxima jogada comum, a casa não cobra moedas.',
  matinta: 'Pare para o café na próxima jogada e avance 3 casas.',
  coffee: 'O café rendeu uma carona de 3 casas.',
  owl: 'Na próxima jogada comum, vale o maior prêmio da casa.',
  flock: 'As araras oferecem uma carona até o Jardim.',
  taxi: 'As araras levam você ao Jardim.',
  beast: 'O chão tremeu! Quem está na floresta avança 2 casas.',
  song: 'As casas comuns da floresta agora pagam 3 moedas.',
  calm: 'O canto do Uirapuru ecoa na mata.',
  cuts: 'Ajude no Jardim. Os dois pesquisadores ganham 4 moedas cada.',
  research: 'Ajude no Bosque. Os dois pesquisadores ganham 4 moedas cada.',
  help: 'Pesquisa concluída! Cada um ganha 4 moedas.',
  pink: 'O boto leva você até o próximo peão da mesma volta.',
  dolphin: 'O último peão pega carona se estiver a até 5 casas do rio.',
  ship: 'Quem está no Porto embarca para o Encontro das Águas.',
  warning: 'Na próxima rodada, o resgate no Porto avança 4 casas.',
  flood: 'O resgate leva você mais 4 casas.',
  submerged: 'Até amanhecer, o rio copia os valores das casas opostas.',
  echo: 'Vale o mesmo que na margem oposta.',
  spawn: 'No Igarapé, no Mirante e no Encontro, ganhe 2 moedas e avance 2 casas.',
  swim: 'Os peixes puxam a canoa por 2 casas.',
}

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
  if (specialStops.includes(pos)) return []
  const options = cityOffer({ ...g, turn: seat }, pos, steps, normal)?.outcomes ?? circuitTiles[pos].outcomes
  const omen = normal && statusOf(g, g.players[seat].id).omen
  if (omen === 'owl' && options.length > 1) return [options.reduce((a, b) => a.coins >= b.coins ? a : b)]
  if (omen === 'urutau') return options.map(o => o.coins < 0 ? { ...o, coins: 0 } : o)
  return options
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
  const options = stops(g, at, g.turn, steps)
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
      state.coffee = [1, 2, 3, 4, 5, 6].map(n => (p.pos + n) % circuitTiles.length)
        .find(at => [5, 8, 11, 14, 20, 21].includes(at))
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
      city.active = { event, owner, until, at: [8, 9, 11][pick(3)] }
      break
    case 'snake': case 'submerged':
      city.active = { event, owner, until: (g.round + Number(clockHour(g.round) === 18)) * count }
      break
    case 'warning':
      city.active = { event, owner, round: g.round + 1, until: (g.round + 1) * count }
      break
    case 'song': case 'research': case 'cuts': case 'spawn': case 'low':
      city.active = { event, owner, until }
      break
  }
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
        n: (circuit.last?.n ?? 0) + 1, id, name: p.name, from, steps: distance, to: p.pos, laps, bonus,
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
      if (omen === 'rush' && rolled >= 4) announce(g, p.name + ' · Djalma Batista ' + signed(credit(g, p, -2)))
      if (omen === 'curupira' && (rolled === 1 || rolled === 5)) announce(g, p.name + ' · Curupira +' + credit(g, p, 2))
    }
    const place = circuitTiles[p.pos].name
    if (!activate) {
      announce(g, p.name + ' → ' + place)
      continue
    }
    if (!options.length) {
      if (!s.blackout) s.pending = { kind: 'special', id, orientation: pick(24) }
      announce(g, p.name + ' · ' + place + (s.blackout ? ' · Sem energia' : ''))
      continue
    }
    const result = options[options.length === 1 ? 0 : pick(options.length)]
    const coins = credit(g, p, result.coins)
    if (first) animation.result = { text: '', coins }
    announce(g, p.name + ' · ' + place + ' ' + signed(coins))
    if (result.extra) s.rides.unshift({ id, steps: result.extra })
    if (result.event) {
      s.event ??= result.event
      consequence(g, p, result.event, pick)
      const detail = result.event === 'matinta' && state.coffee !== undefined ? ' Café em ' + circuitTiles[state.coffee].name + '.'
        : result.event === 'flock' ? ' Pare em ' + circuitTiles[circuit.city!.active!.at!].name + '.' : ''
      const text = events[result.event] + ' · ' + tales[result.event] + detail
      announce(g, text)
    }
  }
}
