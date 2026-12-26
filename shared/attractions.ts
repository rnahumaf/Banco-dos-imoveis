import { exits, nodeCount } from './routes'

// As duas melhorias repetem a atração com o valor correspondente à nova estrela.
type Kind =
  | 'market'
  | 'concert'
  | 'insurance'
  | 'parade'
  | 'lap'
  | 'wind'
  | 'tax'
  | 'repair'
  | 'exhibit'
  | 'gardens'
  | 'bells'
  | 'bridge'
  | 'flats'
  | 'sunday'
  | 'tram'
  | 'view'
  | 'cargo'
  | 'fort'
  | 'debt'
  | 'craft'
  | 'race'
  | 'trail'
  | 'coffee'
  | 'express'
type Attraction = { kind: Kind; title: string; amount: number; description: string }
type Entry = [Kind, string, number, (n: number) => string]
const catalog: Record<number, Entry> = {
  1: ['market', 'Feira do açaí', 12, (n) => `O dono ganha R$ ${n} por ilha no passaporte, incluindo esta.`],
  2: [
    'concert',
    'Concerto na floresta',
    5,
    (n) => `Todos avançam ou voltam até ${n} casas rumo ao teatro. O trajeto termina na entrada.`,
  ],
  4: [
    'insurance',
    'Luz na neblina',
    40,
    (n) => `O farol cobre até R$ ${n} do próximo aluguel que o dono tiver de pagar.`,
  ],
  5: ['parade', 'Bloco do Pelô', 1, (n) => `Todos entram no bloco e ganham +${n} na próxima rolagem.`],
  7: ['lap', 'Frevo na largada', 45, (n) => `O dono recebe mais R$ ${n} ao completar a próxima volta.`],
  8: ['wind', 'Vento nas dunas', 2, (n) => `O vento dá ao dono +${n} passos na próxima rolagem.`],
  10: [
    'tax',
    'Feira de livros',
    40,
    (n) => `O incentivo cultural abate até R$ ${n} do próximo IPTU do dono.`,
  ],
  11: [
    'repair',
    'Mutirão na lagoa',
    1,
    (n) =>
      `A equipe repara até ${n} ${n === 1 ? 'dano' : 'danos'} nos imóveis do dono. Sem danos, a prefeitura paga R$ ${n * 20}.`,
  ],
  13: [
    'exhibit',
    'Noite no museu',
    45,
    (n) => `Os ingressos rendem ao dono mais R$ ${n} no próximo aluguel que receber.`,
  ],
  14: [
    'gardens',
    'Troca de mudas',
    12,
    (n) => `O dono ganha R$ ${n} por bairro onde tem imóveis, incluindo este.`,
  ],
  16: [
    'bells',
    'Sinos de Brasília',
    20,
    (n) => `Os sinos anunciam uma doação. O dono recebe R$ ${n * 2} e cada rival, R$ ${n}.`,
  ],
  17: [
    'bridge',
    'Ponte aberta',
    1,
    (n) => `O dono ganha ${n} ${n === 1 ? 'passe gratuito' : 'passes gratuitos'} para o atalho da direita.`,
  ],
  19: [
    'flats',
    'Janelas acesas',
    8,
    (n) => `Noite de ocupação máxima. O dono ganha R$ ${n} por imóvel ativo, até seis imóveis.`,
  ],
  20: [
    'sunday',
    'Domingo na Paulista',
    60,
    (n) => `O próximo Passeio do dono rende mais R$ ${n}, além do bônus normal.`,
  ],
  22: [
    'tram',
    'Bondinho da Lapa',
    3,
    (n) => `O bondinho traz o rival de maior patrimônio até ${n} casas em direção aos Arcos.`,
  ],
  23: [
    'view',
    'Vista do Corcovado',
    35,
    (n) =>
      `O dono recebe R$ ${n} pelas fotos. A pausa para admirar a vista corta a próxima rolagem pela metade, arredondada para cima.`,
  ],
  24: [
    'cargo',
    'Cais das especiarias',
    25,
    (n) => `O dono recebe R$ ${n} pelo carregamento e mais R$ 10 por rival no bairro.`,
  ],
  26: [
    'fort',
    'Muralha do forte',
    1,
    (n) =>
      `O forte impede ${n === 1 ? 'o próximo dano' : 'os próximos ' + n + ' danos'} nos imóveis do dono.`,
  ],
  27: [
    'debt',
    'Tesouro de Ouro Preto',
    70,
    (n) =>
      `O tesouro quita até R$ ${n} das dívidas do dono. Se não houver dívida, rende R$ ${Math.floor(n / 2)}.`,
  ],
  29: [
    'craft',
    'Oficina de pedra-sabão',
    35,
    (n) => `O dono ganha um desconto de até R$ ${n} na próxima melhoria paga.`,
  ],
  30: [
    'race',
    'Corrida das emas',
    5,
    (n) => `Na próxima rolagem, o dono avança no mínimo ${n} casas, mesmo com um dado.`,
  ],
  32: [
    'trail',
    'Rota das cachoeiras',
    30,
    (n) => `O guia dá ao dono um carimbo que falta no passaporte. Se já estiver completo, paga R$ ${n}.`,
  ],
  33: [
    'coffee',
    'Café do porto',
    2,
    (n) => `O café tira a lentidão do dono e dá +${n} passos na próxima rolagem.`,
  ],
  35: [
    'express',
    'Bilhete expresso',
    30,
    (n) => `O dono ganha uma passagem gratuita pelo atalho e R$ ${n} na próxima volta.`,
  ],
}
const cityEffects: Partial<Record<Kind, [number, (n: number) => string]>> = {
  market: [30, (n) => `A feira rende R$ ${n} ao dono.`],
  bridge: [30, (n) => `O dono ganha até R$ ${n} de desconto na próxima melhoria paga.`],
  trail: [1, (n) => `O dono ganha ${n} ${n === 1 ? 'passo extra' : 'passos extras'} na próxima rolagem.`],
  express: [30, (n) => `O dono recebe mais R$ ${n} ao completar a próxima volta.`],
}
export function attraction(i: number, level: number, city = false): Attraction {
  const [kind, title, initial, description] = catalog[i]
  const [base, describe] = (city && cityEffects[kind]) || [initial, description]
  const amount = base + level * (base < 10 ? 1 : Math.ceil(base / 2))
  const name = city && kind === 'express' ? 'Frete expresso' : title
  return { kind, title: name, amount, description: describe(amount) }
}

