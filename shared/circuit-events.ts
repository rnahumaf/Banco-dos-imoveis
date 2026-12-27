import { circuitProgress, circuitSteps, circuitTiles, routeOf, lapBonus, previewCircuit, previewDistance, type Circuit, type Outcome } from './circuit'
import { check, type Game, type Player } from './game'

export const powers = {
  paddle: { name: 'Remo', help: 'Avance ou recue 2 casas com um peão. Se mover o seu, vale o prêmio ou o custo do novo destino.' },
  shield: { name: 'Escudo', help: 'Você não perde moedas nesta jogada. Até sua próxima vez, ninguém pode mandar Trânsito nem mover seu peão com o Remo.' },
  jam: { name: 'Trânsito', help: 'Na próxima jogada, a pessoa ganha até 2 moedas a menos. Um prêmio de 3 vira 1. Você não recebe a diferença.' },
  boat: { name: 'Lancha', help: 'Você ganha ou paga o valor da casa do dado. Depois, avança mais 2 casas sem ganhar nem pagar na segunda parada.' },
}
export type Power = keyof typeof powers
export type Advance = { type: 'advance'; steps: number; power?: Power; target?: string; shift?: -2 | 2 }
export type SideEffect = { id: string; from: number; steps: number; coins: number }
export type CityPlayer = {
  hand: Power[]
  jam?: string
  shield?: boolean
  omen?: 'urutau' | 'matinta' | 'owl' | 'curupira' | 'rush'
  prediction?: 0 | 1
  coffee?: number
}
export const events = {
  urutau: 'Urutau', matinta: 'Matinta Pereira', owl: 'Rasga-mortalha', ghost: 'Visagem no Teatro',
  ship: 'Navio encantado', mother: 'Mãe-d’Água', tropical: 'Velha do Tropical', snake: 'Cobra Grande',
  submerged: 'Cidade submersa', beast: 'Mapinguari', curupira: 'Curupira', song: 'Uirapuru',
  flock: 'Revoada de araras', warning: 'Bichos de sinal', lily: 'Vitória-régia', monkeys: 'Macacos na feira',
  research: 'Descoberta no INPA', dolphin: 'Boto brincalhão', pink: 'Boto encantado', flood: 'Porto alagado',
  blackout: 'Apagão', storm: 'Feira destelhada', cuts: 'Cortes no INPA', spawn: 'Piracema',
  rush: 'Djalma Batista', festival: 'Festival no Teatro', repair: 'Mutirão', low: 'Vazante',
  help: 'Pesquisa em equipe', coffee: 'Café da Matinta', taxi: 'Carona das araras', crossing: 'Ponte fechada',
  calm: 'Mata em silêncio', beach: 'Praia de verão', market: 'Feira no Quiosque', echo: 'Reflexo no rio',
  swim: 'Carona no rio', dark: 'Sem energia', swap: 'Troca na feira', forecast: 'Aviso da coruja',
}
export type EventKey = keyof typeof events
export type Active = {
  event: 'snake' | 'submerged' | 'song' | 'flock' | 'warning' | 'monkeys' | 'research' | 'blackout'
    | 'storm' | 'cuts' | 'spawn' | 'low'
  owner: string
  until: number
  at?: number
  round?: number
}
// Sem die, a partida segue a V14. Zero significa que ainda não houve lançamento.
export type City = { players: Record<string, CityPlayer>; active?: Active; die?: number }
export type Table = Pick<Game, 'players' | 'round' | 'turn'> & { circuit?: Circuit }

const hours = [6, 12, 18, 0] as const
export const clockHour = (round: number) => hours[(round - 1) % hours.length]
export const night = (round: number) => [18, 0].includes(clockHour(round))
export const isForest = (pos: number) => (pos >= 9 && pos <= 14 && pos !== 10) || (pos >= 30 && pos <= 33)
export const inCenter = (pos: number) => (pos >= 21 && pos <= 25) || pos <= 2
export const overWater = (pos: number) => [3, 15, 17, 18, 19, 20].includes(pos)
export const statusOf = (g: Table, id: string): CityPlayer => g.circuit?.city?.players[id] ?? { hand: [] }
export const nextMove = (g: Table) => (g.circuit?.last?.n ?? 0) + 1

