export const forks = [0, 6, 12, 18]
export const routeNames = [
  ['Baía dos Fortes', 'Rios da Amazônia'],
  ['Costa do Sol', 'Serra do Ouro'],
  ['Caminho das Artes', 'Estrada do Cerrado'],
  ['Avenida Atlântica', 'Vale do Café'],
]
export type Way = 0 | 1
export const journeys: Record<number, { to: number; vehicle: 'balloon' | 'plane' | 'boat'; story: string }> =
  {
    3: { to: 10, vehicle: 'balloon', story: 'Os ventos levam seu balão a Belo Horizonte.' },
    9: { to: 19, vehicle: 'plane', story: 'Você ganhou uma ponte aérea para São Paulo.' },
    15: { to: 22, vehicle: 'plane', story: 'O voo panorâmico pousa perto dos Arcos da Lapa.' },
    21: { to: 4, vehicle: 'boat', story: 'Uma escuna leva você até o Farol da Barra.' },
    25: { to: 2, vehicle: 'boat', story: 'Suba o rio de barco para uma estreia no Teatro Amazonas.' },
    31: { to: 23, vehicle: 'balloon', story: 'Seu balão cruza o cerrado rumo ao Pão de Açúcar.' },
  }
export const nodeCount = 36
export function exits(i: number): number[] {
  if (i >= 24) return [(i - 24) % 3 === 2 ? ((Math.floor((i - 24) / 3) + 1) * 6) % 24 : i + 1]
  const outer = (i + 1) % 24
  return forks.includes(i) ? [outer, 24 + (i / 6) * 3] : [outer]
}
export type Route = { way: Way; name: string; path: number[]; end: number }
// A primeira bifurcação do lançamento permite escolher. As seguintes mantêm a via principal.
export function paths(from: number, steps: number): Route[] {
  function trace(way: Way) {
    let pos = from,
      fork = -1
    const path: number[] = []
    for (let n = 0; n < steps; n++) {
      const next = exits(pos)
      if (next.length === 2 && fork < 0) {
        fork = forks.indexOf(pos)
        pos = next[way]
      } else pos = next[0]
      path.push(pos)
    }
    return { way, name: routeNames[fork]?.[way] ?? '', path, end: pos }
  }
  const first = trace(0)
  return first.name ? [first, trace(1)] : [first]
}
export type Trip = {
  id: string
  dice: number[]
  from: number
  n: number
  path?: number[]
  travel?: number
  event?: { title: string; detail: string; amount?: number }
}
export function options(last: Trip) {
  return paths(last.from, last.dice[0] + last.dice[1])
}
