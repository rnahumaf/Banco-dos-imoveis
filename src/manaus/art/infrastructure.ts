import { CatmullRomCurve3 } from 'three'
import { bridge, coast, runway } from '../../../shared/manaus/geodata'
import { links, places } from '../../../shared/manaus/map'
import type { Point } from '../../../shared/manaus/model'
import { gold, ivory, timber } from '../../world/architecture'
import { group, pos, type Kit, type Parent, type Point as Vertex } from '../../world/model'
import { triangles } from './geometry'

export function crossing(k: Kit, root: Parent) {
  const { box, line } = k
  const [a, b, c] = bridge
  const length = Math.hypot(b.x - a.x, b.z - a.z)
  const yaw = Math.atan2(b.x - a.x, b.z - a.z)
  const span = group(root, a.x, 0, a.z, 1, yaw)
  const h = 1.86,
    ramp = 5.4
  function deck(parent: Parent, start: number, rise: number, run: number, height: number) {
    const part = group(parent, 0, height + rise / 2, start + run / 2)
    part.rotation.x = -Math.atan2(rise, run)
    const d = Math.hypot(run, rise)
    box(part, '#bec8c4', 0, -0.14, 0, 2.02, 0.26, d + 0.05)
    box(part, '#566170', 0, 0, 0, 1.72, 0.061, d)
    for (const s of [-1, 1]) box(part, ivory, s * 0.93, 0.093, 0, 0.092, 0.22, d)
    box(part, gold, 0, 0.04, 0, 0.046, 0.013, d)
  }
  deck(span, 0, h, ramp, 0)
  deck(span, ramp, 0, length - ramp, h)
  const end = group(root, b.x, 0, b.z, 1, Math.atan2(c.x - b.x, c.z - b.z))
  deck(end, 0, -h, Math.hypot(c.x - b.x, c.z - b.z), h)
  for (const z of [2.8, ramp, length - 1.5, length]) {
    const top = h * Math.min(1, z / ramp)
    for (const s of [-1, 1]) box(span, ivory, 0.57 * s, top / 2 - 0.22, z, 0.27, top + 0.32, 0.33)
    box(span, ivory, 0, top - 0.3, z, 1.95, 0.21, 0.49)
  }
  const pier = group(span, 0, h, (length + ramp - 1.5) * 0.5)
  const mast = '#ffbe23'
  for (const s of [-1, 1]) {
    line(pier, mast, [0, -2.28, 0], [1.17 * s, 0, 0], 0.215)
    line(pier, mast, [1.17 * s, 0, 0], [0, 2.8, 0], 0.182, 0.84)
    for (const side of [-1, 1]) {
      for (let i = 1; i <= 8; i++) {
        line(pier, '#fff5c2', [0, 2.74 + i * 0.32, 0], [0.88 * s, 0.16, side * (0.41 + i * 0.665)], 0.028)
      }
    }
  }
  box(pier, mast, 0, 4.04, 0, 0.34, 2.89, 0.34)
  box(pier, '#ed782d', 0, 5.47, 0, 0.37, 0.12, 0.37)
  return pier.localToWorld(pos(0, 2.68, 0))
}

export function wharf(k: Kit, root: Parent, p: Point, large: boolean) {
  const { box, disc } = k
  let distance = Infinity,
    yaw = 0
  for (let i = 1; i < coast.length; i++) {
    const a = coast[i - 1],
      b = coast[i]
    const dx = b.x - a.x,
      dz = b.z - a.z
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)))
    const d = Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz)
    if (d < distance) {
      distance = d
      yaw = Math.atan2(-dz, dx)
    }
  }
  const g = group(root, p.x, 0, p.z, 1, yaw)
  const w = large ? 6.4 : 2.64,
    z = large ? 0.1 : 2.03
  box(g, timber, 0, -0.14, z - 1.08, 1.25, 0.21, 3.91)
  for (let j = 0; j < 8; j++) {
    box(g, j % 2 ? '#c78c50' : '#dca567', 0, -0.026, z - 0.97 - j * 0.27, 1.21, 0.032, 0.258)
  }
  box(g, '#73462e', 0, -0.21, z, w, 0.37, 1.66)
  for (let i = 0; i < 7; i++)
    box(g, i % 2 ? '#c68850' : '#e4a766', 0, -0.034, z + (i - 3) * 0.24, w, 0.069, 0.225)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      disc(g, timber, s * w * 0.46, -0.085, z + t * 0.61, 0.12, 0.91, 1, 8)
      disc(g, ivory, s * w * 0.46, 0.28, z + t * 0.61, 0.13, 0.089, 1, 8)
    }
  }
  if (large) {
    for (const [i, color] of ['#528798', gold].entries())
      box(g, color, -2.43, 0.22, i ? -0.27 : 0.36, 0.77, 0.44, 0.56)
    marketWalk(k, root)
  }
}

