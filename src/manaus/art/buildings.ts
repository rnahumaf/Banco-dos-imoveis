import { awning, glass, gold, ivory, opening, planter, roof, timber } from '../../world/architecture'
import { group, tau, type Kit, type Parent } from '../../world/model'

const walls = ['#ffc06a', '#609cb2', '#ec956f', '#f4c094', '#72bfa4', '#ffc965']
const tiles = ['#cb5537', '#db6434', '#b15337', '#b65836', '#538690', '#ae5d42']

export function house(k: Kit, g: Parent, i: number, shop = false) {
  const { box } = k
  const color = walls[i % walls.length]
  const height = i % 3 === 2 ? 1.83 : 1.09
  box(g, color, 0, height / 2, 0, 2.03, height, 1.52)
  box(g, ivory, 0, 0.08, 0, 2.11, 0.16, 1.58)
  box(g, timber, 0.34, 0.42, 0.79, 0.47, 0.84, 0.09)
  box(g, ivory, -0.45, 0.59, 0.79, 0.69, 0.54, 0.085)
  box(g, glass, -0.45, 0.59, 0.83, 0.58, 0.43, 0.063)
  box(g, glass, 1.025, 0.57, 0, 0.05, 0.45, 0.57)
  if (height > 1.5) {
    box(g, ivory, 0, 1, 0, 2.09, 0.09, 1.7)
    for (const s of [-1, 1]) box(g, glass, s * 0.43, 1.41, 0.78, 0.46, 0.45, 0.102)
  }
  for (const s of [-1, 1]) {
    box(g, tiles[i % tiles.length], 0, height + 0.14, s * 0.45, 2.26, 0.15, 1.01).rotation.x = s * 0.35
  }
  if (shop) {
    awning(k, g, 0, 1.02, 0.79, 1.91, i % 2 ? '#0f9880' : '#d93d37')
    planter(k, g, -0.52, 0, 1.03, 0.78, '#ec3c5f')
  }
}

export function hotel(k: Kit, g: Parent, i: number) {
  const { box } = k
  const tint = ['#3f9897', '#4f7c93', '#d36847'][i % 3]
  const floors = 3 + (i % 3)
  box(g, ivory, 0, floors * 0.48, 0, 2.91, floors * 0.96, 1.98)
  for (let j = 0; j < floors; j++) {
    const y = j * 0.96
    box(g, tint, 0, y + 0.54, 0, 3.02, 0.61, 2.08)
    box(g, '#95cfcb', 0, y + 0.69, 1.05, 2.76, 0.11, 0.042)
    box(g, ivory, 0, y + 0.95, 0.07, 3.24, 0.14, 2.46)
  }
  for (const x of [-1.36, -0.46, 0.46, 1.36])
    box(g, ivory, x, floors * 0.48, 1.01, 0.094, floors * 0.96, 0.22)
  box(g, tint, 0, floors * 0.96 + 0.13, 0, 2.93, 0.15, 2.06)
  box(g, '#5bdae0', 0.52, floors * 0.96 + 0.23, 0, 1.38, 0.091, 1.62)
  box(g, ivory, -0.74, floors * 0.96 + 0.42, -0.32, 0.98, 0.49, 0.92)
  box(g, glass, 0, 0.44, 1.21, 0.86, 0.91, 0.08)
  box(g, gold, 0, 0.94, 1.45, 1.71, 0.16, 0.68)
}

export function gallery(k: Kit, g: Parent, i: number) {
  const { box } = k
  box(g, '#edc18e', 0, 1.03, 0, 3.54, 2.06, 1.98)
  for (const x of [-1.24, -0.43, 0.43, 1.24]) {
    opening(k, g, x, 0.08, 1, 0.69, 0.94, ivory, glass, Math.abs(x) < 1)
    opening(k, g, x, 1.18, 1, 0.61, 0.72)
  }
  box(g, ivory, 0, 1.07, 0, 3.61, 0.13, 2.2)
  box(g, ivory, 0, 2.1, 0, 3.69, 0.12, 2.19)
  roof(k, g, 0, 2.13, 0, 3.55, 2.09, tiles[i % tiles.length])
  for (const s of [-1, 1]) awning(k, g, s * 0.88, 1.11, 1, 1.75, s > 0 ? '#ab3430' : '#257d78')
}

export function umbrella(k: Kit, root: Parent, color: string) {
  k.disc(root, timber, 0, 0.59, 0, 0.047, 1.24, 1, 6)
  for (let i = 0; i < 10; i++) {
    const part = group(root, 0, 1.2, 0, 1, (i * tau) / 10)
    const petal = k.disc(part, i % 2 ? ivory : color, 0, -0.06, 0.31, 0.36, 0.072, 1, 5)
    petal.scale.x *= 0.61
    petal.rotation.x = 0.41
  }
  k.rock(root, color, 0, 1.3, 0, 0.11)
}

export function shelter(k: Kit, g: Parent) {
  const { box } = k
  box(g, '#e4b175', 0, 0.18, 0, 2.59, 0.19, 1.85)
  for (const side of [-1, 1]) {
    for (const s of [-1, 1]) box(g, timber, 1.01 * side, 0.68, 0.66 * s, 0.123, 1.62, 0.123)
    box(g, timber, side, 0.64, 0, 0.073, 0.088, 1.48)
  }
  box(g, '#c47b49', 0, 0.87, -0.74, 2.1, 1.39, 0.14)
  roof(k, g, 0, 1.53, 0, 2.81, 2.1, '#ceb65a')
}
