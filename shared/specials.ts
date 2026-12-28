import { night, type EventKey, type Table } from './circuit-events'
import type { Gesture, Launch } from './die'
import type { Circuit } from './circuit'

export const cards = {
  paddle: { name: 'Remo', text: 'Escolha um adversário. Jogue o dado de 4 faces para fazê-lo recuar.' },
  boat: { name: 'Lancha', text: 'Avance 2 casas.' },
  extra4: { name: 'Movimento extra 🎲 4', text: 'Jogue o dado de 4 faces e avance.' },
  extra6: { name: 'Movimento extra 🎲 6', text: 'Jogue o dado de 6 faces e avance.' },
  jam: { name: 'Trânsito', text: 'Um adversário perde a jogada comum do próximo turno.' },
  steal: { name: 'Roubo', text: 'Veja a mão de um adversário e escolha uma carta para você.' },
  discard: { name: 'Descarte', text: 'Um adversário perde metade das cartas, arredondando para cima. O descarte é aleatório.' },
}
export type Card = keyof typeof cards
export const cardKeys = Object.keys(cards) as Card[]
export const symbols = ['card', 'back', 'forward', 'gain', 'loss', 'nothing'] as const
export const specialReasons: Record<number, Record<typeof symbols[number], string>> = {
  1: {
    card: 'Brinde do feirante', back: 'Uma sacola ficou na banca', forward: 'Carona no caminhão da feira',
    gain: 'Venda de frutas', loss: 'Compra de uma cesta', nothing: 'Passeio pelos corredores',
  },
  4: {
    card: 'Presente da artesã', back: 'Uma peça ficou para trás', forward: 'Atalho entre as barracas',
    gain: 'Venda de pulseiras', loss: 'Compra de uma lembrança', nothing: 'Visita à exposição',
  },
  7: {
    card: 'Brinde da companhia', back: 'Volta ao balcão de bagagens', forward: 'Embarque no expresso',
    gain: 'Serviço de guia', loss: 'Diária do estacionamento', nothing: 'Espera pelo voo',
  },
  10: {
    card: 'Sorteio da torcida', back: 'Volta à bilheteria', forward: 'Carona no ônibus do time',
    gain: 'Prêmio do torneio', loss: 'Ingresso para o jogo', nothing: 'Treino aberto',
  },
  13: {
    card: 'Brinde do observatório', back: 'Trilha interditada', forward: 'Descida de tirolesa',
    gain: 'Venda de fotografias', loss: 'Aluguel de binóculos', nothing: 'Pausa para ver a paisagem',
  },
  16: {
    card: 'Agradecimento dos vizinhos', back: 'Volta para buscar o regador', forward: 'Carona na entrega da colheita',
    gain: 'Venda de cheiro-verde', loss: 'Compra de sementes', nothing: 'Visita aos canteiros',
  },
  19: {
    card: 'Brinde da regata', back: 'Correnteza contrária', forward: 'Correnteza a favor',
    gain: 'Prêmio da corrida', loss: 'Aluguel de um remo', nothing: 'Pausa no remanso',
  },
  22: {
    card: 'Sorteio do arraial', back: 'Volta para buscar a fantasia', forward: 'Cortejo pela praça',
    gain: 'Cachê pela apresentação', loss: 'Conserto da fantasia', nothing: 'Ensaio na praça',
  },
}
export const specialStops = Object.keys(specialReasons).map(Number)
export const instructions = {
  move: 'Dado comum', special: 'Dado especial', paddle: 'Remo',
  extra4: cards.extra4.name, extra6: cards.extra6.name,
  back: 'Recue', forward: 'Avance', gain: 'Ganhe moedas', loss: 'Pague moedas',
  card: 'Carta especial', nothing: 'Nada acontece',
}
export type Roll = Exclude<keyof typeof instructions, 'card' | 'nothing'>
export const sides = (kind: Roll) => ['paddle', 'extra4', 'forward', 'back'].includes(kind) ? 4 : 6
export function optionalDie(kind?: string): kind is 'extra4' | 'extra6' | 'paddle' {
  return kind === 'extra4' || kind === 'extra6' || kind === 'paddle'
}
export type RollResult = { kind: Roll; face: number; id: string; launch: Launch; sequence: number }
export type SpecialAction =
  | { type: 'throw'; motion: Gesture }
  | { type: 'destination'; delta: number; discard?: Card }
  | { type: 'keepCard' }
  | { type: 'playCard'; card: Card; target?: string }
  | { type: 'takeCard'; card: Card }
  | { type: 'endTurn' }