// A borda do cais acompanha os pontos intermediários da caminhada,
// inclusive no trecho em que a fachada se projeta além da margem.
function marketWalk(k: Kit, root: Parent) {
  const access = links.find(({ a, b }) => places[a].key === 'porto' && places[b].key === 'mercado')!
  const curve = new CatmullRomCurve3(
    [places[access.a], ...(access.via ?? []), places[access.b]].map((p) => pos(p.x, 0, p.z)),
  )
  const path = curve.getSpacedPoints(Math.ceil(curve.getLength() * 3.35))
  const { face, finish } = triangles()
  const edge = (i: number, side: number, y = 0.018): Vertex => {
    const p = path[i],
      a = path[i - 1] ?? p,
      b = path[i + 1] ?? p
    const r = (side * 0.807) / Math.hypot(b.x - a.x, b.z - a.z)
    return [p.x - (b.z - a.z) * r, y, p.z + (b.x - a.x) * r]
  }
  for (let i = 1; i < path.length; i++) {
    const a = edge(i - 1, 1),
      b = edge(i, 1),
      c = edge(i, -1),
      d = edge(i - 1, -1)
    face(i % 2 ? '#d1975b' : '#e1ab73', a, b, c, a, c, d)
    const e = edge(i - 1, 1, -0.23),
      f = edge(i, 1, -0.23),
      g = edge(i, -1, -0.23),
      h = edge(i - 1, -1, -0.23)
    face(timber, a, e, b, b, e, f, c, g, d, d, g, h)
    if (i === path.length - 1) face(timber, b, f, c, c, f, g)
    if (i % 4 === 0) {
      k.disc(root, timber, b[0], -0.186, b[2], 0.107, 0.84, 1, 8)
      k.disc(root, ivory, b[0], 0.213, b[2], 0.111, 0.058, 1, 8)
    }
  }
  k.part(root, k.geometry('manaus-boardwalk', finish), '#ffffff', 0, 0, 0)
}

export function landingLights(k: Kit, g: Parent) {
  for (const [i, p] of runway.entries()) {
    const sign = i === 0 ? 1 : -1
    for (const s of [-1, 1]) {
      for (let j = 0; j < 3; j++)
        k.box(g, ivory, p.x + 0.59 * sign, -0.004, p.z + s * (0.3 + j * 0.21), 0.79, 0.031, 0.085)
      k.disc(g, gold, p.x, 0.06, p.z + s, 0.093, 0.18, 1, 6)
    }
  }
  const plane = group(g, (runway[0].x + runway[1].x) / 2, 0.39, runway[0].z, 1.28)
  k.bulb(plane, ivory, 0, 0, 0, 1.78, 0.25, 0.23)
  k.bulb(plane, '#376175', 1.27, 0.063, 0, 0.35, 0.13, 0.17)
  k.box(plane, '#ec4d2a', -1.39, 0.42, 0, 0.41, 0.81, 0.076).rotation.z = 0.37
  k.box(plane, '#f9ab35', -1.32, 0.11, 0, 0.45, 0.061, 1.24)
  for (const s of [-1, 1]) {
    k.box(plane, '#f6f8ed', -0.27, -0.01, s * 0.81, 0.57, 0.091, 1.51).rotation.y = -0.35 * s
    k.bulb(plane, '#ee542e', -0.027, -0.137, s * 0.84, 0.36, 0.13, 0.13)
    for (let j = -3; j <= 4; j++) k.box(plane, '#3a6374', j * 0.18, 0.061, s * 0.208, 0.083, 0.078, 0.054)
  }
}
