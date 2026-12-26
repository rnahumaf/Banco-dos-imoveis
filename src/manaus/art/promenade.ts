import * as T from 'three'
import { places } from '../../../shared/manaus/map'
import { glass, gold, ivory, opening, roof, timber } from '../../world/architecture'
import { group, type Kit, type Parent } from '../../world/model'
import { hotel } from './buildings'
import type { Parcels } from './parcels'

const iron = '#273e42'
function lamp(k: Kit, parent: Parent, x: number, z: number) {
  const g = group(parent, x, 0, z)
  k.disc(g, iron, 0, 0.74, 0, 0.054, 1.59, 0.58, 8)
  k.disc(g, iron, 0, 0.1, 0, 0.123, 0.34, 0.67, 8)
  k.disc(g, gold, 0, 1.27, 0, 0.072, 0.123, 1, 8)
  for (const s of [-1, 1]) {
    k.line(g, iron, [0, 1.23, 0], [s * 0.23, 1.39, 0], 0.029)
    k.rock(g, '#ffffde', s * 0.23, 1.45, 0, 0.116)
  }
  k.rock(g, ivory, 0, 1.64, 0, 0.16)
}

function garden(k: Kit, parent: Parent) {
  k.box(parent, ivory, 0, 0.07, 0, 1.78, 0.21, 0.52)
  k.box(parent, '#347c36', 0, 0.19, 0, 1.73, 0.22, 0.47)
  const bloom = k.geometry('manaus-flower', () => new T.OctahedronGeometry(1))
  for (let i = -5; i <= 5; i++) {
    for (const z of [-0.099, 0.099]) {
      const tint = i % 4 ? (z > 0 ? '#fa4132' : '#ff8a29') : '#ffd127'
      k.part(parent, bloom, tint, i * 0.158, 0.31 + 0.03 * Math.sin(i), z, 0.113, 0.097, 0.11)
    }
  }
}

export function promenade(k: Kit, root: Parent, lots: Parcels) {
  const p = places.find((site) => site.key === 'largo')!
  const square = group(root, p.x, 0, p.z)
  for (let x = -4; x <= 4; x += 2) {
    for (let z = -5; z <= 1; z += 2) lots.reserve({ x, z: p.z + z }, 1.68)
  }
  for (const side of [-1, 1]) {
    lamp(k, square, side * 2.42, -4.62)
    lamp(k, square, side * 2.4, 0.91)
    garden(k, group(square, side < 0 ? -2.78 : 2.33, 0, -2.38, 1.19, Math.PI / 2))
    garden(k, group(square, side * 1.62, 0, 1.37, 0.96, side * 0.15))
    const bench = group(square, side * 2.56, 0, -0.44, 0.7, -side * 1.42)
    for (const x of [-0.65, 0.65]) k.box(bench, iron, x, 0.17, 0, 0.076, 0.46, 0.35)
    k.box(bench, timber, 0, 0.39, 0, 1.56, 0.1, 0.47)
    k.box(bench, '#ba6c35', 0, 0.66, -0.15, 1.56, 0.31, 0.067)
  }
  for (const [i, x] of [-44.1, -41.86, -39.5, -37.3].entries()) {
    const z = -17.56 + 0.93 * i
    lots.reserve({ x, z }, 1.31)
    hotel(k, group(root, x, -0.091, z, i % 2 ? 0.68 : 0.91, -0.54), i + 1)
  }
  for (const [x, z] of [
    [-14.37, 31.74],
    [-11.76, 32.5],
    [1.53, 34.97],
    [-7.36, 33.88],
  ])
    lamp(k, root, x, z)
}

export function harbor(k: Kit, g: Parent) {
  const { box } = k
  for (const side of [-1, 1]) {
    const hall = group(g, side * 0.95, 0, 0)
    box(hall, '#e9b767', 0, 0.73, 0, 1.81, 1.51, 2.38)
    for (const x of [-0.56, 0, 0.56])
      opening(k, hall, x, 0.03, 1.18, 0.41, 1.1, ivory, x ? glass : timber, true)
    box(hall, ivory, 0, 1.41, 1.21, 1.92, 0.11, 0.078)
    roof(k, group(hall, 0, 0, 0, 1, Math.PI / 2), 0, 1.52, 0, 2.71, 1.94)
    box(hall, '#92734a', 0, 0.98, 1.55, 1.86, 0.083, 0.64).rotation.x = 0.24
    for (const x of [-0.79, 0.79]) box(hall, timber, x, 0.46, 1.76, 0.053, 0.96, 0.053)
  }
}
