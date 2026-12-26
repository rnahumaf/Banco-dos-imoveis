import { links, places } from '../../shared/manaus/map'
import type { Link, Point } from '../../shared/manaus/model'

export function roadPoints(link: Link): Point[] {
  return [places[link.a], ...(link.via ?? []), places[link.b]]
}

/** Som, movimento e prévia usam a mesma polilinha e o mesmo relógio em segundos. */
export function travel(path: number[]) {
  let duration = 0
  const parts = path.slice(1).map((to, i) => {
    const from = path[i]
    const link = links.find((l) => (l.a === from && l.b === to) || (l.a === to && l.b === from))
    if (!link) throw new RangeError('Trecho inexistente no mapa.')
    const points = roadPoints(link)
    if (link.a !== from) points.reverse()
    let length = 0
    const segments = points.slice(1).flatMap((b, j) => {
      const a = points[j]
      const distance = Math.hypot(b.x - a.x, b.z - a.z)
      if (distance < 0.0001) return []
      length += distance
      return [{ a, b, distance, end: length, yaw: Math.atan2(b.x - a.x, b.z - a.z) }]
    })
    const start = duration
    const seconds = Math.max(0.6, Math.sqrt(length) * (link.mode === 'barco' ? 0.35 : 0.28))
    duration += seconds
    return { start, duration: seconds, length, mode: link.mode, points, segments }
  })
  if (duration > 3.4) {
    const ratio = 3.4 / duration
    for (const p of parts) {
      p.start *= ratio
      p.duration *= ratio
    }
    duration = 3.4
  }
  function at(time: number) {
    const t = Math.min(duration, Math.max(time, 0))
    const p = parts.find((part) => t < part.start + part.duration) ?? parts.at(-1)
    if (!p?.segments.length) return { ...places[path.at(-1)!], yaw: 0, water: false }
    const distance = p.length * Math.min(1, (t - p.start) / p.duration)
    const { a, b, distance: span, end, yaw } = p.segments.find((s) => distance < s.end) ?? p.segments.at(-1)!
    const ratio = 1 - (end - distance) / span
    return {
      x: a.x + (b.x - a.x) * ratio,
      z: a.z + (b.z - a.z) * ratio,
      yaw,
      water: p.mode === 'barco',
    }
  }
  return { duration, parts, at }
}
