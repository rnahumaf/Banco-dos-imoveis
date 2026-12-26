import type { Player } from './game'
import { residents, type Report, type Walk } from './neighborhood'
import { puzzleFor } from './venueGames'

export type Inside = { tile: number; variant: number; picks: number[] }
export type Setting =
  'theater' | 'coffee' | 'agency' | 'station' | 'market' | 'atelier' | 'harbor' | 'gallery' | 'plaza'

// O índice acompanha board e residents. Estes espaços também funcionam antes da compra.
const venues: [Setting, string, string][] = [
  ['plaza', 'Pavilhão da baía', 'Já viu a baía iluminada? Vamos acender as lanternas do pavilhão.'],
  ['market', 'Banca do Ver-o-Peso', 'O barco da feira vai sair. Ainda falta pesar uma encomenda.'],
  [
    'theater',
    'Palco do Teatro Amazonas',
    'A cortina vai subir e o palco está às escuras. Me ajuda na mesa de luz?',
  ],
  ['plaza', 'Tenda dos baloeiros', 'Os balões voltam ao anoitecer. Vamos iluminar a pista de pouso.'],
  ['atelier', 'Oficina do farol', 'As lentes estão limpas. Falta acender a fileira de lâmpadas.'],
  ['atelier', 'Oficina do Pelô', 'O ensaio começa já. Preciso de luz nos seis cantos do salão.'],
  ['plaza', 'Coreto de verão', 'O pessoal já chegou. Vamos acender as luzes do coreto?'],
  ['plaza', 'Salão do frevo', 'Repare nos fios das lanternas. O bloco entra quando todas acenderem.'],
  ['market', 'Quiosque de Ponta Negra', 'O pessoal do quiosque encomendou frutas para os sucos.'],
  ['harbor', 'Terminal de embarque', 'Duas malas ficaram no terminal. Vamos levá-las até o portão?'],
  ['gallery', 'Livraria da praça', 'A mostra de gravuras chegou. Separei três paredes para as obras.'],
  ['atelier', 'Ateliê da lagoa', 'Para conferir os tons dos azulejos, preciso de todas as luzes acesas.'],
  [
    'gallery',
    'Salão da prefeitura',
    'A cidade recebeu três gravuras. Pode distribuir as obras pelo salão?',
  ],
  ['gallery', 'Galeria do museu', 'Cada obra exige um espaço diferente. Me ajuda a montar a exposição?'],
  ['market', 'Banca do jardim', 'Separei a colheita do pomar. A encomenda precisa sair no peso certo.'],
  ['harbor', 'Hangar panorâmico', 'O avião já está na pista. Vamos buscar as duas malas no hangar.'],
  ['atelier', 'Sala do coral', 'Os interruptores do salão estão interligados. Vamos preparar o ensaio.'],
  ['atelier', 'Oficina da ponte', 'Trouxe o painel da ponte. Falta iluminar o último trecho.'],
  [
    'plaza',
    'Barracão do desfile',
    'Sem luz na passarela não tem desfile. Dá uma olhada nos interruptores?',
  ],
  [
    'agency',
    'Imobiliária do Copan',
    'Três clientes vieram conhecer as salas. Quero que todos saiam daqui com uma chave.',
  ],
  ['market', 'Feira da Paulista', 'A feira fecha logo. Você consegue separar o pedido da última freguesa?'],
  ['harbor', 'Clube de regatas', 'As malas da tripulação ficaram em dois pontos do cais.'],
  ['plaza', 'Salão dos Arcos', 'O samba começa assim que as lanternas dos Arcos acenderem.'],
  [
    'gallery',
    'Galeria do Corcovado',
    'Vou expor as fotos da cidade. Cada ampliação pede uma parede diferente.',
  ],
  ['harbor', 'Armazém das Docas', 'Deixaram duas malas no armazém. Encontre o caminho até o barco.'],
  ['harbor', 'Cais das canoas', 'Antes de soltar a corda, precisamos embarcar as duas malas.'],
  ['gallery', 'Sala do forte', 'O acervo do forte saiu da reserva. Onde cabem as três obras?'],
  ['gallery', 'Sala da coleção', 'Separei três obras da coleção para expor. Vamos escolher as paredes?'],
  [
    'atelier',
    'Oficina da mina',
    'Cada lâmpada interfere nas vizinhas. A bancada precisa de luz por inteiro.',
  ],
  ['atelier', 'Ateliê da praça', 'O pó de pedra cobre tudo. Vamos acender as luzes antes de começar.'],
  ['gallery', 'Centro de visitantes', 'Chegaram as fotos das emas. Há três espaços para a exposição.'],
  ['harbor', 'Galpão do balão', 'O vento está bom para voar. Faltam as malas que ficaram no galpão.'],
  ['market', 'Empório da Chapada', 'A equipe da trilha pediu uma cesta de frutas para a caminhada.'],
  ['coffee', 'Café do Museu', 'O café acabou de passar. Você prepara a próxima xícara?'],
  ['market', 'Armazém da colheita', 'A safra encheu o armazém. Me ajuda a pesar a primeira encomenda?'],
  [
    'station',
    'Estação da Luz',
    'O trem está na plataforma. O carrinho precisa buscar duas malas antes da partida.',
  ],
]
export function venueAt(tile: number) {
  const [setting, name, line] = venues[tile]
  const [host, role] = residents[tile]
  return { setting, name, line, host, role }
}

