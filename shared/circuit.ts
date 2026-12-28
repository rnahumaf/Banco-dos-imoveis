import { check, HOUR, log, type Game, type Player } from './game'
import type { Advance, City, EventKey, Power, SideEffect } from './circuit-events'
import type { Specials } from './specials'
import { resolveCity } from './circuit-play'

export const circuitSteps = [1, 2, 3, 4, 5]
export const circuitLaps = 3
export const lapBonus = 8
export const automaticSteps = 4
export const startingCoins = 20

export type Outcome = { text: string; coins: number; label?: string; event?: EventKey; extra?: number }
export type CircuitTile = {
  name: string
  short: string
  action: string
  kind: 'gain' | 'cost' | 'luck'
  outcomes: Outcome[]
}
export type CircuitMove = {
  n: number
  round?: number
  id: string
  name: string
  from: number
  to: number
  steps: number
  laps: number
  bonus: number
  result: Outcome
  automatic: boolean
  power?: Power
  shift?: -2 | 2
  target?: string
  granted?: Power
  effects?: SideEffect[]
  notice?: string
}
// Ausente nas salas da V13, que continuam com as casas e os sorteios originais.
export type Circuit = { specials?: Specials; last?: CircuitMove; city?: City; size?: 36 }

function stop(name: string, short: string, action: string, coins: number, text: string): CircuitTile {
  return { name, short, action, kind: coins > 0 ? 'gain' : 'cost', outcomes: [{ text, coins }] }
}
type Chance = [label: string, coins: number, text: string]
function luck(name: string, short: string, action: string, high: Chance, low: Chance): CircuitTile {
  const outcomes = [high, low].map(([label, coins, text]) => ({ label, coins, text }))
  return { name, short, action, kind: 'luck', outcomes }
}

// Do canto inferior esquerdo, em sentido horário. Cada lado começa em uma esquina.
export const circuitTiles: CircuitTile[] = [
  stop('Teatro Amazonas', 'Teatro', 'Faça uma apresentação', 4, 'O público aplaudiu sua apresentação!'),
  stop('Mercado Adolpho Lisboa', 'Mercado', 'Venda frutas', 2, 'Você vendeu uma cesta de frutas.'),
  stop('Ponte Rio Negro', 'Ponte', 'Atravesse de ônibus', -2, 'Você pagou a passagem de ônibus.'),
  luck('Igarapé', 'Igarapé', 'Passeie de canoa',
    ['Cheia', 8, 'Na cheia, você levou turistas de canoa!'],
    ['vazante', -2, 'Na vazante, você pagou um guia.']),
  stop('Feira de artesanato', 'Feira', 'Venda uma pulseira', 1, 'Você vendeu uma pulseira de sementes.'),
  stop('Quiosque de sucos', 'Suco', 'Venda suco', 2, 'Você vendeu suco de cupuaçu.'),

  stop('Praia da Ponta Negra', 'Ponta Negra', 'Jogue vôlei', 3, 'Você ganhou o torneio de vôlei na areia!'),
  luck('Aeroporto Eduardo Gomes', 'Aeroporto', 'Receba turistas',
    ['Turistas', 10, 'Você guiou um grupo de turistas!'],
    ['atraso', -4, 'O voo atrasou. Você pagou mais pelo estacionamento.']),
  stop('Lanchonete', 'Lanche', 'Compre um lanche', -2, 'Você comprou um sanduíche de tucumã.'),
  stop('Parque do Mindu', 'Mindu', 'Plante árvores', 2, 'Você ajudou a plantar árvores.'),
  luck('Arena da Amazônia', 'Arena', 'Jogue futebol',
    ['Gol', 6, 'Você marcou o gol da vitória!'],
    ['bola furada', -2, 'A bola furou e você pagou o conserto.']),
  stop('Bosque da Ciência', 'Bosque', 'Cuide dos peixes-bois', 1, 'Você ajudou a cuidar dos peixes-bois.'),

  stop('Jardim Botânico da Reserva Ducke', 'Jardim', 'Descubra uma flor', 3, 'Você descobriu uma orquídea rara!'),
  stop('Torre de observação', 'Torre', 'Alugue binóculos', -2, 'Você alugou binóculos.'),
  stop('Pomar de cupuaçu', 'Pomar', 'Venda cupuaçu', 3, 'Você vendeu a colheita de cupuaçu.'),
  luck('Mirante dos botos', 'Botos', 'Fotografe um boto',
    ['Foto', 10, 'Sua foto de um boto ganhou um prêmio!'],
    ['sem boto', -4, 'Você alugou a câmera, mas o boto sumiu.']),
  stop('Horta comunitária', 'Horta', 'Venda cheiro-verde', 1, 'Você vendeu um maço de cheiro-verde.'),
  stop('Porto da Ceasa', 'Porto', 'Pegue o barco', -1, 'Você comprou uma passagem de barco.'),

  luck('Encontro das Águas', 'Encontro', 'Guie um passeio',
    ['Barco cheio', 8, 'O barco lotou!'],
    ['um turista', 1, 'Só um turista veio ao passeio.']),
  luck('Passeio de canoa', 'Canoa', 'Corra de canoa',
    ['Vitória', 8, 'Você venceu a corrida de canoas!'],
    ['remo quebrado', -2, 'Seu remo quebrou e você alugou outro.']),
  stop('Restaurante flutuante', 'Refeição', 'Coma no flutuante', -2, 'Você pagou pelo tambaqui assado.'),
  stop('Feira da Banana', 'Banana', 'Venda bananas', 2, 'Você vendeu um cacho de bananas.'),
  luck('Largo de São Sebastião', 'Largo', 'Dance na festa',
    ['Show', 6, 'Sua dança animou a festa!'],
    ['conserto', -2, 'Você precisou consertar a fantasia.']),
  stop('Banca de lembranças', 'Lembranças', 'Venda um cartão', 1, 'Você vendeu um cartão-postal.'),
]

