import { circuitLaps, landmarks, routeOf, lapBonus, type Outcome } from '../../shared/circuit'
import {
  coffeeStop, events, offeredPower, powerStops, powers, prizeChange, statusOf, targets,
  type EventKey, type Power, type previewTurn,
} from '../../shared/circuit-events'
import type { Room } from '../../shared/game'

export type Trip = ReturnType<typeof previewTurn>
export const reasons = [
  'Apresentação no Teatro', 'Venda de frutas', 'Passagem de ônibus', 'Passeio de canoa',
  'Venda de uma pulseira', 'Venda de suco', 'Vitória no vôlei', 'Recepção de turistas',
  'Compra de um lanche', 'Plantio de árvores', 'Partida de futebol', 'Cuidado com os peixes-bois',
  'Descoberta de uma orquídea', 'Aluguel dos binóculos', 'Venda da colheita', 'Foto dos botos',
  'Venda de cheiro-verde', 'Passagem de barco', 'Passeio de barco', 'Corrida de canoas',
  'Almoço no rio', 'Venda de bananas', 'Dança na festa', 'Venda de um cartão-postal',
  'Visita guiada à Matriz', 'Leitura de histórias', 'Aluguel de guarda-sóis', 'Compra de uma tapioca',
  'Venda de sorvete', 'Aluguel de bicicleta', 'Cuidado com as araras', 'Análise da água do rio',
  'Proteção dos ninhos', 'Venda de açaí', 'Venda de fotos', 'Transporte de passageiros',
]

export const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n)
export const coins = (n: number) => n + (Math.abs(n) === 1 ? ' moeda' : ' moedas')
export const stepsText = (n: number) => n + (n === 1 ? ' casa' : ' casas')
const list = new Intl.ListFormat('pt-BR', { type: 'disjunction' })

function location(id: number, short = false) {
  const feminine = [2, 4, 6, 8, 10, 13, 16, 21, 23, 24, 25, 26, 28, 29].includes(id)
  return (feminine || short && id === 19 ? 'na ' : 'no ') + (short ? landmarks[id].short : landmarks[id].name)
}

export function place(at: number, route = routeOf({})) {
  return location(route.ids[at])
}

export function refill(power: Power, extended = false) {
  const stops = powerStops[power].filter(id => extended || id < 24)
  return 'Ganhe outra ao parar ' + list.format(stops.map(id => location(id, power === 'paddle' && id !== 4))) + '.'
}

export function cardUse(power: Power, room: Room, free = false) {
  if (free) return 'Você não gasta carta. Se enviar Trânsito, não pode usar outra ação neste turno.'
  return 'A carta ' + powers[power].name + ' não volta sozinha. ' + refill(power, room.circuit?.size === 36)
}

export function cardEffect(power: Power, dice = true) {
  if (!dice && power === 'shield') return 'Você não perde moedas nesta casa e fica livre do Trânsito até sua próxima vez.'
  return powers[power].help
}

export function handChange(trip: Trip, power: Power) {
  const name = powers[power].name
  if (!trip.spent) return 'Trânsito grátis. Você mantém suas cartas.'
  if (power === trip.grant) return 'Você gasta a carta ' + name + ' e recebe outra igual nesta casa.'
  const left = trip.hand.filter(k => k !== trip.grant)
  const rest = left.length ? (left[0] === 'boat' ? ' e guarda a ' : ' e guarda o ') + powers[left[0]].name : ''
  return 'Você gasta a carta ' + name + rest + '.'
}

