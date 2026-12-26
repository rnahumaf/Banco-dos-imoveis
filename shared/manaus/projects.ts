import { check, log, money, type Game, type Room } from '../game'
import { cityEvent } from './business'
import { travelOptions } from './economy'
import { places, routes } from './map'
import type { CityAction, Route } from './model'
import { residentAt } from './residents'

export const dimensions = ['Cultura', 'Natureza', 'Comunidade', 'Desenvolvimento'] as const
export type Dimension = (typeof dimensions)[number]
export type Stage = {
  kind: 'participação' | 'trabalho' | 'entrega'
  tile: number
  title: string
  detail: string
  actions: number
  cost: number
}
type Effects = { demand: number; environment: number; community: number; income: number }
export type Blueprint = {
  id: string
  name: string
  dimension: Dimension
  tile: number
  description: string
  effects: Effects
  stages: Stage[]
}
export type Project = {
  id: string
  owner: string
  /** Índice da próxima etapa. Quando chega ao fim, aguarda o fechamento do ciclo. */
  stage: number
  started: number
  last: number
  recognized?: number
  contributions: { id: string; amount: number; cycle: number; stage: number }[]
  payments?: number
  lastPayment?: number
}

type Task = [tile: number, cost: number, title: string, detail: string]
function stages(meet: Task, work: Task, delivery: Task): Stage[] {
  const kinds = ['participação', 'trabalho', 'entrega'] as const
  return [meet, work, delivery].map(([tile, cost, title, detail], i) => ({
    tile, cost, title, detail, kind: kinds[i], actions: i === 1 ? 2 : 1,
  }))
}

