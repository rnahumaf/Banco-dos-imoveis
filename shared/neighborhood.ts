import { exits, forks, totalSteps, type Trip, type Way } from './routes'
import type { Game, Player } from './game'
import type { Inside } from './venues'

export type Activity = 'market' | 'notes' | 'sums' | 'square'
type Resident = [name: string, role: string, kind: Activity, mission: string, target: number, line: string]
export const residents: Resident[] = [
  [
    'Rosa',
    'Guia',
    'square',
    'Mapa da baía',
    1,
    'O mapa da baía perdeu a cor de tanto pegar sol. Pode entregar uma cópia nova no mercado?',
  ],
  [
    'Dito',
    'Camelô',
    'market',
    'Instrumento da Lia',
    2,
    'A Lia esqueceu o instrumento na feira. Pode levar até o teatro?',
  ],
  [
    'Lia',
    'Musicista',
    'notes',
    'Flores para o bis',
    4,
    'O bis vai ser à luz de velas. Pode levar estas flores para a Joana enfeitar o farol?',
  ],
  [
    'Bento',
    'Organizador',
    'square',
    'Fitas da festa',
    5,
    'O vento levou as fitas da festa. Pode buscar outras com o Neto no Pelourinho?',
  ],
  [
    'Joana',
    'Faroleira',
    'sums',
    'Lentes do farol',
    5,
    'Preciso polir a lente antes de anoitecer. Pode buscar uma flanela no Pelourinho?',
  ],
  [
    'Neto',
    'Percussionista',
    'notes',
    'Couro para os tambores',
    7,
    'Vai ter ensaio de maracatu. Pode entregar o couro dos tambores no Marco Zero?',
  ],
  [
    'Luzia',
    'Produtora',
    'square',
    'Convite do festival',
    8,
    'A Luz trabalha até tarde. Pode levar o convite do festival para ela na praia?',
  ],
  [
    'André',
    'Passista',
    'notes',
    'Sombrinhas de frevo',
    8,
    'O bloco chegou à praia sem as sombrinhas. Pode levar este pacote para a Luz?',
  ],
  [
    'Luz',
    'Vendedora',
    'market',
    'Água de coco',
    10,
    'O pessoal da praça está ensaiando no sol. Leva uma água de coco pra turma?',
  ],
  [
    'Sandro',
    'Aviador',
    'square',
    'Diário de bordo',
    11,
    'Deixei meu diário na última viagem. Pode procurar na Pampulha?',
  ],
  [
    'Elisa',
    'Livreira',
    'sums',
    'Livro de receitas',
    11,
    'Encontrei uma receita antiga entre as páginas de um livro. Pode mostrar ao Hugo?',
  ],
  [
    'Hugo',
    'Restaurador',
    'notes',
    'Azulejos da lagoa',
    13,
    'Faltam uns azulejos azuis na restauração. Pode conferir a cor no museu?',
  ],
  [
    'Rita',
    'Fiscal',
    'square',
    'Nota da exposição',
    14,
    'Ficou uma nota da exposição na minha mesa. Pode entregar para a florista?',
  ],
  [
    'Juca',
    'Curador',
    'sums',
    'Moldura do museu',
    14,
    'O quadro de orquídeas já tem moldura. Pode levar ao jardim?',
  ],
  [
    'Bela',
    'Florista',
    'market',
    'Sementes do Cerrado',
    16,
    'Essas sementes só florescem depois da chuva. Pode levar um pacote para a Célia?',
  ],
  [
    'Caio',
    'Piloto',
    'square',
    'Fotos da capital',
    17,
    'Tirei fotos da capital lá do alto. Pode separar as da ponte para o Ivo?',
  ],
  [
    'Célia',
    'Corista',
    'notes',
    'Partitura da catedral',
    17,
    'O coral vai cantar na inauguração da passarela. Pode levar a partitura para o Ivo?',
  ],
  [
    'Ivo',
    'Engenheiro',
    'sums',
    'Maquete da ponte',
    19,
    'Terminei uma maquete desmontável. Pode levar as peças para a arquiteta do Copan?',
  ],
  [
    'Gil',
    'Mestre-sala',
    'square',
    'Estandarte do bloco',
    20,
    'A comissão de frente já saiu. Pode entregar o estandarte na Paulista antes do desfile?',
  ],
  [
    'Elô',
    'Arquiteta',
    'sums',
    'Planta do Copan',
    20,
    'O Beto quer desenhar o Copan de memória. Pode emprestar esta planta para ele?',
  ],
  [
    'Beto',
    'Camelô',
    'market',
    'Lembrança da avenida',
    22,
    'Guardei um cartão da avenida para o Noel. Pode levar até a roda de samba?',
  ],
  [
    'Sol',
    'Marinheira',
    'square',
    'Vela da regata',
    23,
    'O barco rasgou a vela na chegada. Pode deixar o tecido com a Iara?',
  ],
  [
    'Noel',
    'Sambista',
    'notes',
    'Cavaquinho do samba',
    23,
    'A vista lá do alto merece uma serenata. Pode levar meu cavaquinho até o Cristo?',
  ],
  [
    'Iara',
    'Fotógrafa',
    'market',
    'Retrato do Corcovado',
    1,
    'Prometi uma foto da cidade ao Dito. Pode entregar quando passar na feira?',
  ],
  [
    'Chico',
    'Estivador',
    'market',
    'Encomenda do cais',
    26,
    'Chegou uma encomenda com o selo do forte. Pode entregar ao Pedro?',
  ],
  [
    'Ana',
    'Barqueira',
    'square',
    'Remo da canoa',
    26,
    'O remo do barco tem um entalhe antigo. Pode mostrar ao historiador do forte?',
  ],
  [
    'Pedro',
    'Historiador',
    'sums',
    'Mapa antigo do forte',
    7,
    'Este mapa mostra como era o porto. Pode levar uma cópia para a turma do Marco Zero?',
  ],
  [
    'Téo',
    'Colecionador',
    'sums',
    'Moedas da coleção',
    29,
    'Achei uma moeda com o brasão da cidade. Pode levar ao Zeca para ele fazer um molde?',
  ],
  [
    'Luísa',
    'Ourives',
    'square',
    'Pedra da mina',
    29,
    'Esta pedra tem um veio dourado. Pode pedir ao artesão da praça que confira?',
  ],
  [
    'Zeca',
    'Artesão',
    'market',
    'Escultura de pedra-sabão',
    13,
    'Terminei a escultura para a exposição. Pode levar para o Juca embalar?',
  ],
  [
    'Dora',
    'Bióloga',
    'sums',
    'Caderno das emas',
    32,
    'Anotei as pegadas que encontrei na trilha. Pode entregar o caderno ao guia da Chapada?',
  ],
  [
    'Flora',
    'Balonista',
    'square',
    'Bússola do balão',
    32,
    'Vi uma cachoeira nova do balão. Pode levar esta bússola ao guia da trilha?',
  ],
  [
    'Raul',
    'Guia',
    'market',
    'Álbum de cachoeiras',
    19,
    'Vou montar um álbum das cachoeiras. Pode deixar as fotos para a Elô no Copan?',
  ],
  [
    'Dona Cida',
    'Barista',
    'market',
    'Grãos de café',
    35,
    'O café desta safra tem cheiro de fruta. Pode levar uma amostra para a turma da estação?',
  ],
  [
    'Joel',
    'Agricultor',
    'square',
    'Cesta da safra',
    35,
    'Colhi as primeiras frutas do dia. Pode distribuir uma cesta na estação?',
  ],
  [
    'Nina',
    'Maestrina',
    'notes',
    'Apito da estação',
    1,
    'Vou usar um apito de trem no próximo ensaio. Pode procurar um na feira?',
  ],
]
export const activityNames: Record<Activity, string> = {
  market: 'Barraca de ofertas',
  notes: 'Desafio do bis',
  sums: 'Soma da sorte',
  square: 'Eventos da praça',
}
const offers = [
  { name: 'Tênis veloz', info: '+2 passos na próxima rolagem' },
  { name: 'Passe dourado', info: 'Um atalho grátis' },
  { name: 'Capa de chuva', info: 'Cobertura de até R$ 90 no próximo aluguel' },
]
const kitDiscount = 70
const cityOffers = [
  offers[0],
  { name: 'Kit de reforma', info: 'Até R$ ' + kitDiscount + ' de desconto na próxima melhoria paga' },
  offers[2],
]
export function offersFor(city = false) {
  return city ? cityOffers : offers
}
export const interventions = [
  {
    name: 'Balão clandestino',
    price: 85,
    detail: 'Um imóvel sorteado sofre um incêndio e recebe um dano. Pode ser o seu.',
  },
  {
    name: 'Mutirão de saúde',
    price: 35,
    detail: 'Os dois menores patrimônios ficam livres da lentidão e dos atrasos da barraca.',
  },
  {
    name: 'Arrastão na praia',
    price: 50,
    detail: 'Os dois maiores patrimônios perdem até R$ 60 cada, inclusive você se estiver entre eles.',
  },
  {
    name: 'Batida policial',
    price: 40,
    detail: 'Todos andam metade dos passos na próxima jogada, com arredondamento para cima.',
  },
]
export const prize = 90,
  taskReward = 60,
  itemCost = 25
