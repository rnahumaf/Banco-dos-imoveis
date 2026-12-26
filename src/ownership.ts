import { colors, rent, starLabel, stars, type Lot, type Room } from '../shared/game'

export function condition(lot: Lot) {
  if (lot.damage === 2) return 'Interditado'
  if (lot.mortgage) return 'Hipotecado'
  if (lot.damage) return 'Danificado'
  return 'Aluga-se'
}

export function deed(g: Room, i: number) {
  const lot = g.lots[i]
  const owner = lot && g.players.find((p) => p.id === lot.owner)
  if (!owner) return
  return {
    number: owner.color + 1,
    name: owner.name,
    color: colors[owner.color],
    status: condition(lot),
    stars: stars(lot),
    amount: rent(g, i),
    description: owner.name + ' · ' + starLabel(lot) + ' · ' + condition(lot),
  }
}
export type Deed = NonNullable<ReturnType<typeof deed>>

// Uma permuta pode mover até quatro escrituras no mesmo negócio. A atualização da sala
// também pode trazer uma compra ou reforma posterior, com a própria atração.
export function transfers(before: Room, after: Room) {
  const changed = []
  for (const tile of Object.keys(after.lots).map(Number)) {
    const old = before.lots[tile]
    const lot = after.lots[tile]
    if (!old || old.owner === lot.owner) continue
    if (
      after.special?.tile === tile &&
      after.special.owner === lot.owner &&
      after.special.serial !== before.special?.serial
    )
      continue
    const owner = after.players.find((p) => p.id === lot.owner)
    if (owner) changed.push({ tile, owner, from: old.owner })
  }
  return changed
}

export function changeInProperty(before: Room, after: Room) {
  const special = after.special
  if (
    special &&
    special.serial !== before.special?.serial &&
    after.lots[special.tile]?.owner === special.owner
  ) {
    return { title: special.level ? 'Nova estrela' : 'Novo imóvel', tile: special.tile, special }
  }
  for (const i of Object.keys(after.lots).map(Number)) {
    const old = before.lots[i],
      lot = after.lots[i]
    if (!old) return { tile: i, title: 'Novo imóvel' }
    if (old.owner !== lot.owner) continue
    if (lot.level > old.level) return { tile: i, title: 'Nova estrela' }
    if ((lot.damage ?? 0) < (old.damage ?? 0)) return { tile: i, title: 'Reparo concluído' }
    if (lot.mortgage && !old.mortgage) return { tile: i, title: 'Imóvel hipotecado' }
    if (old.mortgage && !lot.mortgage) return { tile: i, title: 'Hipoteca quitada' }
  }
}