export function activeText(g: Table) {
  const active = g.circuit?.city?.active
  if (!active) return ''
  switch (active.event) {
    case 'storm': return 'O Quiosque dá 3 moedas. Pare na Feira para consertar o telhado e ganhar 3 também.'
    case 'cuts': return 'Pare no Jardim para ajudar o INPA. Você e quem começou a pesquisa ganham 4 moedas cada.'
    case 'research': return 'Pare no Bosque para ajudar o INPA. Você e quem começou a pesquisa ganham 4 moedas cada.'
    case 'blackout': return 'Durante o apagão, as casas de sorte não pagam nem cobram moedas.'
    case 'snake': return 'Até amanhecer, quem parar na Ponte segue até o Igarapé.'
    case 'submerged': return 'Até amanhecer, o Porto dá 2 moedas e o Encontro das Águas dá 3.'
    case 'song': return 'O uirapuru canta. Os binóculos da Torre saem de graça.'
    case 'flock': return 'Pare em ' + routeOf(g).tiles[active.at!].name + ' para ganhar 2 moedas e uma carona.'
    case 'warning': return g.round === active.round ? 'Quem parar no Porto avança mais 4 casas.' : 'Na próxima rodada, o resgate no Porto leva você mais 4 casas.'
    case 'low': return 'A praia apareceu. O restaurante agora dá 4 moedas.'
    case 'spawn': return 'No Igarapé, no Mirante dos botos, no Encontro das Águas ou na Canoa, ganhe 2 moedas e avance mais 2 casas.'
    case 'monkeys': return 'O Mercado agora paga 1 moeda e a Feira paga 2.'
  }
}

export const powerStops: Record<Power, number[]> = {
  paddle: [1, 4, 9, 14, 17, 19, 27, 31], shield: [5, 16, 30], jam: [8, 21, 28], boat: [13, 23, 35],
}
const gifts = new Map((Object.keys(powerStops) as Power[]).flatMap(key => powerStops[key].map(at => [at, key] as const)))
export function offeredPower(g: Table, pos: number): Power | undefined {
  if (!g.circuit?.city) return
  const gift = gifts.get(routeOf(g).ids[pos])
  return gift === 'paddle' && g.circuit.city.die === undefined ? undefined : gift
}
function actionBalance(g: Table, pos: number, using?: Power) {
  const freeJam = freeTraffic(g, pos)
  const spent = freeJam && using === 'jam' ? undefined : using
  const hand = statusOf(g, g.players[g.turn].id).hand.filter((key) => key !== spent)
  const gift = offeredPower(g, pos)
  const grant = gift && hand.length < 2 && !hand.includes(gift) && !(gift === 'paddle' && spent === gift)
    ? gift : undefined
  if (grant) hand.push(grant)
  return { freeJam, spent, grant, hand }
}

const freeTraffic = (g: Table, pos: number) => !!g.circuit?.city && [10, 7].includes(routeOf(g).ids[pos])

export function targets(g: Table) {
  return g.players.filter((q, i) => i !== g.turn && !statusOf(g, q.id).jam && !statusOf(g, q.id).shield)
}

export function paddleTargets(g: Table) {
  return g.players.filter((q, i) => i === g.turn || !statusOf(g, q.id).shield)
}

export function paddleStop(g: Table, q: Player, shift: number) {
  const start = q.pos + (q.id === g.players[g.turn].id ? g.circuit?.city?.die ?? 0 : 0)
  return start + shift
}

function event(key: EventKey, text: string, coins = 0, extra = 0): Outcome {
  return { event: key, label: events[key], text, coins, ...(extra ? { extra } : {}) }
}
type Offer = { title: string; outcomes: Outcome[] }
function offer(title: string, ...outcomes: Outcome[]): Offer { return { title, outcomes } }
function single(key: EventKey, text: string, coins = 0, extra = 0) {
  return offer(events[key], event(key, text, coins, extra))
}

// As escolhas extras vêm depois da parada. Nunca se resolve uma segunda casa.
export function trailing(g: Table, actor: Player, to: number) {
  const size = routeOf(g).length
  const delta = (to + size - actor.pos) % size
  const distance = delta === size - 1 && g.circuit?.city?.die === 1 ? -1 : delta
  const progress = (q: Player) => circuitProgress(q, size) + (q === actor ? distance : 0)
  return g.players.reduce((a, b) => progress(a) <= progress(b) ? a : b)
}
export function riverRide(pos: number, route = routeOf({})) {
  return circuitSteps.find((s) => overWater(route.ids[(pos + s) % route.length])) ?? 0
}

