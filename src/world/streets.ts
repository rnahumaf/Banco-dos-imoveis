import * as T from 'three'
import { exits, forks } from '../../shared/routes'
import { stops, islands } from './layout'
import { center, pos, tau } from './model'

// Todas as distâncias de circulação usam a mesma escala, inclusive nas pontes.
export const halfWidth = 2.08
export const plaza = 3.02
export const walkSpace = 1.28
export const nodes = stops.map((_, i) => center(i))
export const links = nodes.flatMap((a, i) =>
  exits(i).map((j) => {
    const b = nodes[j]
    const run = b.clone().sub(a).setY(0)
    const length = run.length(),
      forward = run.normalize(),
      side = pos(forward.z, 0, -forward.x)
    const bridge = Math.abs(a.y - b.y) > 0.01
    const level = (s: number) =>
      a.y + (b.y - a.y) * T.MathUtils.clamp((s - plaza) / (length - plaza * 2), 0, 1)
    const point = (s: number, x = 0, y = 0) =>
      a
        .clone()
        .addScaledVector(forward, s)
        .addScaledVector(side, x)
        .setY(level(s) + y)
    return {
      i,
      j,
      a,
      b,
      length,
      forward,
      side,
      bridge,
      point,
      level,
      heading: Math.atan2(forward.x, forward.z),
    }
  }),
)
export type Street = (typeof links)[number]
export function link(i: number, j: number) {
  return links.find((street) => street.i === i && street.j === j)!
}
export const facing = nodes.map((_, i) => {
  const direction = pos(0, 0, 0)
  for (const j of exits(i)) direction.add(link(i, j).forward)
  return Math.atan2(direction.x, direction.z)
})
export function distanceTo(p: T.Vector3, street: Street) {
  const dx = p.x - street.a.x,
    dz = p.z - street.a.z
  const s = T.MathUtils.clamp(dx * street.forward.x + dz * street.forward.z, 0, street.length)
  return Math.hypot(dx - s * street.forward.x, dz - s * street.forward.z)
}
export function clearance(p: T.Vector3, skip?: Street) {
  let min = Infinity
  for (const a of nodes) min = Math.min(min, Math.hypot(p.x - a.x, p.z - a.z) - plaza)
  for (const road of links) if (road !== skip) min = Math.min(min, distanceTo(p, road) - halfWidth)
  return min
}
export const along = (p: T.Vector3, angle: number, dist: number) =>
  p.clone().add(pos(Math.sin(angle) * dist, 0, Math.cos(angle) * dist))
export function onIsland(p: T.Vector3, area: number) {
  const hull = islands[area].outline
  let inside = false
  for (let i = 0, j = hull.length - 1; i < hull.length; j = i++) {
    const [x, z] = hull[i],
      [bx, bz] = hull[j]
    if (z > p.z !== bz > p.z && p.x < x + ((bx - x) * (p.z - z)) / (bz - z)) inside = !inside
  }
  return inside
}
export type Site = { pos: T.Vector3; r: number; kind: string }
export class Lots {
  occupied: Site[] = []
  free(p: T.Vector3, r: number) {
    return (
      clearance(p) > r + 0.1 &&
      this.occupied.every((l) => Math.hypot(p.x - l.pos.x, p.z - l.pos.z) >= l.r + r + 0.08)
    )
  }
  mark(p: T.Vector3, r: number, kind: string) {
    this.occupied.push({ pos: p.clone(), r, kind })
  }
  // Procura o lote livre mais próximo, sem sobrepor outra edificação nem invadir a via.
  nearest(want: T.Vector3, r: number, area: number, max: number, kind: string) {
    for (let n = 0; n <= (max / 0.195) ** 2; n++) {
      const p = along(want, n * 2.399963, 0.195 * Math.sqrt(n))
      if (onIsland(p, area) && this.free(p, r)) {
        this.mark(p, r, kind)
        return p
      }
    }
  }
}
// Os prédios permanentes ficam nas margens. Na orla podem ocupar um pequeno píer.
export function makeAddresses(lots: Lots) {
  return nodes.map((a, i) => {
    const area = stops[i][2]
    let best = Infinity,
      site = a
    const r = 1.5
    for (const d of [4.72, 5.18, 5.68, 6.12]) {
      for (let n = 0; n < 48; n++) {
        const p = along(a, facing[i] + (n * tau) / 48, d)
        if (!lots.free(p, r)) continue
        const cost =
          (d - 4.72) * 2 +
          Math.abs(Math.cos((n * tau) / 48)) +
          (onIsland(p, area) ? 0 : 1.2) -
          (p.x * (p.x - a.x) + p.z * (p.z - a.z)) * 0.003
        if (cost < best) {
          best = cost
          site = p
        }
      }
    }
    if (best === Infinity) throw new Error('Sem terreno livre para a casa ' + (i + 1))
    lots.mark(site, r, 'casa ' + i)
    return { pos: site, yaw: Math.atan2(a.x - site.x, a.z - site.z), r }
  })
}
const baseLots = new Lots()
export const addresses = makeAddresses(baseLots)
export const streetYaw = (i: number) => addresses[i].yaw + 0.43
export function blocks() {
  const lots = new Lots()
  lots.occupied = [...baseLots.occupied]
  return lots
}
// O morador ocupa sempre a mesma calçada, entre a praça e a fachada do imóvel.
export const doorsteps = nodes.map((node, i) =>
  node.clone().lerp(addresses[i].pos, 3.09 / node.distanceTo(addresses[i].pos)),
)
// A pessoa da vez fica no centro. As demais aguardam em arcos fora das trajetórias.
export const waiting = nodes.map((p, i) => {
  const spots: T.Vector3[] = []
  const sides = links.filter((e) => e.i === i || e.j === i)
  // Prioriza lados opostos para separar os primeiros personagens na câmera traseira.
  function spread() {
    const across = pos(Math.cos(streetYaw(i)), 0, -Math.sin(streetYaw(i)))
    const x = (v: T.Vector3) => v.clone().sub(p).dot(across)
    spots.sort((a, b) => Math.abs(x(b)) - Math.abs(x(a)))
    const other = spots.slice(1).sort((a, b) => Math.sign(x(spots[0])) * (x(a) - x(b)))[0]
    return [spots[0], other, ...spots.slice(1).filter((s) => s !== other)]
  }
  for (const radius of [2.48, 1.42]) {
    for (let d = 0; d <= 90; d++)
      for (const sign of [-1, 1])
        for (const delta of [d, -d]) {
          if (spots.length === 5) return spread()
          const angle = facing[i] + (sign * (90 + delta) * Math.PI) / 180
          const candidate = along(p, angle, radius)
          if (candidate.distanceTo(doorsteps[i]) < 1.04) continue
          if (sides.some((road) => distanceTo(candidate, road) < walkSpace)) continue
          if (spots.some((s) => s.distanceTo(candidate) < 1.13)) continue
          spots.push(candidate)
        }
  }
  if (spots.length < 5) throw new Error('Sem lugares de espera na casa ' + i)
  return spread()
})
export function arrowDistance(road: Street) {
  return Math.min(4.26, road.length * 0.52)
}
export const forkRoads = links.filter((e) => forks.includes(e.i))
