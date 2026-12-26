import { holdings, isCity, money, value, type Lot, type Player, type Room } from '../shared/game'
import { marketQuote } from '../shared/market'

export function signedMoney(amount: number) {
  return (amount > 0 ? '+' : amount < 0 ? '−' : '') + money(Math.abs(amount))
}

export function demandLabel(index: number) {
  if (index === 100) return 'Demanda estável'
  return 'Demanda ' + (index > 100 ? '+' : '−') + Math.abs(index - 100) + '%'
}

export function MarketDetails({ g, tile }: { g: Room; tile: number }) {
  if (!g.market) return null
  const lot = g.lots[tile]
  const q = marketQuote(g, tile)
  const area = isCity(g) ? 'no bairro' : 'na ilha'
  return (
    <div className="market-details">
      <strong>
        {q.kind} · {demandLabel(q.demand)}
      </strong>
      {lot && (
        <p>
          Valor líquido de {money(value(g, tile))} · Variação acumulada {signedMoney(lot.appreciation ?? 0)}
        </p>
      )}
      {g.status === 'playing' && (
        <>
          <p>
            {q.visits} {q.visits === 1 ? 'parada' : 'paradas'} {area} · {q.kindVisits} no setor · {q.rivals}{' '}
            {q.rivals === 1 ? 'concorrente' : 'concorrentes'} {area}
          </p>
          <p>
            {lot ? 'Projeção' : 'Projeção se comprar'} até o fechamento · Renda {money(q.income)} · Variação
            no imóvel {signedMoney(q.appreciation)}
          </p>
          <p>Demanda prevista · {q.nextDemand}% da base</p>
        </>
      )}
    </div>
  )
}

export function ProjectedIncome({ g, tile, lot }: { g: Room; tile: number; lot: Lot }) {
  if (!g.market || g.status !== 'playing') return null
  return <small>Renda prevista · {money(marketQuote(g, tile, lot).income)}</small>
}

export function MarketPortfolio({ g, me }: { g: Room; me: Player }) {
  if (!g.market) return null
  const last = g.market.last.find((result) => result.owner === me.id)
  const quotes = holdings(g, me.id).map((i) => marketQuote(g, i))
  if (!quotes.length && !last) return null
  const income = quotes.reduce((sum, quote) => sum + quote.income, 0)
  const change = quotes.reduce((sum, quote) => sum + quote.appreciation, 0)
  return (
    <section className="market-details">
      <strong>Mercado</strong>
      {last && (
        <p>
          Rodada {g.market.closed} · Renda recebida {money(last.income)} · Variação dos imóveis{' '}
          {signedMoney(last.appreciation)}
        </p>
      )}
      {g.status === 'playing' && quotes.length > 0 && (
        <p>
          Projeção para a rodada {g.round} · Renda {money(income)} · Variação dos imóveis{' '}
          {signedMoney(change)}
        </p>
      )}
      <p>
        As paradas {isCity(g) ? 'no bairro' : 'na ilha'} e no setor aumentam a procura. Imóveis do mesmo
        setor {isCity(g) ? 'no mesmo bairro' : 'na mesma ilha'} disputam o público.
      </p>
    </section>
  )
}
