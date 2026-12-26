import type { Link, Route } from './model'

type Step = { to: number; link: Link }

export function routeFinder(size: number, links: Link[]) {
  const exits: Step[][] = Array.from({ length: size }, () => [])
  for (const link of links) {
    exits[link.a].push({ to: link.b, link })
    exits[link.b].push({ to: link.a, link })
  }
  const maxCost = (size - 1) * Math.max(...links.map((link) => link.cost))

  return function routes(from: number, budget: number, flood: boolean): Route[] {
    if (!Number.isInteger(from) || !exits[from] || !Number.isInteger(budget) || budget < 1) return []

    // Dijkstra por pontos inteiros. Dentro da mesma distância ganha a menor
    // tarifa. Um caminho mais demorado ainda pode poupar dinheiro no barco.
    const limit = Math.min(budget, maxCost)
    const layers: Route[][] = Array.from({ length: limit + 1 }, () => [])
    const choices: Route[][] = Array.from({ length: size }, () => [])
    layers[0].push({ path: [from], cost: 0, fare: 0 })

    for (const layer of layers) {
      layer.sort((a, b) => a.fare - b.fare || a.path.length - b.path.length)
      for (const route of layer) {
        const { cost, fare, path } = route
        const here = path[path.length - 1]
        const options = choices[here]
        const [best, alternate] = options
        if (!best) options.push(route)
        else if (fare < (alternate?.fare ?? best.fare)) options[1] = route
        else if (!alternate && fare === best.fare && cost <= best.cost + 2 && path[1] !== best.path[1]) options.push(route)
        else continue

        for (const { to, link } of exits[here]) {
          const next = cost + link.cost
          if (next > limit || (link.floodOnly && !flood) || path.includes(to)) continue
          layers[next].push({ path: [...path, to], cost: next, fare: fare + link.fare })
        }
      }
    }
    choices[from] = []
    return choices.flat().sort((a, b) => a.cost - b.cost || a.fare - b.fare)
  }
}