export const catalog: Blueprint[] = [
  {
    id: 'casarao', name: 'Café cultural do casarão', dimension: 'Cultura', tile: 24,
    description: 'Um casarão do Centro abre o salão para artistas locais. Os saraus atraem clientes e hóspedes.',
    effects: { demand: 12, environment: 0, community: 3, income: 12 },
    stages: stages(
      [0, 45, 'Reunir artistas no Largo', 'Combine com os artistas a programação do salão e reserve as datas.'],
      [2, 115, 'Montar o palco móvel', 'Prepare o tablado e os refletores na oficina do Teatro.'],
      [24, 55, 'Abrir o café cultural', 'Entregue o palco no casarão da pousada e receba o primeiro sarau.'],
    ),
  },
  {
    id: 'festival', name: 'Festival de rua', dimension: 'Cultura', tile: 7,
    description: 'As barracas da feira acompanham a programação de rua em Flores e ampliam o movimento no comércio.',
    effects: { demand: 15, environment: 0, community: 2, income: 9 },
    stages: stages(
      [7, 50, 'Definir o circuito', 'Percorra os acessos da Arena com os grupos de dança e defina o percurso.'],
      [1, 100, 'Construir as barracas', 'Trabalhe com os feirantes nas estruturas desmontáveis para os expositores.'],
      [7, 60, 'Inaugurar o circuito', 'Leve as barracas à Arena e organize a primeira apresentação.'],
    ),
  },
  {
    id: 'igarape', name: 'Igarapé recuperado', dimension: 'Natureza', tile: 34,
    description: 'O viveiro abastece os mutirões de plantio na margem do igarapé em Flores.',
    effects: { demand: 5, environment: 5, community: 2, income: 5 },
    stages: stages(
      [31, 35, 'Mapear a margem', 'Reúna os moradores no Bosque da Ciência para localizar os trechos sem vegetação.'],
      [9, 105, 'Preparar as mudas', 'Trabalhe no viveiro do MUSA e separe as espécies para a margem.'],
      [34, 50, 'Plantar em Flores', 'Entregue as mudas e acompanhe o plantio com a equipe do bairro.'],
    ),
  },
  {
    id: 'janauari', name: 'Proteção do Janauari', dimension: 'Natureza', tile: 12,
    description: 'Os pilotos adotam um canal sinalizado para as visitas ao igapó e protegem os bancos de vitórias-régias.',
    effects: { demand: 7, environment: 5, community: 1, income: 8 },
    stages: stages(
      [3, 45, 'Reunir os pilotos', 'Defina o roteiro do levantamento com os pilotos que saem do Porto.'],
      [12, 105, 'Sinalizar o canal', 'Instale as boias, registre as passagens livres e desenhe a carta de navegação.'],
      [17, 45, 'Entregar a carta', 'Treine as equipes da Marina do Davi no uso da nova rota.'],
    ),
  },
  {
    id: 'horta', name: 'Horta comunitária', dimension: 'Comunidade', tile: 15,
    description: 'Famílias da Compensa cultivam em conjunto e abastecem as cozinhas do bairro.',
    effects: { demand: 4, environment: 3, community: 5, income: 5 },
    stages: stages(
      [15, 35, 'Organizar as famílias', 'Divida a área dos canteiros e combine os turnos de irrigação.'],
      [1, 95, 'Montar kits de plantio', 'Separe sementes, adubo e ferramentas com os produtores da feira.'],
      [15, 50, 'Entregar os kits', 'Volte à Compensa, distribua as ferramentas e abra os canteiros.'],
    ),
  },
  {
    id: 'cozinha', name: 'Cozinha dos bairros', dimension: 'Comunidade', tile: 27,
    description: 'Uma cozinha na Cachoeirinha oferece refeições e compra ingredientes direto dos produtores.',
    effects: { demand: 8, environment: 1, community: 5, income: 8 },
    stages: stages(
      [4, 40, 'Montar o cardápio', 'Escolha os pratos com cozinheiras e comerciantes do Mercado Adolpho Lisboa.'],
      [26, 110, 'Preparar as cestas', 'Receba e separe os ingredientes que chegam à Panair.'],
      [27, 50, 'Servir as refeições', 'Entregue as cestas à cozinha e abra o atendimento da vizinhança.'],
    ),
  },
  {
    id: 'frete', name: 'Frete sustentável', dimension: 'Desenvolvimento', tile: 29,
    description: 'A central do Distrito Industrial reúne entregas e aproveita a viagem de volta dos caminhões.',
    effects: { demand: 11, environment: 3, community: 1, income: 18 },
    stages: stages(
      [29, 65, 'Combinar janelas de carga', 'Junte as empresas do Distrito e identifique os caminhões que voltam vazios.'],
      [30, 145, 'Consolidar as cargas', 'Trabalhe na Ceasa, confira os volumes e prepare a primeira carga compartilhada.'],
      [29, 55, 'Entregar a carga', 'Volte ao galpão com os volumes e coloque a central de fretes em operação.'],
    ),
  },
  {
    id: 'oficina', name: 'Oficina de bicicletas', dimension: 'Desenvolvimento', tile: 44,
    description: 'Uma oficina em Alvorada passa a manter as bicicletas dos entregadores da região.',
    effects: { demand: 9, environment: 2, community: 3, income: 15 },
    stages: stages(
      [20, 55, 'Escutar os entregadores', 'Identifique as peças que mais faltam nas entregas em torno da rodoviária.'],
      [8, 130, 'Montar a bancada', 'Receba as ferramentas no aeroporto e monte a bancada de manutenção.'],
      [44, 60, 'Abrir a oficina', 'Entregue a bancada em Alvorada e faça a primeira revisão de bicicletas.'],
    ),
  },
]

type State = Pick<Game, 'manaus'>
type ProjectAction = Extract<CityAction, { type: 'project' }>
type Offer = Omit<Stage, 'kind'> & { disabled?: string }
const byId = new Map(catalog.map((b) => [b.id, b]))
const support = 35
const installment = 12
const payments = 5

function findProject(g: State, id: string, owner: string) {
  return g.manaus?.projects.find((p) => p.id === id && p.owner === owner)
}

