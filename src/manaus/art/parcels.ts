import * as T from 'three'
import { bridge, land, links, places, rivers, runway } from '../../../shared/manaus/map'
import type { Point } from '../../../shared/manaus/model'
import { group, pos, tau, type Kit, type Parent } from '../../world/model'
import { arena, terminal, tower, warehouse } from './landmarks'
import { booth, market, monument, theater } from './historic'
import { gallery, hotel, house, shelter, umbrella } from './buildings'
import { crossing, landingLights, wharf } from './infrastructure'
import { harbor, promenade } from './promenade'
import { avenues, inside } from './terrain'

// Distância livre para a implantação de quarteirões, canteiros e árvores.
// O campo é descartado depois da montagem. Não entra no loop de desenho.
export function lots() {
  const width = 768
  const grid = new Float32Array(width * width).fill(8)
  function reserve(p: Point, radius: number) {
    const x = p.x * 4 + 384,
      z = p.z * 4 + 384
    const margin = (radius + 2.5) * 4
    for (let j = Math.max(0, Math.floor(z - margin)); j < Math.min(width, z + margin); j++) {
      for (let i = Math.max(0, Math.floor(x - margin)); i < Math.min(width, x + margin); i++) {
        const index = j * width + i
        grid[index] = Math.min(grid[index], Math.sqrt((x - i) ** 2 + (z - j) ** 2) / 4 - radius)
      }
    }
  }
  function protect(points: Point[], radius: number) {
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1],
        dx = points[i].x - p.x,
        dz = points[i].z - p.z
      const n = Math.ceil(Math.hypot(dx, dz))
      for (let j = 0; j < n; j++) reserve({ x: p.x + (dx * j) / n, z: p.z + (dz * j) / n }, radius)
    }
  }
  function free(p: Point) {
    return grid[(384 + Math.round(p.z * 4)) * width + 384 + Math.round(p.x * 4)]
  }
  for (const p of places) {
    if (p.key === 'igapo') reserve({ x: p.x + 0.9, z: p.z + 2.4 }, 5.7)
    else reserve(p, 1.08)
  }
  for (const { path } of avenues) protect(path, 0.98)
  for (const { mode, a, b, via } of links) {
    if (mode === 'rua') protect([places[a], ...(via ?? []), places[b]], 0.39)
  }
  for (const r of rivers) protect(r.points, r.width / 2 + 0.32)
  protect(runway, 1.15)
  protect(bridge, 1.24)
  return { free, reserve }
}

export type Parcels = ReturnType<typeof lots>

// A posição é relativa ao nó navegável. O prolongamento lateral dos
// monumentos libera a entrada da praça para o peão e para os outros jogadores.
const sites: Record<string, [number, number, number, number, number]> = {
  teatro: [2.06, -4.54, -0.12, 1.49, 2.78],
  largo: [-0.17, -2.73, 0.21, 0.86, 1.39],
  mercado: [-1.12, -3.69, 0.12, 1.4, 2.71],
  porto: [-2.14, -3.88, 0.03, 1.18, 2.32],
  arena: [-4.33, -4.48, 0.07, 1.53, 3.13],
  aeroporto: [0, -4.19, 0.11, 1.46, 3],
  musa: [-2.48, -1.54, 0.23, 1.32, 1.13],
  ducke: [1.29, -2.87, 0.15, 1.1, 1.58],
  feira: [0.6, -2.87, 0.04, 0.95, 2.1],
  catalao: [-1.69, -2.01, 0.12, 0.94, 1.62],
  'ponta-negra': [1.87, -2.21, 0.26, 1.23, 1.18],
  lua: [0.81, -1.99, -0.12, 1.08, 1.18],
  'hotel-centro': [4.12, -3.47, 0.33, 0.71, 1.82],
  vieiralves: [4.81, -3.62, 0.11, 0.66, 1.84],
}

