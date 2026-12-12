import { board, colors, festival, islandNames, regionOf, rent, tax, type Room } from '../shared/game'
import { journeys } from '../shared/routes'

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
            here.length > 1 ? String(here.length) : here[0].name.slice(0, 2).toUpperCase(),
            here.map((p) => p.name).join(', '),
          )
        : null
    }
    if (filter === 'Viagens')
      return journeys[i]
        ? tag('#7b3ec0', { plane: 'Voo', boat: 'Mar', balloon: 'Ar' }[journeys[i].vehicle], tile.name)
        : null
    if (filter === 'Eventos')
      return !tile.price && i !== 0 && !journeys[i]
        ? tag('#ae3e0b', tile.kind === 'tax' ? '−' : i === 28 ? '?' : '+', tile.name)
        : null
    if (!tile.price) return null
    switch (filter) {
      case 'À venda':
        return !lot ? tag('#047969', String(tile.price), 'À venda') : null
      case 'Meus imóveis':
        return owner?.id === user ? tag(owned, 'N' + (lot.level + 1), 'Nível ' + (lot.level + 1)) : null
      case 'Donos':
        return owner ? tag(owned, owner.name.slice(0, 2).toUpperCase(), owner.name) : null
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
      case 'Festival':
        return regionOf(i) === festival(room.round)
          ? tag('#b03970', '+25%', 'Festival em ' + islandNames[festival(room.round)])
          : null
      case 'Preço':
        return tag('#00796a', String(tile.price), 'Preço')
      case 'Aluguel':
        return tag('#1a5dc1', String(rent(room, i)), 'Aluguel')
      case 'IPTU':
        return tag('#aa420e', String(tax(room, i)), 'IPTU')
    }
  })
}