export function copiedPrize(event: 'echo' | 'swap', pos: number) {
  if (event === 'swap') return pos === 1 ? 4 : pos === 4 ? 1 : undefined
  if (overWater(pos)) return (pos + circuitTiles.length / 2) % circuitTiles.length
}

export function prizeChange(event: 'echo' | 'swap', pos: number) {
  const other = copiedPrize(event, pos)
  if (other === undefined) return ''
  const tile = circuitTiles[other]
  if (event === 'swap') return 'Os macacos trocaram os prêmios. O Mercado dá 1 moeda e a Feira dá 2.'
  const from = ([6, 8].includes(other) ? 'a ' : 'o ') + tile.name
  const [first, second] = tile.outcomes
  if (second) return 'Até amanhecer, esta casa dá ' + first.coins + ' moedas ou cobra ' + -second.coins + ', como ' + from + '.'
  const change = first.coins < 0 ? 'cobra ' + -first.coins : 'dá ' + first.coins
  return 'Até amanhecer, esta casa ' + change + ' moedas, como ' + from + '.'
}

function affected(g: Table, at: number, active: Active): Offer | undefined {
  const route = routeOf(g)
  const pos = route.ids[at]
  const base = route.tiles[at]
  switch (active.event) {
    case 'blackout':
      if (base.kind === 'luck') return single('dark', 'Sem prêmio nem prejuízo.')
      break
    case 'storm':
      if (pos === 5) return single('market', 'Junte os ganhos da Feira e do Quiosque.', 3)
      if (pos === 4) return single('repair', 'Vocês consertam o telhado. Cada um ganha 3.', 3)
      break
    case 'research':
    case 'cuts':
      if (pos === (active.event === 'cuts' ? 12 : 11)) return single('help', 'Você e quem iniciou a pesquisa ganham 4.', 4)
      break
    case 'snake':
      if (pos === 2) return single('crossing', 'A Cobra Grande leva você até o Igarapé.', 0, 1)
      break
    case 'submerged':
    case 'monkeys': {
      const key = active.event === 'monkeys' ? 'swap' : 'echo'
      const other = copiedPrize(key, pos)
      if (other === undefined) break
      const copy = circuitTiles[other]
      return offer(copy.short, ...copy.outcomes.map((o) => event(key, prizeChange(key, pos), o.coins)))
    }
    case 'song':
      if (g.circuit?.specials && isForest(pos)) return single('calm', 'O canto do Uirapuru rende 3 moedas.', 3)
      if (isForest(pos) && base.kind === 'cost') return single('calm', 'O Uirapuru protege você do custo.')
      break
    case 'flock':
      if (at === active.at) {
        const hop = route.ids.indexOf(12) - at
        return single('taxi', 'As araras levam você mais ' + hop + (hop === 1 ? ' casa.' : ' casas.'), 2, hop)
      }
      break
    case 'warning':
      if (pos === 17 && g.round === active.round) return single('flood', 'O resgate leva você mais 4 casas.', 0, 4)
      break
    case 'low':
      if (pos === 20) return single('beach', 'Na vazante, o almoço vira um passeio grátis.', 4)
      break
    case 'spawn':
      if ([3, 15, 18, 19].includes(pos)) return single('swim', 'Os peixes dão carona de 2 casas.', 2, 2)
      break
  }
  // Sem sobrepor dois efeitos coletivos. As demais casas continuam disponíveis.
  return undefined
}

