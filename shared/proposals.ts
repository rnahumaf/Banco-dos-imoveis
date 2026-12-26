import { bill, board, check, log, money, nextTaxRound, RuleError, value, type Game, type Room } from './game'
import { places } from './manaus/map'

export type ProposalSide = { cash: number; tiles: number[] }
type Terms = { to: string; give: ProposalSide; want: ProposalSide }
export type Proposal = Terms & {
  id: number
  from: string
  expiresRound: number
  conditions: Record<number, { level: number; damage: number }>
}
type Response = { type: 'respond'; proposal: number; decision: 'accept' | 'decline' | 'cancel' }
export type ProposalAction = ({ type: 'propose' } & Terms) | Response

type State = Game | Room
const active = (g: State, id: string) => g.players.find((p) => p.id === id && !p.out)
const involved = (p: Proposal, id: string) => p.from === id || p.to === id
const properties = (p: Terms) => [...p.give.tiles, ...p.want.tiles]
export const propertyName = (g: State, i: number) => (g.manaus ? places[i] : board[i]).name

export function proposalValue(g: State, side: ProposalSide) {
  return side.cash + side.tiles.reduce((sum, i) => sum + value(g, i), 0)
}

function tradeCostError(g: State, id: string) {
  if (!g.manaus) return
  if (g.players[g.turn]?.id !== id || g.stage !== 'explore') return 'Negocie durante o seu turno.'
  if (g.manaus.actions < 1) return 'Você precisa de 1 ponto de ação para negociar.'
}

export function canOffer(g: State, id: string, other: string) {
  if (g.status !== 'playing' || !active(g, id)) return 'Só quem está na disputa pode negociar.'
  if (id === other || !active(g, other)) return 'Escolha outro jogador que esteja na disputa.'
  if ('rules' in g ? g.proposalSends?.[id] === g.round : g.proposalSent)
    return g.manaus ? 'Você já enviou uma proposta neste ciclo.' : 'Você já enviou uma proposta nesta rodada.'
  if (g.proposals?.some((p) => involved(p, id) && involved(p, other)))
    return 'Vocês já têm uma proposta em aberto.'
  return tradeCostError(g, id)
}

function sideError(g: State, owner: string, side: ProposalSide) {
  if (!side || !Number.isSafeInteger(side.cash) || side.cash < 0)
    return 'Informe o dinheiro em reais inteiros, a partir de zero.'
  if (!Array.isArray(side.tiles) || side.tiles.length > 2)
    return 'Escolha até dois imóveis de cada lado.'
  if (!side.cash && !side.tiles.length) return 'Cada lado precisa oferecer dinheiro ou um imóvel.'
  if (side.cash > active(g, owner)!.cash) return 'O saldo de um dos jogadores é insuficiente.'
  if (new Set(side.tiles).size !== side.tiles.length) return 'Escolha cada imóvel uma única vez.'
  for (const i of side.tiles) {
    if (!Number.isInteger(i) || g.lots[i]?.owner !== owner ||
        (g.manaus ? !places[i]?.price || places[i].protected : board[i]?.kind !== 'property'))
      return 'Confira a quem pertence cada imóvel.'
    if (g.lots[i].mortgage) return 'Quite a hipoteca antes de negociar o imóvel.'
  }
}

function termsError(g: State, from: string, p: Terms) {
  const error = sideError(g, from, p.give) ?? sideError(g, p.to, p.want)
  if (error) return error
  if (p.give.cash && p.want.cash) return 'Inclua dinheiro em apenas um dos lados.'
  const give = proposalValue(g, p.give)
  const want = proposalValue(g, p.want)
  if (Math.max(give, want) * 2 > Math.min(give, want) * 3)
    return 'O maior valor pode superar o menor em até 50%.'
}

function pending(g: State, p: Proposal) {
  if (g.status !== 'playing' || !active(g, p.from) || !active(g, p.to)) return false
  const target = g.players.findIndex((player) => player.id === p.to)
  if (g.round > p.expiresRound || (g.round === p.expiresRound && g.turn > target)) return false
  // Saldo e cotação podem variar. Uma reforma ou um dano muda a escritura que as partes avaliaram.
  return properties(p).every((i) => {
    const lot = g.lots[i]
    const owner = p.give.tiles.includes(i) ? p.from : p.to
    return (
      lot?.owner === owner &&
      !lot.mortgage &&
      p.conditions[i].level === lot.level &&
      p.conditions[i].damage === (lot.damage ?? 0)
    )
  })
}

export function proposalsFor(g: State, id: string) {
  return (g.proposals ?? []).filter((p) => involved(p, id) && pending(g, p))
}