// Os números dos lugares são estáveis. A posição do peão é a ordem no percurso da sala.
export const landmarks = [...circuitTiles,
  stop('Igreja da Matriz', 'Matriz', 'Guie uma visita', 2, 'Você guiou uma visita à Matriz.'),
  stop('Biblioteca Pública', 'Biblioteca', 'Conte uma história', 3, 'Você contou uma história sobre o rio.'),
  luck('Praia da Lua', 'Praia da Lua', 'Alugue guarda-sóis',
    ['Sol', 6, 'O sol apareceu e você alugou todos os guarda-sóis.'],
    ['chuva', -2, 'Choveu e você pagou o transporte dos guarda-sóis.']),
  stop('Café regional', 'Café', 'Compre uma tapioca', -1, 'Você comprou uma tapioca com queijo.'),
  stop('Sorveteria', 'Sorveteria', 'Venda sorvete de açaí', 2, 'Você vendeu sorvete de açaí.'),
  stop('Ciclovia da orla', 'Ciclovia', 'Alugue uma bicicleta', -2, 'Você alugou uma bicicleta para passear na orla.'),
  stop('Viveiro de araras', 'Viveiro', 'Cuide das araras', 2, 'Você alimentou as araras.'),
  stop('Laboratório do INPA', 'Laboratório', 'Examine a água do rio', 3, 'Você examinou uma amostra de água do rio.'),
  luck('Lago das tartarugas', 'Lago', 'Ajude as tartarugas',
    ['Ninhos', 7, 'Você encontrou os ninhos e ganhou um prêmio.'],
    ['cerca', -2, 'Você pagou o conserto da cerca dos ninhos.']),
  stop('Açaizal', 'Açaizal', 'Colha açaí', 2, 'Você vendeu uma cesta de açaí.'),
  stop('Mirante do pôr do sol', 'Mirante', 'Venda fotografias', 3, 'Você vendeu fotos do pôr do sol.'),
  luck('Cais das lanchas', 'Cais', 'Leve passageiros',
    ['Lotação', 8, 'Todos os lugares da lancha foram vendidos.'],
    ['motor', -3, 'O motor parou e você pagou o reparo.']),
]
function route(ids: number[]) {
  return { ids, tiles: ids.map(id => landmarks[id]), length: ids.length }
}
const original = route(circuitTiles.map((_, id) => id))
const vertical = route([
  0, 1, 24, 25, 26, 27, 28, 29, 2, 3, 4, 5,
  6, 7, 8, 9, 10, 11,
  12, 13, 14, 30, 31, 32, 33, 34, 35, 15, 16, 17,
  18, 19, 20, 21, 22, 23,
])
export const routeOf = (g: { circuit?: Circuit }) => g.circuit?.size === 36 ? vertical : original
export type CircuitRoute = ReturnType<typeof routeOf>