function frontage(lots: Parcels, p: Point): number[] {
  let selected: number[] = []
  let best = -Infinity
  for (const distance of [2.99, 3.58, 4.15]) {
    for (let i = 0; i < 20; i++) {
      const angle = ((i - 10) * tau) / 20
      const dx = -distance * Math.sin(angle),
        dz = -distance * Math.cos(angle)
      const site = { x: p.x + dx, z: p.z + dz }
      const room = lots.free(site)
      const score =
        Math.min(room, 2.15) - distance * 0.19 + Math.cos(angle - 0.4) * 0.41 - (inside(site, land) ? 0 : 5)
      if (score <= best) continue
      best = score
      const yaw = Math.abs(angle) < 1.5 ? angle * 0.7 + 0.16 : angle + Math.PI
      selected = [dx, dz, yaw, T.MathUtils.clamp(room / 1.9, 0.61, 0.94), 2.05]
    }
  }
  return selected
}

export function landmarks(k: Kit, root: Parent, parcels: Parcels, scale: number) {
  const centers = places.map(({ x, z }) => pos(x, 0.3, z))
  const heights = places.map(() => 0)
  const bridgeCenter = crossing(k, root)
  landingLights(k, root)
  promenade(k, root, parcels)
  for (const p of places) {
    if (p.key === 'ponte') {
      centers[p.id] = bridgeCenter
      heights[p.id] = 7.4
      continue
    }
    if (['igapo', 'encontro', 'botos'].includes(p.key)) continue
    if (p.port && p.key !== 'catalao') wharf(k, root, p, p.key === 'porto')
    const [dx, dz, angle, size, radius] = sites[p.key] ?? frontage(parcels, p)
    const zoom = size * (sites[p.key] ? scale : 1)
    const g = group(root, p.x + dx, -0.014, p.z + dz, zoom, angle)
    parcels.reserve(g.position, radius * zoom)
    if (p.key === 'catalao') k.box(g, '#ac6d3b', 0, -0.12, 0, 3.05, 0.43, 2.22)
    else if (sites[p.key] && !['lua', 'ponta-negra', 'arena', 'largo', 'feira'].includes(p.key)) {
      k.box(g, '#c6b899', 0, -0.12, 0, radius * 1.86, 0.22, radius * 1.47)
    } else if (!['largo', 'ponta-negra', 'lua', 'arena'].includes(p.key)) {
      k.box(g, '#deb785', 0, -0.11, 0, 2.26, 0.22, 1.76)
    }
    switch (p.landmark ?? p.key) {
      case 'teatro':
        theater(k, g)
        break
      case 'mercado':
        market(k, g)
        break
      case 'largo':
        monument(k, g)
        break
      case 'arena':
        arena(k, g)
        break
      case 'musa':
        tower(k, g)
        break
      case 'aeroporto':
        terminal(k, g)
        break
      case 'porto':
        harbor(k, g)
        break
      case 'industria':
        warehouse(k, g)
        break
      case 'feira':
        for (let j = -1; j <= 1; j++) {
          booth(
            k,
            group(g, j * 1.54, 0, j * j * -0.23, 1, j * 0.19),
            ['#c93545', '#048d89', '#eb9832'][j + 1],
            j ? '#ef7131' : '#f0c906',
          )
        }
        break
      case 'lua':
      case 'ponta-negra':
        for (let j = -1; j <= 1; j++)
          umbrella(k, group(g, j * 0.98, 0, j ? -0.6 : 0.54), ['#ef524b', '#008f97', '#f2aa31'][j + 1])
        break
      case 'shopping':
        gallery(k, g, p.id)
        break
      case 'hotel':
        hotel(k, g, p.id)
        break
      case 'residencial':
        for (const s of [-1, 1]) house(k, group(g, s * 0.98, 0, s * 0.24, 0.85), p.id + s)
        break
      default:
        if (p.port || p.experiences.includes('pesquisa') || p.key === 'mirante') shelter(k, g)
        else house(k, g, p.id, true)
    }
    const bounds = new T.Box3().setFromObject(g)
    heights[p.id] = bounds.max.y
    centers[p.id] = pos(g.position.x, bounds.max.y * 0.61, g.position.z)
  }
  return { centers, heights }
}
