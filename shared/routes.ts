export const forks = [0, 6, 12, 18]
export type Way = 0 | 1
export const journeys: Record<number, { to: number; vehicle: 'balloon' | 'plane' | 'boat'; story: string }> =
  {
    3: { to: 10, vehicle: 'balloon', story: 'Os ventos levam seu balão a Belo Horizonte.' },
    9: { to: 19, vehicle: 'plane', story: 'Você ganhou uma ponte aérea para São Paulo.' },
    15: { to: 22, vehicle: 'plane', story: 'O voo panorâmico pousa perto dos Arcos da Lapa.' },
    21: { to: 4, vehicle: 'boat', story: 'Uma escuna leva você até o Farol da Barra.' },
    25: { to: 2, vehicle: 'boat', story: 'Suba o rio de barco para uma estreia no Teatro Amazonas.' },
    31: {
      to: 23,
      vehicle: 'balloon',
      story: 'Seu balão passa pelo Pão de Açúcar e pousa no Cristo Redentor.',
    },
  }
export const nodeCount = 36
export function exits(i: number): number[] {
  if (i >= 24) return [(i - 24) % 3 === 2 ? ((Math.floor((i - 24) / 3) + 1) * 6) % 24 : i + 1]
  const outer = (i + 1) % 24
  return forks.includes(i) ? [outer, 24 + (i / 6) * 3] : [outer]
}
export type Trip = {
  id: string
  dice: number[]
  steps?: number
  free?: boolean
  modifier?: string
  from: number
  n: number
  path?: number[]
  travel?: number
  prize?: number
  event?: { title: string; detail: string; amount?: number; disaster?: 'flood' | 'slide' | 'wind' }
}

export const directions = ['Esquerda', 'Direita'] as const
export const totalSteps = (trip: Trip) => trip.steps ?? trip.dice.reduce((sum, n) => sum + n, 0)
export const remaining = (trip: Trip) => totalSteps(trip) - (trip.path?.length ?? 0)
// Os dois ramos se reencontram na mesma praça. A comparação nunca recebe o resultado dos dados.
export function stretch(fork: number, way: Way) {
  const tiles: number[] = []
  let tile = exits(fork)[way]
  while (!forks.includes(tile)) {
    tiles.push(tile)
    tile = exits(tile)[0]
  }
  return { tiles, distance: tiles.length + 1 }
}