export type Walk = { tiles: number[]; index: number; inside?: Inside }
export type Mission = { from: number; target: number }
export type Visit = 'enter' | 'buy' | 'mission' | 'race' | 'deal' | 'event' | 'pass' | 'work'
export type StreetAction =
  | { type: 'step'; index: number }
  | { type: 'extend'; way: Way }
  | { type: 'door'; tile: number; enter: boolean }
  | { type: 'choose'; tile: number; option: number | 'undo' }
  | { type: 'visit'; mode: Visit; option?: number }
  | { type: 'solve'; roundId: number; answer: number[] }
  | { type: 'raceEnd' }
export type Report = {
  turn: number
  personal?: string
  title: string
  detail: string
  tile?: number
  fire?: boolean
}
export type Race = {
  id: number
  serverTime?: number
  host: string
  kind: 'notes' | 'sums'
  board: number[]
  target: number
  starts: number
  ends: number
  winner?: string
  closed?: boolean
  botTime?: number
}
export type Draw = (n: number) => number

// Uma bifurcação só libera o trecho seguinte depois da escolha. O jogador ainda pode voltar.
export function openRoad(last: Trip, visited: number[], way?: Way): Walk {
  const tiles = visited.slice()
  let at = tiles.at(-1) ?? last.from
  while (tiles.length < totalSteps(last)) {
    const next = exits(at)
    if (next.length === 2 && way === undefined) break
    at = next[way ?? 0]
    way = undefined
    tiles.push(at)
    if (forks.includes(at)) break
  }
  return { tiles, index: visited.length }
}
export function pendingTurn(walk: Walk, trip: Trip) {
  return (
    walk.index === walk.tiles.length - 1 &&
    walk.tiles.length < totalSteps(trip) &&
    forks.includes(walk.tiles[walk.index])
  )
}
export const isShortcut = (from: number, to: number) => forks.includes(from) && exits(from)[1] === to