type Traveler = Pick<Player, 'pos' | 'laps'>
export const circuitProgress = (p: Traveler, size = circuitTiles.length) => (p.laps ?? 0) * size + p.pos
export function previewCircuit(p: Traveler & Pick<Player, 'cash'>, steps: number) {
  check(circuitSteps.includes(steps), 'Escolha de 1 a 5 casas.')
  return previewDistance(p, steps)
}
export function previewDistance(p: Traveler & Pick<Player, 'cash'>, steps: number, tiles = circuitTiles) {
  const next = p.pos + steps
  const to = next % tiles.length
  const crossed = next >= tiles.length
  const bonus = crossed ? lapBonus : 0
  const laps = (p.laps ?? 0) + Number(crossed)
  const available = p.cash + bonus
  let tile = tiles[to]
  // O aviso e a chegada usam o mesmo custo, inclusive quando faltam moedas.
  if (tile.outcomes.some((o) => o.coins < -available)) {
    const outcomes = tile.outcomes.map((o) => o.coins < -available
      ? { ...o, coins: available ? -available : 0, text: available ? 'Você usou suas últimas moedas.' : 'Você não perdeu moedas.' }
      : o)
    tile = { ...tile, outcomes }
  }
  return {
    from: p.pos, to, steps, tile, bonus, laps, finishes: laps >= circuitLaps,
  }
}

// Os dois colegas do treino e os perfis equivalentes da simulação só consultam as prévias.
export function bestCircuitStep(player: Player, fast: boolean) {
  let best = -Infinity
  let steps = 1
  for (const n of circuitSteps) {
    if (fast && n < 4) continue
    const { tile, bonus } = previewCircuit(player, n)
    const gain = bonus + tile.outcomes.reduce((sum, result) => sum + result.coins, 0) / tile.outcomes.length
    if (gain >= best) {
      best = gain
      steps = n
    }
  }
  return steps
}

function compare(a: Player, b: Player) {
  return b.cash - a.cash || (b.laps ?? 0) - (a.laps ?? 0) || b.pos - a.pos
}
export const circuitTie = (a: Player, b: Player) => compare(a, b) === 0
type Standings = Pick<Game, 'players' | 'circuit'>
export const circuitRanking = (g: Standings) => [...g.players].sort(g.circuit?.specials ? (a, b) => b.cash - a.cash : compare)
export function circuitWinners(g: Standings) {
  const order = circuitRanking(g)
  return order.filter((p) => g.circuit?.specials ? p.cash === order[0].cash : circuitTie(p, order[0]))
}

export function finishCircuit(g: Game) {
  g.status = 'finished'
  g.deadline = null
  g.turn = 0
  const winners = circuitWinners(g)
  const names = new Intl.ListFormat('pt-BR').format(winners.map((p) => p.name))
  const title = winners.length === 1 ? names + ' venceu' : 'Empate entre ' + names
  const coins = winners[0].cash
  log(g, title + ' com ' + coins + (Math.abs(coins) === 1 ? ' moeda!' : ' moedas!'))
}

export function nextTurn(g: Game, index: number, now: number) {
  if (index >= g.players.length) g.round++
  g.turn = index % g.players.length
  g.deadline = now + g.hours * HOUR
}

export function moveCircuit(g: Game, action: Advance, now: number, pick: (n: number) => number, automatic = false) {
  if (g.circuit?.city) {
    resolveCity(g, action, pick, automatic)
    if (g.circuit.city.die !== undefined) g.circuit.city.die = 0
    if (g.players.some((p) => (p.laps ?? 0) >= circuitLaps)) return finishCircuit(g)
    return nextTurn(g, g.turn + 1, now)
  }
  const p = g.players[g.turn]
  const { steps, from, to, tile, bonus, laps, finishes } = previewCircuit(p, action.steps)
  const result = tile.outcomes[tile.kind === 'luck' ? pick(tile.outcomes.length) : 0]
  const circuit = g.circuit!
  const n = (circuit.last?.n ?? 0) + 1
  circuit.last = { n, id: p.id, name: p.name, from, to, steps, laps, bonus, result, automatic }
  p.cash += result.coins + bonus
  p.pos = to
  p.laps = laps
  const change = (result.coins > 0 ? '+' : '') + result.coins
  const reward = bonus ? ' Bônus de volta +' + bonus + '.' : ''
  const title = automatic ? 'Jogada automática de ' + p.name : p.name
  log(g, title + ' · ' + tile.name + ' (' + change + ').' + reward)
  if (finishes) return finishCircuit(g)
  nextTurn(g, g.turn + 1, now)
}