export type Perks = {
  slow?: boolean
  checkpoint?: boolean
  delay?: number
  boost?: number
  minimum?: number
  passes?: number
  lap?: number
  stroll?: number
  tax?: number
  cover?: number
  income?: number
  protection?: number
  discount?: number
}
export type Parade = { id: string; from: number; path: number[] }
export type Special = {
  serial: number
  tile: number
  owner: string
  level: number
  detail: string
  moves?: Parade[]
}

// Usa a pista real nos dois sentidos. Um empate favorece a saída adiante.
// Não inclui viagens, porque só se embarca ao terminar uma rolagem normal.
const neighbors = Array.from({ length: nodeCount }, (_, i) => exits(i))
for (let i = 0; i < nodeCount; i++) for (const j of exits(i)) neighbors[j].push(i)
export function toward(from: number, target: number, limit: number) {
  const previous = new Map<number, number>([[from, from]])
  const queue = [from]
  for (const i of queue) {
    if (i === target) break
    for (const next of neighbors[i]) {
      if (previous.has(next)) continue
      previous.set(next, i)
      queue.push(next)
    }
  }
  const path: number[] = []
  for (let i = target; i !== from; i = previous.get(i)!) path.unshift(i)
  return path.slice(0, limit)
}

export function adjustedSteps(raw: number, perks?: Perks) {
  const result =
    perks?.slow || perks?.checkpoint
      ? Math.ceil(raw / 2)
      : Math.max(raw + (perks?.boost ?? 0), perks?.minimum ?? 0)
  return Math.max(1, result - (perks?.delay ?? 0))
}
export function activePerks(p: Perks = {}) {
  return [
    p.delay && 'Barraca · um passo a menos na próxima jogada',
    p.checkpoint && 'Batida policial · metade da próxima rolagem',
    p.slow && 'Vista do Corcovado · metade da próxima soma, arredondada para cima',
    p.boost &&
      `+${p.boost} ${p.boost === 1 ? 'passo' : 'passos'} ${p.slow || p.checkpoint ? 'após a lentidão' : 'na próxima rolagem'}`,
    p.minimum &&
      `Mínimo de ${p.minimum} passos ${p.slow || p.checkpoint ? 'após a lentidão' : 'na próxima rolagem'}`,
    p.passes && `${p.passes} ${p.passes === 1 ? 'atalho grátis' : 'atalhos grátis'}`,
    p.lap && `+R$ ${p.lap} na próxima volta`,
    p.stroll && `+R$ ${p.stroll} no próximo Passeio`,
    p.tax && `Até R$ ${p.tax} de desconto no próximo IPTU`,
    p.cover && `Cobertura de até R$ ${p.cover} no próximo aluguel`,
    p.income && `+R$ ${p.income} no próximo aluguel recebido`,
    p.protection && `Proteção contra ${p.protection} ${p.protection === 1 ? 'dano' : 'danos'}`,
    p.discount && `Desconto de até R$ ${p.discount} na próxima melhoria`,
  ].filter((t): t is string => typeof t === 'string')
}
