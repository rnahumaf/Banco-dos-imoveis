import assert from 'node:assert/strict'
import { lengths, money } from '../shared/game'
import type { Profile } from './simulate'

export type Run = (plans: Profile[], rounds: number, run: number, version: 10 | 11) => {
  win: string
  score: number
  first: boolean
  seat: number
  leader: boolean | undefined
  comeback: boolean | undefined
  wealth: number
  turns: number
  out: number
}

export const quartet: Profile[] = ['simples', 'agressiva', 'conservadora', 'diversificada']
const versions = [10, 11] as const
const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const rate = (n: number, total: number) => decimal.format((100 * n) / total) + '%'
const ratio = (n: number, total: number) =>
  total ? `${n}/${total} (${rate(n, total)})` : 'sem casos elegíveis'

function permutations(rest: Profile[]): Profile[][] {
  if (!rest.length) return [[]]
  return rest.flatMap((p) => permutations(rest.filter((q) => q !== p)).map((tail) => [p, ...tail]))
}

function stats() {
  return {
    wins: new Map<string, number>(quartet.map((p) => [p, 0])),
    seats: quartet.map(() => 0),
    games: 0, turns: 0, out: 0, wealth: 0, score: 0, pair: 0,
    leaders: 0, retained: 0, last: 0, recovered: 0,
  }
}
type Stats = ReturnType<typeof stats>

function record(s: Stats, result: ReturnType<Run>) {
  const wins = s.wins.get(result.win)
  assert.ok(wins !== undefined, 'Vencedor fora do quarteto')
  assert.ok(Number.isInteger(result.seat) && result.seat >= 0 && result.seat < s.seats.length)
  assert.equal(result.first, result.seat === 0)
  s.wins.set(result.win, wins + 1)
  s.seats[result.seat]++
  s.games++
  s.turns += result.turns
  s.out += result.out
  s.wealth += result.wealth
  s.score += result.score
  if (result.win === 'agressiva' || result.win === 'diversificada') s.pair++
  if (result.leader !== undefined) s.leaders++
  if (result.leader) s.retained++
  if (result.comeback !== undefined) s.last++
  if (result.comeback) s.recovered++
}

function report(title: string, s: Stats) {
  const wins = [...s.wins]
  const [a, b] = wins.slice().sort((x, y) => y[1] - x[1])
  const shares = s.seats.map((n) => (100 * n) / s.games)
  const spread = Math.max(...shares) - Math.min(...shares)
  const variance = shares.reduce((sum, share) => sum + (share - 100 / shares.length) ** 2, 0) / shares.length
  console.log(`${title} · ${s.games} partidas · ${s.turns} turnos · ${s.out} eliminações`)
  console.log(wins.map(([p, n]) => `${p} ${n} (${rate(n, s.games)})`).join(' · '))
  console.log(
    `Agressiva + diversificada ${ratio(s.pair, s.games)} · Duas maiores fatias · ` +
    `${a[0]} ${rate(a[1], s.games)} + ${b[0]} ${rate(b[1], s.games)} = ${rate(a[1] + b[1], s.games)}`,
  )
  console.log('Assentos · ' + s.seats.map((n, i) => `${i + 1}º ${n} (${rate(n, s.games)})`).join(' · '))
  console.log(
    `Amplitude ${decimal.format(spread)} p.p. · Desvio-padrão ${decimal.format(Math.sqrt(variance))} p.p.` +
    ` · Patrimônio médio ${money(Math.round(s.wealth / s.games))} · Vantagem média ${money(Math.round(s.score / s.games))}`,
  )
  console.log(
    `Líder no 1º quarto venceu ${ratio(s.retained, s.leaders)} · ` +
    `Último no 1º quarto venceu ${ratio(s.recovered, s.last)}`,
  )
}

// Cada semente reúne todas as durações e ordens. A unidade independente é a diferença desse bloco.
function interval(label: string, changes: number[]) {
  const samples = changes.length
  const mean = changes.reduce((sum, d) => sum + d, 0) / samples
  const delta = `${label} · V11 − V10 · ${decimal.format(mean)} pontos percentuais`
  if (samples > 1) {
    const squares = changes.reduce((sum, d) => sum + (d - mean) ** 2, 0)
    const margin = 1.96 * Math.sqrt(squares / (samples * (samples - 1)))
    console.log(
      `${delta} · IC 95% aproximado por semente de ${decimal.format(mean - margin)} a ${decimal.format(mean + margin)}`,
    )
  } else console.log(`${delta} · Uma única semente não permite estimar o intervalo.`)
}

export function compare(samples: number, match: Run, start = 100_000) {
  assert.ok(Number.isSafeInteger(samples) && samples > 0, 'Informe uma quantidade positiva de sementes.')
  assert.ok(
    Number.isSafeInteger(start) && start >= 0 && start <= 2 ** 32 - samples,
    'Os índices das sementes devem ficar entre 0 e 4294967295.',
  )
  const orders = permutations(quartet)
  assert.equal(new Set(orders.map((order) => order.join('/'))).size, 24)
  const rows = lengths.map((rounds) => ({ rounds, 10: stats(), 11: stats() }))
  const total = { 10: stats(), 11: stats() }
  const blockSize = rows.length * orders.length
  const pairChanges: number[] = []
  const seatChanges: number[] = []
  const seatGap = (s: Stats) => s.seats[0] - s.seats.at(-1)!
  const pairDelta = () => total[11].pair - total[10].pair
  const seatDelta = () => seatGap(total[11]) - seatGap(total[10])
  for (let block = 0; block < samples; block++) {
    // O múltiplo de quatro desliga a rotação interna. Cada ordem joga com os mesmos dados nas duas versões.
    const run = (start + block) * 4
    const beforePair = pairDelta()
    const beforeSeats = seatDelta()
    for (const row of rows) {
      for (const order of orders) {
        for (const version of versions) {
          const result = match([...order], row.rounds, run, version)
          record(row[version], result)
          record(total[version], result)
        }
      }
    }
    pairChanges.push((100 * (pairDelta() - beforePair)) / blockSize)
    seatChanges.push((100 * (seatDelta() - beforeSeats)) / blockSize)
  }

  const seeds = samples === 1 ? `1 semente · índice ${start}` : `${samples} sementes · índices ${start} a ${start + samples - 1}`
  console.log(`Validação pareada · ${seeds} · ${orders.length} ordens por duração e versão`)
  for (const row of rows)
    for (const version of versions) report(`${row.rounds} rodadas · V${version}`, row[version])
  for (const version of versions) report(`Agregado · V${version}`, total[version])

  interval('Agressiva + diversificada', pairChanges)
  interval('1º assento − último assento', seatChanges)
  console.log(`Total · ${total[10].games + total[11].games} partidas · ${total[10].turns + total[11].turns} turnos`)
}