export function cityOffer(g: Table, pos: number, steps?: number, normal = true): Offer | undefined {
  const p = g.players[g.turn]
  const state = statusOf(g, p.id)
  const modern = !!g.circuit?.specials
  const active = g.circuit?.city?.active
  const hour = clockHour(g.round)
  const dark = night(g.round)
  if (normal && state.omen === 'matinta' && pos === state.coffee)
    return single('coffee', 'Sirva o café e avance mais 3 casas.', 2, 3)
  if (active) {
    const change = affected(g, pos, active)
    if (change) return change
  }
  const route = routeOf(g)
  const base = route.tiles[pos].outcomes[0]
  switch (route.ids[pos]) {
    case 0:
      if (modern) {
        if (!dark) return offer('Teatro', event('festival', 'Todos no Centro ganham 3 moedas.', 3), base)
        const ghost = event('ghost', 'Repita o movimento para a frente.', 1, steps)
        if (g.circuit?.specials?.blackout) return offer('Teatro', ghost, base)
        return offer('Teatro', ghost, event('blackout', 'As oito casas especiais ficam sem energia.', 3), base)
      }
      if (dark) return offer('Visagem', event('ghost', steps === undefined
        ? 'A visagem repete o número de passos do dado.'
        : 'A visagem repete seus ' + steps + (steps === 1 ? ' passo.' : ' passos.'), 1, steps), base)
      break
    case 2:
      if (dark && !active) return single('snake', 'Até amanhecer, quem parar aqui avança 1.', 1, 1)
      if (!dark) return offer('Trânsito', event('rush', 'Na próxima vez, andar 4 ou mais custa 2.', 4), base)
      break
    case 3:
      if (hour === 18) return single('mother', 'A correnteza leva você à Ponta Negra.', 1, 3)
      if (hour === 12 && !active) return offer('Vazante', event('lily', 'Vá até a Ponta Negra.', 1, 3),
        event('low', 'O restaurante vira uma praia grátis.', 3))
      if (!dark) break
      return chant()
    case 4:
      if (!active) return offer('Tempestade', event('storm', 'O vento levou o telhado! Feira no Quiosque.', 2), base)
      break
    case 6:
      if (dark) return offer('Tropical', event('tropical', 'Se estiver só, corra mais 2 casas.', 2,
        g.players.some((q) => q !== p && q.pos === pos) ? 0 : 2), base)
      break
    case 9:
      if (!dark && !active) return offer('Na mata', event('curupira', 'Na próxima vez, 1 e 5 trocam de efeito.', 3),
        event('flock', 'As araras dão carona numa casa surpresa.', 2))
      break
    case 11:
      if (dark) return chant()
      if (!active) return offer('INPA', event('cuts', 'Ajuda no Jardim rende 4 para cada um.', 3),
        event('research', 'Ajuda aqui rende 4 para cada um.', 3))
      break
    case 12:
      if (dark) return offer('Coruja', owl(), base)
      if (!active) return offer('Reserva', event('beast', 'Todos na mata correm 2 casas.', 2, 2),
        event('song', 'O Uirapuru evita perdas na mata.', 3))
      break
    case 15: {
      if (hour !== 12 && hour !== 0) break
      const next = g.players.filter((q) => q !== p && q.laps === p.laps && q.pos > pos).map((q) => q.pos - pos)
      const last = trailing(g, p, pos)
      const ride = riverRide(last === p ? pos : last.pos, route)
      return offer('Boto', event('pink', 'Alcance quem está à frente na mesma volta.', 2, next.length ? Math.min(...next) : 0),
        event('dolphin', 'Quem está atrás ganha carona até a água, se estiver a até 5 casas.', 3, last === p ? ride : 0))
    }
    case 16:
      if (!dark && !active) return offer('Macacos', event('monkeys', 'Mercado e Feira trocam os prêmios.', 3), base)
      break
    case 17:
      if (dark) return offer('Navio', event('ship', 'Todos no Porto vão ao Encontro das Águas.', 3, 1), base)
      if (!active) return offer('Cheia', event('flood', 'O resgate leva você mais 4 casas.', 1, 4),
        event('warning', 'O Porto alaga na próxima rodada.', 3))
      return single('flood', 'O resgate leva você mais 4 casas.', 1, 4)
    case 18:
      if (!active && dark) return single('submerged', 'Até amanhecer, o Porto dá 2 moedas e o Encontro das Águas dá 3.', 4)
      if (!active && hour === 12) return single('spawn', 'Passeios no rio dão carona de 2 casas.', 4)
      break
    case 22:
      if (!active && dark) return offer('Apagão', event('blackout', 'Casas de sorte ficam sem prêmio nem perda.', 3), base)
      if (!dark) return offer('Festival', event('festival', 'Todos no Centro ganham 3 moedas.', 3), route.tiles[pos].outcomes[1])
      break
  }
}

const owl = () => event('owl', 'Veja o resultado de uma casa de sorte na próxima vez.', 2)
function chant() {
  return offer('Canto místico', event('urutau', 'Na próxima vez, você não perde moedas.', 2),
    event('matinta', 'Na próxima vez, sirva café para ganhar carona.', 2), owl())
}

