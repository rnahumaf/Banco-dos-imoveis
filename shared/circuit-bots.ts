import { bestCircuitStep, circuitRanking, circuitSteps, circuitTiles, lapBonus } from './circuit'
import { previewTurn, statusOf, targets, type Advance, type Table } from './circuit-events'

export type Plan = 'rápido' | 'ganho' | 'seguro' | 'risco' | 'reativo' | number

// O treino e as simulações usam os mesmos avisos exibidos a quem joga.
export function planCircuit(g: Table, plan: Plan): Advance {
  const p = g.players[g.turn]
  if (!g.circuit?.city) return { type: 'advance', steps: bestCircuitStep(p, plan === 'rápido') }
  const state = statusOf(g, p.id)
  if (plan === 'reativo') {
    const rival = Math.max(...g.players.filter((q) => q !== p).map((q) => q.cash))
    plan = p.cash > rival ? 'seguro' : p.cash < rival ? 'risco' : 'ganho'
  }
  const opponent = circuitRanking({ players: targets(g) })[0]
  const useShield = state.hand.includes('shield')
  let best = -Infinity
  let action: Advance = { type: 'advance', steps: 1 }
  for (const steps of circuitSteps) {
    if (typeof plan === 'number' && steps !== plan || plan === 'rápido' && steps < 4) continue
    const trip = previewTurn(g, steps)
    const shield = useShield && (state.jam || trip.tile.outcomes.some((o) => o.coins < 0))
    const power = shield ? 'shield' : state.hand.includes('boat') ? 'boat'
      : !trip.canJam && opponent && state.hand.includes('jam') ? 'jam' : undefined
    const { tile, to, bonus, canJam } = power ? previewTurn(g, steps, power) : trip
    const values = tile.outcomes.map((o) => o.coins + bonus +
      (to + (o.extra ?? 0) >= circuitTiles.length ? lapBonus : 0))
    const value = plan === 'seguro' ? Math.min(...values) : plan === 'risco' ? Math.max(...values)
      : values.reduce((a, b) => a + b, 0) / values.length
    if (value >= best) {
      best = value
      action = { type: 'advance', steps, ...(power && { power }) }
      if (opponent && (power === 'jam' || canJam)) action.target = opponent.id
    }
  }
  return action
}