export function pickup(room: Room, at: number, trip?: Trip) {
  const gift = offeredPower(room, at)
  if (!gift) return ''
  const name = powers[gift].name
  if (trip?.spent === gift) return gift === 'paddle' ? 'Usar o Remo aqui não dá outro Remo.' : ''
  if (trip?.grant) return 'Você ganha a carta ' + name + '.'
  const hand = statusOf(room, room.players[room.turn].id).hand
  if (hand.includes(gift)) return gift !== 'paddle' && trip && !trip.spent ?
    'Você já tem ' + name + '. Se usar essa carta agora, ganha outra igual aqui.' :
    'Você já tem ' + name + '. Só cabe uma carta de cada tipo.'
  if (hand.length >= 2) return 'Esta casa dá ' + name + ', mas você já tem duas cartas. Gaste uma para abrir espaço.'
  return 'Parar aqui dá a carta ' + name + '.'
}

export function trafficRule(room: Room) {
  return targets(room).length
    ? 'Aqui você pode enviar Trânsito mesmo sem ter a carta. É a única ação extra que poderá usar neste turno.'
    : 'Aqui o Trânsito é grátis, mas todos os outros peões já estão no trânsito ou têm Escudo.'
}

export function nextBalance(room: Room, trip: Trip, o: Outcome) {
  const actor = room.players[room.turn]
  const size = routeOf(room).length
  const lap = trip.bonus || (trip.to + (o.extra ?? 0) >= size ? lapBonus : 0)
  const end = !!lap && (actor.laps ?? 0) + 1 >= circuitLaps
  return { lap, end, cash: actor.cash + o.coins + lap, stop: (trip.to + (o.extra ?? 0)) % size }
}

export function modifiers(room: Room, trip: Trip, power?: Power) {
  const state = statusOf(room, room.players[room.turn].id)
  const info: string[] = []
  if (trip.swap) info.push('O Curupira trocou o efeito desta casa pelo de ' + routeOf(room).tiles[trip.source].name + '.')
  if (state.omen === 'owl' && trip.title === 'Previsão') info.push('A coruja já revelou o resultado. Não haverá outro sorteio.')
  const protectedNow = power === 'shield' || state.omen === 'urutau'
  if (state.omen === 'urutau') info.push('O urutau impede perdas nesta jogada.')
  if (state.jam) {
    const cut = Math.max(...trip.discounts)
    info.push(protectedNow ? 'A proteção bloqueia o Trânsito.' : !cut ? 'Sem prêmio, o Trânsito não tira moedas.' :
      'O valor já inclui o desconto de ' + (trip.discounts.some(n => n !== cut) ? 'até ' : '') +
      coins(cut) + ' do Trânsito de ' + state.jam + '. O bônus de volta fica inteiro.')
  }
  if (trip.fee) info.push('O valor já inclui a taxa de 2 moedas da Djalma Batista.')
  if (trip.limited) info.push('Você só paga o que tem. O saldo não fica abaixo de zero.')
  return info.join(' ')
}