export type Specials = {
  hands: Record<string, Card[]>
  counts?: Record<string, number>
  jammed: string[]
  moved?: boolean
  played?: boolean
  pending?: { kind: Exclude<Roll, 'move'> | 'steal'; id: string; orientation?: number }
  rides: { id: string; steps: number; activate?: boolean }[]
  payments?: { id: string; at: number; coins: number }[]
  mayDiscard?: boolean
  blackout?: string
  roll?: RollResult
  sequence?: number
  deciding?: boolean
  notes: string[]
  event?: EventKey
}
export function deck(round: number) {
  return cardKeys.filter(key => key !== (night(round) ? 'jam' : 'steal'))
}
export function drawCard(round: number, pick: (count: number) => number) {
  const pool = deck(round)
  return pool[pick(pool.length)]
}
export const targeted = (key: Card) => ['paddle', 'jam', 'steal', 'discard'].includes(key)

export function opponents(g: Table, key: Card) {
  const s = g.circuit!.specials!
  return g.players.filter(({ id }, seat) => {
    if (seat === g.turn) return false
    if (key === 'jam') return !s.jammed.includes(id)
    if (key === 'steal' || key === 'discard') return (s.counts?.[id] ?? s.hands[id]?.length) > 0
    return key === 'paddle'
  })
}
export function available(g: Table) {
  const s = g.circuit!.specials!
  if (s.played || s.pending || s.deciding) return []
  const allowed = deck(g.round)
  return (s.hands[g.players[g.turn].id] ?? []).filter(key =>
    allowed.includes(key) && (!targeted(key) || opponents(g, key).length > 0))
}
export function canRoll(g: Table) {
  const s = g.circuit!.specials!
  return !s.moved && !s.jammed.includes(g.players[g.turn].id)
}

// Não serialize uma mão inteira para depois escondê-la no cliente.
export function privateCircuit(g: Table & { status: string }, id: string): Circuit {
  const circuit = g.circuit!
  const s = circuit.specials!
  const counts = Object.fromEntries(g.players.map(p => [p.id, Math.min(4, s.hands[p.id]?.length ?? 0)]))
  const hands: Specials['hands'] = {}
  if (g.status === 'playing' && g.players[g.turn].id === id) {
    if (s.pending?.kind === 'steal') hands[s.pending.id] = [...s.hands[s.pending.id]]
    else if (s.deciding && s.mayDiscard) hands[id] = [...s.hands[id]]
    else {
      const playable = available(g)
      if (playable.length) hands[id] = playable
    }
  }
  const specials = { ...s, counts, hands }
  if (g.players[g.turn]?.id !== id) {
    if (optionalDie(s.pending?.kind)) delete specials.pending
    delete specials.mayDiscard
  }
  return { ...circuit, specials }
}

// O treino e o relógio também lançam um corpo com velocidade e rotação.
export function simulatedGesture(seed: number): Gesture {
  const random = (range: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % (2 * range + 1) - range
  }
  return { aspect: 1000, x: random(800), z: random(800), rotation: [0, 0, 0, 10000],
    velocity: [random(1200), 400 + random(200), random(1200)], spin: [1800 + random(1000), random(2400), random(2600)] }
}

// Bots e relógio concluem inclusive os dados encadeados e um roubo já iniciado.
export function autoAction(g: Table, bot = false, seed = 1): SpecialAction {
  const s = g.circuit!.specials!
  if (s.pending?.kind === 'steal') return { type: 'takeCard', card: s.hands[s.pending.id][0] }
  if (s.deciding) return { type: 'destination', delta: 0 }
  if (!bot && optionalDie(s.pending?.kind)) return { type: 'keepCard' }
  if (s.pending || canRoll(g)) return { type: 'throw', motion: simulatedGesture(seed) }
  const card = bot && available(g)[0]
  if (!card) return { type: 'endTurn' }
  const [target] = opponents(g, card).sort((a, b) => b.cash - a.cash)
  return { type: 'playCard', card, ...(target && { target: target.id }) }
}
