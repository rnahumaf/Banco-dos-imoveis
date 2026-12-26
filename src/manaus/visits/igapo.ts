import { places } from '../../../shared/manaus/map'
import { group, tau, type Kit, type Parent } from '../../world/model'
import type { Models } from './models'

function lily(k: Kit, parent: Parent, flower: string | undefined, tint: string) {
  k.disc(parent, '#994634', 0, 0.017, 0, 0.92, 0.105, 1.07, 24)
  k.disc(parent, tint, 0, 0.063, 0, 0.95, 0.036, 1, 24)
  k.ring(parent, '#a5ca54', 0, 0.104, 0, 0.953, 0.039)
  for (let i = 0; i < 14; i++) {
    const a = (tau * i) / 14
    const branch = group(parent, 0, 0, 0, 1, a)
    k.box(branch, '#94ba4f', 0, 0.084, 0.45, 0.027, 0.01, 0.78)
  }
  if (!flower) return
  const bloom = group(parent, 0.81, 0.116, 0.59)
  for (const layer of [0, 1]) {
    for (let i = 0; i < 9; i++) {
      const petal = group(bloom, 0, layer * 0.054, 0, layer ? 0.75 : 1, (i + layer / 2) * tau / 9)
      k.rock(petal, layer ? '#fff3d9' : flower, 0, 0.083, 0.19, 0.101, 0.06, 0.198)
        .rotation.x = layer ? -0.89 : -0.44
    }
  }
  k.rock(bloom, '#ffb231', 0, 0.176, 0, 0.11, 0.089, 0.11)
}

function tree(k: Kit, parent: Parent) {
  const bark = '#805239'
  k.disc(parent, bark, 0, 1.23, 0, 0.262, 2.89, 0.59, 7)
  for (let i = 0; i < 6; i++) {
    const branch = group(parent, 0, 0, 0, 1, i * tau / 6)
    k.line(branch, bark, [0, 0.82, 0], [0, -0.21, 0.81], 0.13, 0.49)
    const h = 2.05 + (i % 3) * 0.36
    k.line(branch, '#71432d', [0, 1.51, 0], [0, h, 0.96], 0.108, 0.48)
    k.rock(branch, ['#087454', '#339247', '#6cae39'][i % 3], 0, h + 0.24, 0.81, 0.735, 0.641, 0.819)
    if (i % 2) {
      k.line(branch, '#287044', [0, h + 0.1, 1.19], [0, h - 0.94, 1.22], 0.033)
      for (let j = 0; j < 4; j++)
        k.rock(branch, '#84b63d', j % 2 ? 0.08 : -0.08, h - 0.89 + j * 0.18, 1.22, 0.102, 0.143, 0.044)
          .rotation.z = j % 2 ? 0.61 : -0.61
    }
  }
  k.rock(parent, '#91b93e', 0, 3.08, 0, 0.923, 0.723, 0.83)
}

function boardwalk(k: Kit, parent: Parent) {
  for (let j = 0; j < 19; j++) {
    const z = 0.59 - j * 0.23
    k.box(parent, j % 3 ? '#be7d4a' : '#da985d', 0, 0.087, z, j < 6 ? 2.08 : 1.29, 0.081, 0.215)
    if (j % 3) continue
    for (const side of [-1, 1]) {
      const x = side * (j < 6 ? 0.92 : 0.61)
      k.disc(parent, '#774834', x, 0.13, z, 0.055, 0.87, 1, 7)
      k.disc(parent, '#f2ba79', x, 0.532, z, 0.062, 0.048, 1, 7)
      if (j < 18) {
        const next = side * (j < 3 ? 0.92 : 0.61)
        k.line(parent, '#edc48d', [x, 0.478, z], [next, 0.478, z - 0.69], 0.022)
      }
    }
  }
}

export function igapo({ k, piece }: Models, root: Parent) {
  const { x, z } = places[12]
  const area = group(root, x, -0.075, z)
  area.add(piece('passarela', (g) => {
    boardwalk(k, g)
    for (const [a, b, h] of [[-2.31, -0.78, 1.08], [1.59, -2.61, 1.2], [3.72, -0.8, 0.83]]) {
      tree(k, group(g, a, 0, b, h, a))
    }
    // Garça pousada no guarda-corpo.
    const bird = group(g, -0.92, 0.57, 0.59, 1, 0.89)
    for (const dx of [-0.062, 0.062])
      k.line(bird, '#393934', [dx, 0, 0], [dx, 0.296, 0], 0.014)
    k.rock(bird, '#fff9e3', 0, 0.386, -0.043, 0.155, 0.159, 0.287)
    k.line(bird, '#fdf7dc', [0, 0.406, 0.155], [0, 0.724, 0.107], 0.069, 0.74)
    k.rock(bird, '#fff8e6', 0, 0.757, 0.148, 0.107)
    k.line(bird, '#eb9524', [0, 0.76, 0.229], [0, 0.746, 0.506], 0.046, 0)
    for (const dx of [-0.089, 0.089]) k.rock(bird, '#202738', dx, 0.782, 0.179, 0.018)
  }))
  const leaves = [
    [-1.47, 0.93, 0.49], [-0.77, 1.88, 0.56], [0.34, 2.48, 0.61], [1.65, 2.61, 0.51],
    [2.6, 1.93, 0.65], [3.36, 0.84, 0.51], [1.56, 0.31, 0.47], [2.26, -0.39, 0.43],
    [-1.07, -0.76, 0.31], [0.59, 1.43, 0.376], [2.22, 0.99, 0.32],
  ].map(([a, b, size], i) => {
    const style = i % 4
    const leaf = piece('vitória' + style, (g) => lily(k, g, ['#ff9bba', undefined, '#fff1da'][style],
      style % 2 ? '#518b35' : '#6ca33f'))
    // A lagoa tem o centro deslocado em relação à chegada da passarela.
    leaf.position.set(0.9 + (a - 0.9) * 1.12, 0, 0.6 + (b - 0.6) * 1.12)
    leaf.scale.setScalar(size * 1.12)
    leaf.rotation.y = i * 1.31
    area.add(leaf)
    return leaf
  })
  return (t: number) => {
    leaves.forEach((leaf, i) => {
      leaf.position.y = 0.008 + 0.009 * Math.cos(t + i)
      leaf.rotation.x = Math.sin(t * 0.83 + i) * 0.032
    })
  }
}
