import { circuitLaps, circuitProgress, circuitTiles, finishCircuit, lapBonus, type CircuitMove } from './circuit'
import { cityOffer, clockHour, events, inCenter, isForest, riverRide, statusOf, trailing, type EventKey, type Table } from './circuit-events'
import { log, type Game, type Player } from './game'
import { specialStops } from './specials'

export const tales: Partial<Record<EventKey, string>> = {
  festival: 'A praça vira palco. Todos no Centro ganham 3 moedas.',
  blackout: 'As luzes se apagam. As oito casas especiais param até o próximo turno de quem causou o apagão.',
  ghost: 'Uma sombra cruza o palco. Repita o movimento para a frente.',
  snake: 'A Cobra Grande fecha a ponte. Até amanhecer, quem parar aqui segue até o Igarapé.',
  crossing: 'A ponte está fechada. Avance até o Igarapé.',
  rush: 'A fila dobrou a esquina. Se tirar 4 ou mais no próximo dado comum, pague 2 moedas.',
  mother: 'A Mãe-d’Água canta. A correnteza leva você à Ponta Negra.',
  lily: 'As folhas abrem caminho. Avance até a Ponta Negra.',
  low: 'O rio baixa. O Restaurante flutuante vira uma praia e paga 4 moedas.',
  beach: 'A praia apareceu. Ganhe 4 moedas.',
  tropical: 'Um vulto passa pela janela. Quem estiver só avança 2 casas.',
  curupira: 'Pegadas ao contrário! Se tirar 1 ou 5 no próximo dado comum, ganhe 2 moedas.',
  urutau: 'O galho abriu os olhos! Na próxima jogada comum, você não paga o custo da casa.',
  matinta: 'Um assobio vem da mata. Na próxima jogada comum, pare para o café e avance mais 3 casas.',
  coffee: 'O café ficou pronto. Avance 3 casas.',
  owl: 'Uma coruja cruza o céu. Na próxima jogada comum, vale o maior prêmio da casa.',
  flock: 'Araras cruzam o céu. Uma delas oferece carona até o Jardim.',
  taxi: 'As araras levantam voo. Avance até o Jardim.',
  beast: 'O chão treme e dois olhos brilham no mato. Todos os peões na floresta avançam 2 casas.',
  song: 'O Uirapuru canta. As casas comuns da floresta passam a valer 3 moedas.',
  calm: 'O canto ecoa na mata. Ganhe 3 moedas.',
  cuts: 'Faltou dinheiro no INPA. Quem ajudar no Jardim ganha 4 moedas junto com quem iniciou a pesquisa.',
  research: 'Uma folha esconde uma descoberta. Quem ajudar no Bosque ganha 4 moedas junto com quem iniciou a pesquisa.',
  help: 'Os pesquisadores acharam a resposta. Cada um ganha 4 moedas.',
  pink: 'O boto cor-de-rosa salta. Alcance o próximo peão da mesma volta.',
  dolphin: 'O boto brinca na água. O último peão avança até o rio se estiver a até 5 casas.',
  ship: 'Um apito corta a noite. Todos no Porto seguem ao Encontro das Águas.',
  warning: 'Os bichos sobem nas árvores. Na próxima rodada, quem parar no Porto avança mais 4 casas.',
  flood: 'O rio cobre o cais. O resgate leva você mais 4 casas.',
  submerged: 'Luzes brilham no fundo do rio. Até amanhecer, as casas comuns na água valem o mesmo que as do lado oposto.',
  echo: 'O rio reflete a cidade. Vale o prêmio ou custo do lado oposto.',
  spawn: 'Os peixes sobem o rio. Igarapé, Mirante dos botos e Encontro das Águas dão 2 moedas e mais 2 casas.',
  swim: 'Os peixes puxam a canoa. Avance 2 casas.',
}

export function credit(p: Player, amount: number) {
  const old = p.cash
  p.cash = Math.max(0, old + amount)
  return p.cash - old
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
      for (const q of g.players) if (q !== p && inCenter(q.pos)) credit(q, 3)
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
      if (other && other !== p) credit(other, 4)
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

// Cada carona entra na fila. Se houver um dado pendente, o mesmo jogador retoma a fila depois do lançamento.
export function travel(g: Game, pick: (n: number) => number, automatic: boolean) {
  const circuit = g.circuit!
  const s = circuit.specials!
  const size = circuitTiles.length
  let animation: CircuitMove | undefined
  while (s.rides.length && !s.pending) {
    const { id, steps } = s.rides.shift()!
    const seat = g.players.findIndex(q => q.id === id)
    const p = g.players[seat]
    const from = p.pos
    const before = circuitProgress(p)
    const after = Math.max(0, Math.min(before + steps, size * circuitLaps))
    const laps = Math.floor(after / size)
    const bonus = credit(p, (laps - (p.laps ?? 0)) * lapBonus)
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
    if (laps === circuitLaps) {
      s.rides = []
      return finishCircuit(g)
    }

    const normal = first && s.roll?.kind === 'move'
    const state = statusOf(g, id)
    const rolled = normal ? s.roll!.face : steps
    const omen = normal ? state.omen : undefined
    const options = stops(g, p.pos, seat, Math.abs(steps), normal)
    if (normal) {
      delete state.omen
      delete state.coffee
      if (omen === 'rush' && rolled >= 4) announce(g, p.name + ' · Djalma Batista ' + signed(credit(p, -2)))
      if (omen === 'curupira' && (rolled === 1 || rolled === 5)) announce(g, p.name + ' · Curupira +' + credit(p, 2))
    }
    const place = circuitTiles[p.pos].name
    if (!options.length) {
      if (!s.blackout) s.pending = { kind: 'special', id, orientation: pick(24) }
      announce(g, p.name + ' · ' + place + (s.blackout ? ' · Sem energia' : ''))
      continue
    }
    const result = options[options.length === 1 ? 0 : pick(options.length)]
    const coins = credit(p, result.coins)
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