export function coffeeStop(pos: number, route = routeOf({})) {
  return circuitSteps.map((s) => (pos + s) % route.length)
    .find((at) => [1, 5, 8, 11, 14, 16, 20, 21, 27, 32].includes(route.ids[at]))!
}

// Uma consulta não simula uma jogada. Sem um destino, não há previsão da coruja,
// gasto de ação, ajuste por saldo ou bônus de volta. O destino real usa previewTurn.
export function inspectSpace(g: Table, pos: number) {
  const base = routeOf(g).tiles[pos]
  check(Number.isInteger(pos) && base, 'Casa desconhecida.')
  const offer = g.circuit?.city && cityOffer(g, pos)
  return {
    tile: offer ? { ...base, outcomes: offer.outcomes } : base,
    source: pos, grant: offeredPower(g, pos), freeJam: freeTraffic(g, pos),
  }
}

export function previewTurn(g: Table, steps: number, power?: Power, target?: string, shift?: -2 | 2) {
  const p = g.players[g.turn]
  const city = g.circuit?.city
  const { tiles, length } = routeOf(g)
  const dice = city?.die !== undefined
  if (dice) check(city.die && city.die === steps, 'Jogue o dado e use o número sorteado.')
  let distance = steps
  if (power === 'paddle') {
    const q = paddleTargets(g).find((player) => player.id === target)
    check(dice && q && (shift === -2 || shift === 2), 'Escolha o peão e a direção do Remo.')
    const stop = paddleStop(g, q, shift)
    check(stop >= 0, 'O Remo não pode desfazer uma volta.')
    if (q === p) distance += shift
    else {
      // A prévia de caronas coletivas já considera o peão deslocado, sem alterar a sala.
      const moved = { ...q, pos: stop % length, laps: (q.laps ?? 0) + Math.floor(stop / length) }
      g = { ...g, players: g.players.map((player) => player === q ? moved : player) }
    }
  } else check(shift === undefined, 'Escolha o Remo para mover um peão.')
  const move = dice ? previewDistance(p, distance, tiles) : previewCircuit(p, steps)
  const { to, bonus } = move
  const state = statusOf(g, p.id)
  const swap = state.omen === 'curupira' && (distance === 1 || distance === 5)
  const source = swap ? (p.pos + 6 - distance) % length : to
  const base = tiles[source]
  const offer = city && cityOffer(g, source, swap ? 6 - distance : steps)
  let title = swap ? base.short : offer?.title
  let outcomes = offer?.outcomes ?? base.outcomes
  if (state.omen === 'owl' && state.prediction !== undefined && outcomes.length === 2) {
    const possible = circuitSteps.filter((s) => {
      const pos = (p.pos + s) % length
      return (cityOffer(g, pos, s)?.outcomes ?? tiles[pos].outcomes).length === 2
    })
    const first = possible.find((s) => tiles[(p.pos + s) % length].kind === 'luck') ?? possible[0]
    if (dice || steps === first) {
      title = 'Previsão'
      const known = outcomes[state.prediction]
      outcomes = [known.event ? known : event('forecast', known.text, known.coins)]
    }
  }
  const protectedNow = power === 'shield' || state.omen === 'urutau'
  const fee = state.omen === 'rush' && steps > 3 && !protectedNow ? 2 : 0
  const extra = power === 'boat' ? 2 : 0
  const balance = actionBalance(g, source, power)
  const canJam = balance.freeJam && !power && targets(g).length > 0
  let limited = false
  const discounts = outcomes.map(o => state.jam && !protectedNow ? Math.max(0, Math.min(2, o.coins)) : 0)
  const tile = city ? { ...move.tile, action: base.action, outcomes: outcomes.map((o, i) => {
    const ride = (o.extra ?? 0) + extra
    const crossing = !bonus && to + ride >= length
    const change = o.coins - discounts[i] - fee
    const coins = Math.max(protectedNow ? 0 : -p.cash - (crossing ? lapBonus : bonus), change)
    if (coins > change && !protectedNow) limited = true
    return { ...o, coins, ...(ride ? { extra: ride } : {}) }
  }) } : move.tile
  return { ...move, tile, title, ...balance, canJam, swap, source, discounts, limited, fee }
}