export function pruneProposals(g: Game) {
  if (g.proposals?.length) g.proposals = g.proposals.filter((p) => pending(g, p))
  if (g.status === 'finished') delete g.proposalSends
}

function acceptanceError(g: State, p: Proposal) {
  const error = termsError(g, p.from, p)
  if (error) return error
  if (g.manaus) return tradeCostError(g, p.to)
  const current = g.players[g.turn]
  if (g.stage !== 'roll' && involved(p, current.id))
    return 'Aguarde o fim da jogada em andamento para aceitar.'
  // O imóvel vizinho também pode mudar o aluguel depois de uma parada já confirmada.
  if (
    (g.stage === 'rent' || g.stage === 'challenge') &&
    properties(p).some((i) => board[i].group === board[current.pos].group)
  )
    return 'Aguarde o acerto do aluguel deste grupo de imóveis.'
  if (nextTaxRound(g, active(g, p.from)!) !== nextTaxRound(g, active(g, p.to)!))
    return 'Aguarde os dois jogadores acertarem o IPTU desta rodada.'
}

export function proposalError(g: State, id: string, action: ProposalAction) {
  if (action.type === 'propose') return canOffer(g, id, action.to) ?? termsError(g, id, action)
  const p = g.proposals?.find((item) => item.id === action.proposal)
  if (!p || !involved(p, id) || !pending(g, p)) return 'Esta proposta não está disponível.'
  if (action.decision === 'cancel') {
    if (id !== p.from) return 'Só quem enviou a proposta pode cancelá-la.'
    return
  }
  if (id !== p.to) return 'Só quem recebeu a proposta pode responder.'
  if (action.decision === 'accept') return acceptanceError(g, p)
  if (action.decision !== 'decline') return 'Escolha aceitar ou recusar a proposta.'
}

function describe(g: Game, side: ProposalSide) {
  const items = side.tiles.map((i) => propertyName(g, i))
  if (side.cash) items.push(money(side.cash))
  return items.join(' e ')
}

export function handleProposal(g: Game, id: string, action: ProposalAction, now: number) {
  const error = proposalError(g, id, action)
  if (error) throw new RuleError(error)
  check(g.deadline && now < g.deadline, 'O prazo deste turno terminou.')
  if (g.manaus && (action.type === 'propose' || action.decision === 'accept')) {
    g.manaus.actions--
    g.manaus.active = true
  }
  if (action.type === 'propose') {
    const target = g.players.findIndex((player) => player.id === action.to)
    const conditions: Proposal['conditions'] = {}
    for (const i of properties(action)) {
      const { level, damage = 0 } = g.lots[i]
      conditions[i] = { level, damage }
    }
    g.proposalSeq = (g.proposalSeq ?? 0) + 1
    ;(g.proposalSends ??= {})[id] = g.round
    ;(g.proposals ??= []).push({
      id: g.proposalSeq,
      from: id,
      to: action.to,
      give: { cash: action.give.cash, tiles: [...action.give.tiles] },
      want: { cash: action.want.cash, tiles: [...action.want.tiles] },
      // Se o turno de quem recebe já começou, a próxima vez completa cai na rodada seguinte.
      expiresRound: g.round + Number(target <= g.turn),
      conditions,
    })
    return
  }
  const p = g.proposals!.find((item) => item.id === action.proposal)!
  if (action.decision === 'accept') {
    const from = active(g, p.from)!
    const to = active(g, p.to)!
    const cash = p.give.cash - p.want.cash
    from.cash -= cash
    to.cash += cash
    for (const i of p.give.tiles) g.lots[i].owner = to.id
    for (const i of p.want.tiles) g.lots[i].owner = from.id
    log(
      g,
      `${from.name} e ${to.name} fecharam negócio. ${from.name} entregou ${describe(g, p.give)} e recebeu ${describe(g, p.want)}.`,
    )
  }
  g.proposals = g.proposals!.filter((item) => item.id !== p.id)
}

export function botResponse(g: Game, id: string): Response | undefined {
  if (g.code !== 'treino' || id === g.admin || g.stage !== (g.manaus ? 'explore' : 'roll') || g.players[g.turn].id !== id) return
  const p = proposalsFor(g, id).find((item) => item.to === id)
  if (!p) return
  const accept: Response = { type: 'respond', proposal: p.id, decision: 'accept' }
  if (proposalError(g, id, accept)) return
  const reserve = g.rules[id].reserve + (g.manaus ? 0 : bill(g, id))
  const canPay = !p.want.cash || g.players[g.turn].cash - p.want.cash >= reserve
  if (canPay && proposalValue(g, p.give) >= proposalValue(g, p.want)) return accept
  return { ...accept, decision: 'decline' }
}