/** A etapa sempre vem da partida. O cliente só escolhe a iniciativa e, se houver apoio, seu titular. */
export function projectOffer(g: Game | Room, id: string, project: string, owner = id): Offer {
  const blueprint = byId.get(project)
  check(blueprint, 'Escolha um projeto disponível.')
  const city = g.manaus
  const p = g.players.find((player) => player.id === id)
  const state = findProject(g, project, owner)
  const index = state?.stage ?? 0
  const stage = blueprint.stages[index]
  if (!stage) {
    const status = state?.recognized ? 'Projeto reconhecido.' : 'Aguarde o fechamento do ciclo.'
    return { title: blueprint.name, tile: blueprint.tile, detail: status, actions: 0, cost: 0, disabled: status }
  }
  const donations = state?.contributions.filter((c) => c.stage === index) ?? []
  const funded = donations.reduce((sum, c) => sum + c.amount, 0)
  const cost = stage.cost - funded
  const helping = id !== owner
  const offer: Offer = helping
    ? {
        title: 'Apoiar ' + blueprint.name,
        detail: `O apoio reduz o custo desta etapa. Ganhe 1 de reputação e, após o reconhecimento, ${money(installment)} por ciclo ativo durante ${payments} ciclos.`,
        tile: stage.tile,
        cost: support,
        actions: 1,
      }
    : {
        title: stage.title,
        detail: stage.detail + (funded ? ` O apoio cobriu ${money(funded)} desta etapa.` : ''),
        tile: stage.tile,
        cost,
        actions: stage.actions,
      }
  if (!city || !p || p.out || g.status !== 'playing' || g.stage !== 'explore' || g.players[g.turn]?.id !== id)
    offer.disabled = 'Aguarde sua vez.'
  else if (helping && (!state || !g.players.some((q) => q.id === owner && !q.out)))
    offer.disabled = 'Esse projeto não está em andamento.'
  else if (helping && state?.contributions.some((c) => c.id === id))
    offer.disabled = 'Você já apoiou este projeto.'
  else if (helping && cost < support) offer.disabled = 'A etapa já recebeu todo o apoio necessário.'
  else if (!helping && state && state.last >= g.round) offer.disabled = 'Continue no próximo ciclo.'
  else if (!helping && stage.kind === 'trabalho' && city.worked)
    offer.disabled = 'Você já trabalhou neste ciclo.'
  else if (p.pos !== offer.tile) offer.disabled = `Vá até ${places[stage.tile].name}.`
  else if (city.actions < offer.actions) offer.disabled = 'Faltam pontos de ação.'
  else if (p.cash < offer.cost) offer.disabled = 'Falta dinheiro para esta etapa.'
  return offer
}

export function projectAction(g: Game, id: string, action: ProjectAction) {
  const { project, owner = id } = action
  const offer = projectOffer(g, id, project, owner)
  if (offer.disabled) check(false, offer.disabled)
  const p = g.players[g.turn]
  const city = g.manaus!
  const blueprint = byId.get(project)!
  let state = findProject(g, project, owner)
  const local = residentAt(offer.tile)
  p.cash -= offer.cost
  city.actions -= offer.actions
  if (id !== owner) {
    state!.contributions.push({ id, amount: offer.cost, cycle: g.round, stage: state!.stage })
    city.journals[id].reputation++
    const who = g.players.find((q) => q.id === owner)!
    log(g, `${p.name} contribuiu com ${money(offer.cost)} para ${blueprint.name}, de ${who.name}.`)
    return
  }
  if (!state) {
    state = { id: project, owner, started: g.round, last: g.round, stage: 0, contributions: [] }
    city.projects.push(state)
  }
  const stage = blueprint.stages[state.stage]
  if (stage.kind === 'trabalho') city.worked = true
  state.last = g.round
  state.stage++
  log(g, `${p.name} · ${blueprint.name} · ${stage.title} com ${local.name} · ${money(offer.cost)}`)
}

/** O motor chama esta função depois do último turno, uma vez por ciclo com atividade. */
export function closeProjects(g: Game) {
  for (const state of g.manaus!.projects) {
    const blueprint = byId.get(state.id)!
    if (state.stage !== blueprint.stages.length || state.last > g.round) continue
    if (!state.recognized) {
      const owner = g.players.find((p) => p.id === state.owner && !p.out)
      if (!owner || state.last - state.started < blueprint.stages.length - 1) continue
      state.recognized = g.round
      log(g, `${owner.name} recebeu reconhecimento em ${blueprint.dimension} por ${blueprint.name}.`)
    }
    // Conte fechamentos ativos, sem acumular pagamentos durante ausências da mesa.
    if (!state.contributions.length || state.lastPayment === g.round || (state.payments ?? 0) >= payments) continue
    state.lastPayment = g.round
    state.payments = (state.payments ?? 0) + 1
    for (const contribution of state.contributions) {
      const partner = g.players.find((p) => p.id === contribution.id && !p.out)
      if (!partner) continue
      partner.cash += installment
      log(g, `${partner.name} recebeu ${money(installment)} pelo apoio a ${blueprint.name} (${state.payments}/${payments}).`)
    }
  }
}

