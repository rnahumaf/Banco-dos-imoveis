import {
  board,
  colors,
  festival,
  festivalPlace,
  festivalReward,
  isCity,
  money,
  wonFestival,
  regionOf,
  rent,
  starLabel,
  tax,
  type Room,
} from '../shared/game'
import { journeys } from '../shared/routes'
import { places } from './places'

export const filters = [
  'Preço',
  'Aluguel',
  'IPTU',
  'À venda',
  'Meus imóveis',
  'Donos',
  'Danos',
  'Hipotecas',
  'Festival',
  'Viagens',
  'Eventos',
  'Jogadores',
] as const
export type Filter = (typeof filters)[number]
export type Highlight = { color: string; caption: string; detail: string }

export function highlights(room: Room, user: string, filter: Filter) {
  const visitor = room.players.find((p) => p.id === user)
  const prize =
    !isCity(room) && visitor && !visitor.out && room.status !== 'finished' && !wonFestival(visitor, room.round)
  return board.map<Highlight | null>((tile, i) => {
    const lot = room.lots[i],
      owner = room.players.find((p) => p.id === lot?.owner)
    const tag = (color: string, caption: string, detail: string) => ({ color, caption, detail })
    const owned = owner ? colors[owner.color] : '#0b8961'
    if (filter === 'Jogadores') {
      const here = room.players.filter((p) => !p.out && p.pos === i)
      return here.length
        ? tag(
            colors[here[0].color],
            here.map((p) => String(p.color + 1)).join(' · '),
            here.map((p) => p.name).join(', '),
          )
        : null
    }
    if (filter === 'Viagens')
      return journeys[i]
        ? tag('#7b3ec0', { plane: 'Voo', boat: 'Mar', balloon: 'Ar' }[journeys[i].vehicle], tile.name)
        : null
    if (filter === 'Eventos')
      return !tile.price && i !== 0 && !journeys[i] ? tag('#ae3e0b', places[i].symbol, tile.name) : null
    if (filter === 'Festival') {
      const destination = journeys[i]?.to ?? i
      if (regionOf(destination) !== festival(room.round)) return null
      const label = 'Festival ' + festivalPlace(room)
      if (tile.price)
        return tag(
          '#ab3066',
          '+25%',
          label + ' · aluguel +25%' + (prize ? ' · visita +' + money(festivalReward) : ''),
        )
      return prize
        ? tag('#ab3066', '+' + festivalReward, label + ' · visita +' + money(festivalReward))
        : null
    }
    if (!tile.price) return null
    switch (filter) {
      case 'À venda':
        return !lot ? tag('#047969', String(tile.price), 'À venda') : null
      case 'Meus imóveis':
        return owner?.id === user ? tag(owned, '', starLabel(lot)) : null
      case 'Donos':
        return owner ? tag(owned, String(owner.color + 1), owner.name + ' · ' + starLabel(lot)) : null
      case 'Danos':
        return lot?.damage
          ? tag(
              lot.damage === 2 ? '#b21d30' : '#b95108',
              lot.damage === 2 ? '!!' : '!',
              lot.damage === 2 ? 'Interditado' : 'Danificado',
            )
          : null
      case 'Hipotecas':
        return lot?.mortgage ? tag('#8045ad', String(lot.mortgage), 'Quitação') : null
      case 'Preço':
        return tag('#00796a', String(tile.price), 'Preço')
      case 'Aluguel':
        return tag('#1a5dc1', String(rent(room, i)), 'Aluguel')
      case 'IPTU':
        return tag('#aa420e', String(tax(room, i)), 'IPTU')
    }
  })
}