export function createRace(
  id: number,
  host: string,
  kind: Race['kind'],
  now: number,
  pick: Draw,
  practice: boolean,
): Race {
  const mix = (values: number[]) => {
    for (let i = values.length - 1; i > 0; i--) {
      const j = pick(i + 1)
      ;[values[j], values[i]] = [values[i], values[j]]
    }
    return values
  }
  const board = mix(Array.from({ length: kind === 'notes' ? 6 : 18 }, (_, i) => i + 1)).slice(
    0,
    kind === 'notes' ? 6 : 9,
  )
  const target =
    kind === 'sums'
      ? mix([...board])
          .slice(0, 3)
          .reduce((a, b) => a + b, 0)
      : 0
  const starts = now + (practice ? 1000 : 4000)
  return {
    id,
    host,
    kind,
    board,
    target,
    starts,
    ends: starts + (kind === 'notes' ? 15000 : 24000),
    botTime: practice ? starts + (kind === 'notes' ? 8000 : 13000) + pick(4500) : undefined,
  }
}
export function solves(race: Race, indices: number[]) {
  if (
    !Array.isArray(indices) ||
    indices.length !== (race.kind === 'notes' ? 6 : 3) ||
    new Set(indices).size !== indices.length
  )
    return false
  if (!indices.every((i) => Number.isInteger(i) && i >= 0 && i < race.board.length)) return false
  return race.kind === 'notes'
    ? indices.every((n, i) => race.board[n] === i + 1)
    : indices.reduce((sum, i) => sum + race.board[i], 0) === race.target
}
export function trade(p: Player, option: number, pick: Draw, city = false) {
  const perks = (p.perks ??= {})
  p.cash -= itemCost
  const item = offersFor(city)[option]
  if (pick(10) < 7) {
    perks.delay = (perks.delay ?? 0) + 1
    return {
      title: item.name + ' com defeito',
      detail: 'Você pagou R$ ' + itemCost + ' e perdeu tempo. Um passo a menos na próxima jogada.',
    }
  }
  if (option === 0) perks.boost = (perks.boost ?? 0) + 2
  if (option === 1) {
    if (city) perks.discount = (perks.discount ?? 0) + kitDiscount
    else perks.passes = (perks.passes ?? 0) + 1
  }
  if (option === 2) perks.cover = (perks.cover ?? 0) + 90
  return { title: item.name, detail: 'Funcionou! ' + item.info + '.' }
}
export function affect(g: Game, participants: Player[], option: number, pick: Draw): Omit<Report, 'turn'> {
  const title = interventions[option].name
  if (option === 0) {
    const choices = Object.keys(g.lots)
      .map(Number)
      .filter((i) => (g.lots[i].damage ?? 0) < 2)
    const tile = choices[pick(choices.length)]
    const lot = g.lots[tile]
    const owner = participants.find((p) => p.id === lot.owner)
    if (owner?.perks?.protection) {
      owner.perks.protection--
      return { title, tile, detail: 'A muralha protegeu o imóvel de ' + owner.name + '.' }
    }
    lot.damage = (lot.damage ?? 0) + 1
    return {
      title,
      tile,
      fire: true,
      detail:
        lot.damage === 2
          ? 'O incêndio interditou o imóvel até o reparo.'
          : 'O incêndio reduziu o aluguel pela metade até o reparo.',
    }
  }
  if (option === 1) {
    const people = participants.slice(-2)
    for (const p of people)
      if (p.perks) {
        delete p.perks.slow
        delete p.perks.checkpoint
        delete p.perks.delay
      }
    return { title, detail: people.map((p) => p.name).join(' e ') + ' ficaram livres de atrasos e lentidão.' }
  }
  if (option === 2) {
    const detail =
      participants
        .slice(0, 2)
        .map((p) => {
          const debit = Math.min(60, p.cash)
          p.cash -= debit
          return p.name + ' perdeu R$ ' + debit
        })
        .join('. ') + '.'
    return { title, detail }
  }
  for (const p of participants) {
    const perks = (p.perks ??= {})
    perks.checkpoint = true
  }
  return { title, detail: 'Todos andam metade dos passos na próxima jogada.' }
}