export function releaseProjects(g: Game, removed: string) {
  const city = g.manaus!
  city.projects = city.projects.filter((p) => {
    // O serviço reconhecido já pertence à cidade e continua funcionando.
    if (p.owner !== removed || p.recognized) return true
    for (const contribution of p.contributions) {
      const partner = g.players.find((q) => q.id === contribution.id)
      if (!partner) continue
      partner.cash += contribution.amount
      log(g, `${partner.name} recebeu de volta ${money(contribution.amount)} pelo projeto interrompido.`)
    }
    return false
  })
}

export function legacyRank(g: State, id: string) {
  const earned = new Set<Dimension>()
  for (const p of g.manaus?.projects ?? []) {
    if (p.owner === id && p.recognized) earned.add(byId.get(p.id)!.dimension)
  }
  return earned.size
}

export function legacyWinners(g: Game | Room) {
  return g.players.filter((p) => !p.out && legacyRank(g, p.id) === dimensions.length).map((p) => p.id)
}

/** Cada serviço alcança o bairro da sede e os pontos da cadeia de produção e entrega. */
export function projectEffects(g: State, tile: number, districtOnly = false): Effects {
  const total = { demand: 0, environment: 0, community: 0, income: 0 }
  for (const p of g.manaus?.projects ?? []) {
    if (!p.recognized) continue
    const { tile: base, effects, stages } = byId.get(p.id)!
    const district = places[base].district === places[tile]?.district
    if (!district && (districtOnly || !stages.some((s) => s.tile === tile))) continue
    total.demand = Math.min(30, total.demand + effects.demand)
    total.community = Math.min(10, total.community + effects.community)
    total.environment = Math.min(10, total.environment + effects.environment)
    total.income = Math.min(40, total.income + effects.income)
  }
  return total
}

// Se o destino não couber no turno, pare em uma conexão que reduza a distância restante.
// Consulte os caminhos nas duas direções com a mesma fase do rio.
function toward(from: number, to: number, options: Route[], flood: boolean) {
  const direct = options.find((route) => route.path.at(-1) === to)
  if (direct) return direct
  const distance = new Map<number, number>()
  for (const { cost, path } of routes(to, places.length, flood)) {
    const end = path.at(-1)!
    if (!distance.has(end)) distance.set(end, cost)
  }
  let best: Route | undefined
  let gap = distance.get(from) ?? Infinity
  for (const route of options) {
    const left = distance.get(route.path.at(-1)!) ?? Infinity
    if (left < gap || (left === gap && best && route.fare < best.fare)) {
      best = route
      gap = left
    }
  }
  return best
}

export function planProject(g: Game, id: string, preference: number): CityAction | undefined {
  const city = g.manaus
  const p = g.players[g.turn]
  if (!city || !city.actions || g.status !== 'playing' || g.stage !== 'explore' || p.id !== id) return
  const owned = city.projects.filter((state) => state.owner === id)
  const pending: { plan: Blueprint; stage: Stage; index: number }[] = []
  const start = Math.abs(Math.trunc(preference))
  // Um bit por dimensão. O multiplicador ímpar percorre as 16 combinações
  // e distribui as duas alternativas mesmo entre os seis primeiros assentos.
  const choices = (start * 11) % 16
  for (let i = 0; i < dimensions.length; i++) {
    const slot = (i + start) % dimensions.length
    const dimension = dimensions[slot]
    const options = catalog.filter((b) => b.dimension === dimension)
    const begun = owned.find((state) => byId.get(state.id)!.dimension === dimension)
    const plan = begun ? byId.get(begun.id)! : options[(choices >> slot) & 1]
    const index = begun?.stage ?? 0
    const stage = plan.stages[index]
    if (!stage || begun?.last === g.round || stage.actions > city.actions) continue
    if (stage.kind === 'trabalho' && city.worked) continue
    pending.push({ plan, stage, index })
  }
  const flood = cityEvent(g.round).flood
  const options = travelOptions(p.pos, city.remaining, flood).filter((route) => route.fare <= p.cash)
  const work = { type: 'invest', operation: 'work', tile: p.pos } as const
  for (const { plan, stage } of pending.sort((a, b) => b.index - a.index)) {
    const offer = projectOffer(g, id, plan.id)
    if (p.cash < offer.cost) {
      if (!city.worked) return work
      continue
    }
    if (p.pos === stage.tile && !offer.disabled) return { type: 'project', project: plan.id }
    if (!options.length) continue
    const route = toward(p.pos, stage.tile, options, flood)
    if (!route) continue
    if (p.cash < offer.cost + route.fare && !city.worked) return work
    return { type: 'move', path: route.path, express: route.express }
  }
}
