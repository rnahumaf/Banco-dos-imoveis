import { board, districts } from '../shared/game'
import { journeys } from '../shared/routes'

// O mesmo selo aparece no calçamento, no catálogo, nas ofertas e nas fichas.
export const places = board.map((t, i) => {
  if (t.group >= 0) {
    const symbol = String.fromCharCode(65 + t.group)
    const pair = board.findIndex((other, j) => j !== i && other.group === t.group)
    return {
      symbol,
      tint: districts[t.group],
      name: 'Par ' + symbol,
      info: 'Com ' + board[pair].name + ', o aluguel dos dois sobe 50% enquanto estiverem ativos.',
      pair,
    }
  }
  if (!i) return { symbol: 'S', tint: '#087862', name: 'Saída', info: 'R$ 300 por volta' }
  if (journeys[i])
    return {
      symbol: 'V',
      tint: '#7846bc',
      name: 'Viagem',
      info: 'Embarque para ' + board[journeys[i].to].name,
    }
  if (t.kind === 'tax') return { symbol: '−', tint: '#bd382d', name: 'Taxa', info: 'Pague R$ 100' }
  if (i === 28)
    return { symbol: '?', tint: '#814725', name: 'Mina', info: 'Ganhe R$ 120 ou R$ 280, ou pague R$ 80' }
  return {
    symbol: '+',
    tint: '#db8611',
    name: 'Bônus',
    info: i === 34 ? 'Melhoria gratuita ou R$ 180' : 'Ganhe R$ 150',
  }
})
export const seals = [...new Map(places.map((place) => [place.symbol, place])).values()]