const rules: Record<EventKey, string> = {
  urutau: 'Na próxima jogada, você não perde moedas.',
  matinta: 'Na próxima jogada, pare na casa do café para ganhar 2 moedas e avançar mais 3 casas.',
  owl: 'Na próxima vez, a coruja revela o resultado se houver duas opções.',
  ghost: 'Depois do Teatro, ande de novo o número do dado.',
  ship: 'Todos no Porto vão ao Encontro das Águas.',
  mother: 'A correnteza leva seu peão até a Ponta Negra.',
  tropical: 'Se estiver só na praia, avance mais 2 casas.',
  snake: 'Siga até o Igarapé. Até as 6h, quem parar na Ponte também avança 1 casa.',
  submerged: 'Até as 6h, seis casas mudam de valor. O Porto dá 2 moedas e o Encontro das Águas dá 3.',
  beast: 'Todos os peões na mata avançam 2 casas.',
  curupira: 'Na próxima jogada, se andar 1 casa, recebe o efeito da 5ª. Se andar 5, recebe o da 1ª.',
  song: 'Até sua próxima vez, ninguém paga pelos binóculos da Torre.',
  flock: 'As araras vão pousar na Lanchonete, na Arena ou no Bosque. Quem parar lá primeiro ganha 2 moedas e vai até o próximo canto.',
  warning: 'Na próxima rodada, quem parar no Porto avança mais 4 casas.',
  lily: 'As vitórias-régias levam seu peão até a Ponta Negra.',
  monkeys: 'Até sua próxima vez, o Mercado dá 1 moeda e a Feira de artesanato dá 2.',
  research: 'Se alguém parar no Bosque antes da sua próxima vez, cada um ganha 4 moedas.',
  dolphin: 'O último peão avança até a próxima casa de água se ela estiver a até 5 casas.',
  pink: 'Seu peão alcança o próximo peão na mesma volta, se houver um à frente.',
  flood: 'O resgate leva seu peão mais 4 casas.',
  blackout: 'Até sua próxima vez, as casas de sorte não dão nem cobram moedas.',
  storm: 'O Quiosque dá 3 moedas. Se alguém parar na Feira antes da sua próxima vez, vocês dois ganham 3 moedas cada.',
  cuts: 'Se alguém parar no Jardim antes da sua próxima vez, cada um ganha 4 moedas.',
  spawn: 'Até sua próxima vez, quem parar no Igarapé, nos Botos, no Encontro ou na Canoa ganha 2 moedas e avança mais 2 casas.',
  rush: 'Na próxima vez, tirar 4, 5 ou 6 no dado custa 2 moedas.',
  festival: 'Cada pessoa no Centro ganha 3 moedas.',
  repair: 'Quem consertou a Feira e quem perdeu o telhado ganham 3 moedas cada.',
  low: 'Até sua próxima vez, o restaurante dá 4 moedas em vez de cobrar 2.',
  help: 'Quem ajudou e quem começou a pesquisa ganham 4 moedas cada.',
  coffee: 'O café da Matinta dá uma carona de 3 casas.',
  taxi: 'As araras levam o peão até o próximo canto do tabuleiro.',
  crossing: 'A Cobra Grande leva o peão da Ponte até o Igarapé.',
  calm: 'O canto do uirapuru deixa os binóculos de graça.',
  beach: 'A praia apareceu. Quem almoçar aqui ganha 4 moedas.',
  market: 'As bancas da Feira vieram para o Quiosque. As vendas das duas rendem 3 moedas.',
  echo: 'Até as 6h, o Porto dá 2 moedas e o Encontro das Águas dá 3.',
  swim: 'Os peixes levam o barco mais 2 casas.',
  dark: 'Durante o apagão, esta casa não dá nem cobra moedas.',
  swap: 'O Mercado agora dá 1 moeda e a Feira dá 2.',
  forecast: 'A coruja já revelou o valor desta parada.',
}

export function eventRule(key: EventKey, source: number, outcome?: Outcome, trip?: Trip, boat = false, route = routeOf({})) {
  if (key === 'echo' || key === 'swap') return prizeChange(key, route.ids[source]) || rules[key]
  const ride = (outcome?.extra ?? 0) - (boat ? 2 : 0)
  if (trip && key === 'ghost') return 'A visagem faz seu peão andar mais ' + stepsText(ride) + '.'
  if (trip && key === 'tropical' && !ride) return 'Já há outro peão na praia. Você fica aqui.'
  if (trip && key === 'pink' && !ride) return 'Ninguém à frente nesta volta. Seu peão fica aqui.'
  if (key === 'matinta') {
    const stop = coffeeStop(((trip?.to ?? source) + (outcome?.extra ?? 0)) % route.length, route)
    return 'Na próxima jogada, pare ' + place(stop, route) + ' para ganhar 2 moedas e avançar mais 3 casas.'
  }
  return rules[key]
}

export function eventName(key: EventKey) {
  return ({ owl: 'Coruja', tropical: 'Vulto', rush: 'Trânsito', matinta: 'Matinta' } as Partial<Record<EventKey, string>>)[key] ?? events[key]
}
