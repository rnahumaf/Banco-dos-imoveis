// npx tsx scripts/simulate-specials.ts [sementes] [início]
import assert from 'node:assert/strict'
import { act, create, join } from '../shared/game'
import { circuitLaps, circuitWinners } from '../shared/circuit'
import { autoAction } from '../shared/specials'
import { destinations, stops } from '../shared/special-journey'

const count = Number(process.argv[2] ?? 100)
const start = Number(process.argv[3] ?? 0)
assert.ok(Number.isInteger(count) && count > 0 && Number.isInteger(start) && start >= 0)
const profiles = ['direto', 'cauteloso']
const stats = () => ({ players: 0, wins: 0, cash: 0, income: 0, spent: 0, detours: 0, discards: 0, zero: 0 })
const totals = profiles.map(stats)
const sizes = []

for (let size = 2; size <= 6; size++) {
  let ties = 0, rounds = 0, meals = 0, low = 0, beach = 0, restaurantCoins = 0
  for (let i = start; i < start + count; i++) for (let rotation = 0; rotation < 2; rotation++) {
    let seed = Math.imul(i + 1, 2654435761) ^ size
    const pick = (n: number) => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      return Math.floor(seed * n / 2 ** 32)
    }
    const g = create('SIM', { id: '0', name: 'Ana' }, { name: 'Manaus', world: 'circuit', hours: 1, rounds: 0 })
    for (let seat = 1; seat < size; seat++) join(g, { id: String(seat), name: 'Colega ' + seat })
    act(g, '0', { type: 'start' }, 0, pick)
    const s = g.circuit!.specials!
    const profile = (id: string) => (Number(id) + rotation) % 2
    let moves = 0
    while (g.status === 'playing') {
      assert.ok(++moves < 2000)
      const p = g.players[g.turn]
      const action = autoAction(g, true, pick(0x1000000))
      // Mesmas cartas e mesmos gestos dos bots. Só a escolha de destino difere.
      if (profile(p.id) && action.type === 'destination') {
        const options = destinations(g)
        const direct = options.find(d => !d.delta)!
        const prices = stops(g, direct.at, g.turn, direct.steps)
        if (!direct.finish && prices.length && prices.every(o => o.coins < 0)) {
          if (s.mayDiscard && s.hands[p.id].length) {
            action.discard = s.hands[p.id][0]
            totals[1].discards++
          } else if (prices.every(o => o.coins < -1) && options.some(d => d.delta === 1)) {
            action.delta = 1
            totals[1].detours++
          }
        }
      }
      const previous = g.circuit!.last
      const payments = s.payments
      try {
        act(g, p.id, action, moves, pick)
      } catch (err) {
        if (err instanceof Error && err.message.includes('dado ficou na borda')) continue
        throw err
      }
      assert.ok(g.players.every(q => q.cash >= 0))
      if (s.payments !== payments) for (const { id, coins } of s.payments ?? []) {
        const row = totals[profile(id)]
        if (coins > 0) row.income += coins
        else row.spent -= coins
        if (coins < 0 && !g.players[Number(id)].cash) row.zero++
      }
      const last = g.circuit!.last
      if (last && last !== previous) {
        if (s.event === 'low') low++
        if (s.event === 'beach') beach++
        if (last.to === 20 && last.result.coins) {
          meals++
          restaurantCoins += last.result.coins
        }
      }
    }
    const winners = circuitWinners(g)
    assert.ok(g.players.some(p => p.laps === circuitLaps))
    if (winners.length > 1) ties++
    rounds += g.round
    for (const p of g.players) {
      const row = totals[profile(p.id)]
      row.players++
      row.cash += p.cash
      if (winners.includes(p)) row.wins += 1 / winners.length
    }
  }
  sizes.push({ size, games: 2 * count, rounds: rounds / (2 * count), ties, low, beach, meals, restaurantCoins })
}
console.table(sizes)
console.table(totals.map((row, i) => ({
  profile: profiles[i], seats: row.players, winPct: (100 * row.wins / row.players).toFixed(2),
  final: (row.cash / row.players).toFixed(2), gains: (row.income / row.players).toFixed(2),
  losses: (row.spent / row.players).toFixed(2), zero: row.zero, detours: row.detours, discards: row.discards,
})))