export const outcomes: Record<Setting, string> = {
  theater: 'A cortina subiu com os seis refletores acesos!',
  coffee: 'O café ficou no ponto, com a espuma por cima.',
  agency: 'Cada cliente recebeu a chave de uma sala dentro do orçamento.',
  station: 'As malas chegaram ao trem antes do apito de partida.',
  market: 'A encomenda saiu no peso certo e dentro do orçamento.',
  atelier: 'As seis lâmpadas acenderam. Agora dá para trabalhar!',
  harbor: 'As duas malas chegaram à área de embarque.',
  gallery: 'As três obras estão expostas, cada uma com a luz que precisa.',
  plaza: 'As lanternas acenderam. A festa pode começar!',
}

export function changeDoor(walk: Walk, tile: number, enter: boolean, turn = 0) {
  if (
    typeof enter !== 'boolean' ||
    !Number.isInteger(tile) ||
    !venues[tile] ||
    walk.tiles[walk.index] !== tile ||
    enter === !!walk.inside
  )
    return false
  // A mesma porta reabre o mesmo pedido durante toda a jogada.
  if (enter) walk.inside = { tile, variant: (turn + Math.floor(turn / 3) + tile) % 3, picks: [] }
  else delete walk.inside
  return true
}

type Benefit = 'cash' | 'income' | 'boost' | 'passes' | 'tax' | 'lap' | 'cover' | 'discount' | 'stroll'
type Payment = [title: string, cost: number, benefit: Benefit, amount: number]
const rewards: Record<Setting, [Payment, Payment]> = {
  theater: [
    ['Receber o cachê', 0, 'cash', 40],
    ['Ficar com a bilheteria', 0, 'income', 75],
  ],
  coffee: [
    ['Vender a bebida', 0, 'cash', 30],
    ['Levar o café', 8, 'boost', 3],
  ],
  agency: [
    ['Crédito de IPTU', 0, 'tax', 55],
    ['Contrato de reforma', 15, 'discount', 80],
  ],
  station: [
    ['Comprar dois passes', 22, 'passes', 2],
    ['Despachar as malas', 0, 'lap', 60],
  ],
  market: [
    ['Receber pela entrega', 0, 'cash', 35],
    ['Abastecer a mochila', 5, 'stroll', 55],
  ],
  atelier: [
    ['Cobrar o serviço', 0, 'cash', 35],
    ['Reservar material', 10, 'discount', 65],
  ],
  harbor: [
    ['Receber pelo frete', 0, 'cash', 35],
    ['Garantir passagem', 0, 'passes', 1],
  ],
  gallery: [
    ['Receber pela montagem', 0, 'cash', 35],
    ['Dividir os ingressos', 0, 'income', 70],
  ],
  plaza: [
    ['Receber pela festa', 0, 'cash', 30],
    ['Contratar cobertura', 10, 'cover', 65],
  ],
}
const cityRewards: typeof rewards = {
  ...rewards,
  station: [['Encomendar material', 22, 'discount', 85], rewards.station[1]],
  harbor: [rewards.harbor[0], ['Ganhar desconto', 0, 'discount', 45]],
}
const effects: Record<Benefit, (n: number) => string> = {
  cash: (n) => 'R$ ' + n + ' em dinheiro agora',
  income: (n) => 'R$ ' + n + ' a mais no próximo aluguel recebido',
  boost: (n) => '+' + n + ' passos na próxima rolagem sem lentidão',
  passes: (n) => (n === 1 ? 'Um atalho grátis' : n + ' atalhos grátis'),
  tax: (n) => 'Até R$ ' + n + ' de desconto no próximo IPTU',
  lap: (n) => 'R$ ' + n + ' a mais na próxima volta',
  cover: (n) => 'Até R$ ' + n + ' de cobertura no próximo aluguel a pagar',
  discount: (n) => 'Até R$ ' + n + ' de desconto na próxima melhoria paga',
  stroll: (n) => 'R$ ' + n + ' a mais no próximo Passeio',
}
export function workOffers(tile: number, city = false) {
  const options = city ? cityRewards : rewards
  return options[venueAt(tile).setting].map(([title, cost, benefit, amount]) => ({
    tile,
    title,
    cost,
    benefit,
    amount,
    detail: effects[benefit](amount),
  }))
}
export type WorkQuote = ReturnType<typeof workOffers>[number]

function workIn(walk: Walk, tile = walk.tiles[walk.index]) {
  const inside = walk.inside
  if (tile !== walk.tiles[walk.index] || !inside || inside.tile !== tile) return
  return workAt(inside)
}

export function chooseWork(walk: Walk, tile: number, option: number | 'undo') {
  const game = workIn(walk, tile)
  if (!game) return false
  const { picks } = walk.inside!
  if (option === 'undo') {
    if (!picks.length) return false
    picks.pop()
    return true
  }
  if (game.done || !game.available.includes(option)) return false
  if (game.kind === 'lights' && picks.includes(option)) picks.splice(picks.indexOf(option), 1)
  else picks.push(option)
  return true
}

export function quoteWork(walk: Walk, option: number, city = false): WorkQuote | undefined {
  if ((option !== 0 && option !== 1) || !workIn(walk)?.done) return
  return workOffers(walk.tiles[walk.index], city)[option]
}

export function performWork(player: Player, quote: WorkQuote): Omit<Report, 'turn'> {
  const { tile, cost, benefit, amount, detail } = quote
  player.cash -= cost
  if (benefit === 'cash') player.cash += amount
  else {
    const perks = (player.perks ??= {})
    perks[benefit] = (perks[benefit] ?? 0) + amount
  }
  const { name, setting } = venueAt(tile)
  return {
    tile,
    title: name,
    detail: outcomes[setting] + (cost ? ' Custo de R$ ' + cost + '. ' : ' ') + detail + '.',
  }
}

export function workAt(inside: Inside) {
  if (venues[inside.tile]) return puzzleFor(venueAt(inside.tile).setting, inside)
}
