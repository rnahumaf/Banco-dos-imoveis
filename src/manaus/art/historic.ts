import {
  awning,
  clockFace,
  fanlight,
  glass,
  gold,
  ivory,
  opening,
  roof,
  timber,
} from '../../world/architecture'
import { group, tau, type Kit, type Parent, type Point } from '../../world/model'
import { triangles } from './geometry'

// A faixa de losangos acompanha a curvatura da cúpula. Cada escama tem
// iluminação própria, inclusive quando o teatro aparece em primeiro plano.
function dome() {
  const mesh = triangles()
  const point = (i: number, j: number): Point => {
    const angle = (i * tau) / 64,
      latitude = (j * Math.PI) / 32,
      radius = Math.cos(latitude)
    return [Math.sin(angle) * radius, Math.sin(latitude), Math.cos(angle) * radius]
  }
  for (let i = 0; i < 64; i++) {
    for (let j = 0; j < 16; j++) {
      const d = Math.abs((i % 8) - 3.5) + Math.abs(j - 5) * 0.82
      const tint =
        j === 0 || (j < 6 && d > 5.3)
          ? '#008050'
          : d < 2.1
            ? '#185391'
            : d < 2.85
              ? '#fff7c0'
              : d < 3.5
                ? '#189a61'
                : (i * 5 + j * 3) % 7 > 4
                  ? '#e7a902'
                  : '#ffcc19'
      const a = point(i, j),
        b = point(i + 1, j),
        c = point(i + 1, j + 1),
        d1 = point(i, j + 1)
      mesh.face(tint, a, b, c)
      if (j < 15) mesh.face(tint, a, c, d1)
    }
  }
  return mesh.finish()
}

export function theater(k: Kit, g: Parent) {
  const { box, disc } = k
  const pink = '#eb847d',
    shadow = '#bf5255',
    copper = '#374e59'
  for (let j = 0; j < 3; j++) {
    box(
      g,
      j === 1 ? '#e2be9e' : ivory,
      0,
      0.05 + j * 0.09,
      0.24 - j * 0.08,
      5 - j * 0.13,
      0.1,
      4.22 - j * 0.16,
    )
  }
  box(g, pink, 0, 1.43, 0, 4.42, 2.36, 3.48)
  for (const h of [0.33, 1.35, 2.49, 2.71]) box(g, ivory, 0, h, 0, 4.62, 0.11, 3.6)
  box(g, shadow, 0, 2.59, 0, 4.47, 0.19, 3.52)
  roof(k, g, 0, 2.76, 0, 4.46, 3.38, '#843f32')
  for (const side of [-1, 1]) {
    const wing = group(g, 2.2 * side, 0, 0, 1, (side * Math.PI) / 2)
    for (const x of [-1.19, -0.4, 0.4, 1.19]) {
      opening(k, wing, x, 0.45, 0, 0.47, 0.74)
      opening(k, wing, x, 1.56, 0, 0.47, 0.77)
    }
    box(g, pink, 1.74 * side, 1.45, 1.73, 0.98, 2.4, 0.42)
    opening(k, g, 1.74 * side, 0.43, 1.95, 0.49, 0.74)
    opening(k, g, 1.74 * side, 1.57, 1.95, 0.49, 0.74)
    box(g, ivory, side * 1.74, 2.68, 1.67, 1.11, 0.15, 0.75)
    box(g, '#923e36', side * 1.74, 2.83, 1.51, 1.02, 0.19, 0.9)
    fanlight(k, g, ivory, side * 1.74, 2.28, 2.025, 0.31, 0.17)
    for (const x of [1.31, 2.15]) box(g, ivory, x * side, 1.45, 1.98, 0.074, 2.39, 0.079)
  }
  for (const i of [-1, 0, 1]) {
    opening(k, g, i * 0.78, 0.28, 1.74, 0.65, 0.99, ivory, '#603333', true)
    opening(k, g, i * 0.78, 1.42, 1.74, 0.62, 0.96, ivory, glass)
  }
  for (const x of [-1.18, -0.4, 0.4, 1.18]) {
    box(g, ivory, x, 0.82, 1.95, 0.15, 1.11, 0.18)
    disc(g, ivory, x, 1.91, 1.98, 0.089, 1.1, 0.78, 8)
    for (const y of [1.49, 2.4]) box(g, ivory, x, y, 1.98, 0.2, 0.13, 0.2)
  }
  for (const y of [1.36, 1.65, 2.51]) box(g, ivory, 0, y, 2.04, 2.66, y === 1.65 ? 0.06 : 0.13, 0.19)
  for (let i = -8; i <= 8; i++) box(g, ivory, i * 0.15, 1.5, 2.09, 0.048, 0.29, 0.042)
  fanlight(k, g, ivory, 0, 2.565, 2.07, 1.27, 0.54)
  fanlight(k, g, pink, 0, 2.57, 2.08, 1.06, 0.41)
  disc(g, ivory, 0, 2.76, 2.1, 0.18, 0.05).rotation.x = Math.PI / 2
  for (const s of [-1, 1]) {
    k.line(g, ivory, [s * 0.19, 2.73, 2.13], [s * 0.68, 2.67, 2.13], 0.059, 0.33)
    k.rock(g, ivory, s * 0.33, 2.83, 2.116, 0.075)
  }
  disc(g, ivory, 0, 3.16, -0.17, 1.42, 0.26, 0.97, 32)
  disc(g, copper, 0, 3.39, -0.17, 1.37, 0.33, 0.98, 32)
  for (let i = 0; i < 32; i++) {
    const t = (i * tau) / 32
    disc(g, '#e3b567', Math.sin(t) * 1.36, 3.39, Math.cos(t) * 1.36 - 0.17, 0.026, 0.35, 1, 5)
  }
  disc(g, gold, 0, 3.57, -0.17, 1.38, 0.07, 0.99, 32)
  k.part(g, k.geometry('manaus-dome', dome), '#ffffff', 0, 3.59, -0.17, 1.33, 1.31, 1.33)
  for (const [y, r, h] of [
    [4.88, 0.26, 0.09],
    [5, 0.16, 0.21],
    [5.12, 0.22, 0.08],
  ]) {
    disc(g, copper, 0, y, -0.17, r, h)
  }
  disc(g, gold, 0, 5.23, -0.17, 0.112, 0.21, 0)
}

export function booth(k: Kit, root: Parent, color: string, fruit: string) {
  const { box } = k
  box(root, timber, 0, 0.24, 0, 1.25, 0.5, 0.63)
  box(root, '#ffcb86', 0, 0.53, 0, 1.4, 0.09, 0.72)
  for (const x of [-0.57, 0.57]) box(root, timber, x, 0.88, -0.25, 0.064, 0.74, 0.064)
  for (let i = -2; i <= 2; i++) {
    for (let j = -1; j <= 1; j++) {
      k.rock(root, j === 1 ? '#86bf33' : fruit, i * 0.21, j ? 0.63 : 0.71, j * 0.19, 0.12)
    }
  }
  awning(k, root, 0, 1.23, -0.27, 1.56, color)
  box(root, color, 0, 1.21, -0.42, 1.56, 0.06, 0.34).rotation.x = -0.27
}

export function market(k: Kit, g: Parent) {
  const { box, line } = k
  const brick = '#bc442d',
    sand = '#ebd4a1',
    iron = '#224651'
  box(g, '#d0ad84', 0, 0.055, 0, 5.11, 0.12, 3.6)
  for (let i = -1; i <= 1; i++) {
    const hall = group(g, i * 1.59, 0, -0.24, 1, Math.PI / 2)
    const h = i ? 1.05 : 1.37
    box(hall, iron, 0, h * 0.5, 0, 2.67, h, 1.43)
    for (const z of [-0.72, 0.72]) {
      for (let j = -2; j <= 2; j++) {
        const x = j * 0.49
        box(hall, '#689993', x, h / 2, z, 0.4, h * 0.76, 0.075)
        line(hall, iron, [x - 0.22, 0.13, z * 1.06], [x + 0.22, h, z * 1.06], 0.037)
      }
    }
    roof(k, hall, 0, h, 0, 2.83, 1.6, '#d55b32')
    box(hall, iron, 0, h + 0.29, 0, 2.17, 0.24, 0.52)
    roof(k, hall, 0, h + 0.44, 0, 2.41, 0.69, '#ed733c')
  }
  roof(k, g, 0, 1.06, 1.41, 5.86, 1.14, '#da5936')
  box(g, iron, 0, 1.04, 1.97, 5.84, 0.095, 0.072)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * (0.96 + i * 0.77)
      booth(k, group(g, x, 0.11, 1.63, 0.46), ['#cb3227', '#eba717', '#278577'][i], i ? '#df3a1a' : '#ffcb1c')
      for (let j = 0; j < 8; j++) {
        const arch = (n: number): Point => [
          x + Math.cos((n * Math.PI) / 8) * 0.386,
          0.63 + Math.sin((n * Math.PI) / 8) * 0.33,
          2,
        ]
        line(g, '#b2bca7', arch(j), arch(j + 1), 0.022)
      }
      box(g, iron, x + s * 0.386, 0.56, 1.99, 0.068, 1.09, 0.086)
    }
  }
  box(g, iron, 0, 1.06, 1.47, 1.14, 1.91, 0.98)
  for (const x of [-0.51, -0.34, -0.17, 0, 0.17, 0.34, 0.51]) {
    box(g, '#81a7a2', x, 1.12, 1.97, 0.137, 0.75, 0.047)
    box(g, sand, x, 1.14, 2, 0.018, 0.85, 0.05)
  }
  for (const h of [0.76, 1.15, 1.5]) box(g, sand, 0, h, 2, 1.11, 0.037, 0.046)
  opening(k, g, 0, 0.11, 1.98, 0.54, 0.62, sand, timber, true)
  clockFace(k, g, 0, 1.98, 2.17, 0.27)
  for (const x of [-0.56, 0.56]) {
    box(g, iron, x, 1.11, 2.02, 0.07, 2.12, 0.071)
    line(g, sand, [0, 1.64, 2.04], [x, 1.53, 2.04], 0.026)
    line(g, brick, [0, 2.65, 2.04], [x, 2.17, 2.04], 0.064)
  }
  box(g, iron, 0, 2.21, 1.52, 1.15, 0.44, 1.03)
  k.disc(g, brick, 0, 2.6, 1.52, 0.88, 0.51, 0, 4).rotation.y = Math.PI / 4
  k.rock(g, gold, 0, 2.89, 1.52, 0.082)
}

export function monument(k: Kit, g: Parent) {
  const { disc, line, rock } = k
  const bronze = '#305457'
  for (let j = 0; j < 4; j++)
    disc(g, j % 2 ? '#b59b83' : ivory, 0, 0.07 + j * 0.135, 0, 1.35 - j * 0.13, 0.15)
  disc(g, ivory, 0, 1.09, 0, 0.71, 1.13, 0.73, 8)
  disc(g, '#e5ceaa', 0, 1.7, 0, 0.65, 0.22)
  for (let i = 0; i < 4; i++) {
    const ship = group(g, 0, 0.74, 0, 1, (i * tau) / 4)
    rock(ship, bronze, 0, 0, 0.84, 0.31, 0.26, 0.49)
    line(ship, bronze, [0, 0, 1.09], [0, 0.38, 1.39], 0.097, 0.61)
    rock(ship, '#e5ab55', 0, 0.31, 1.32, 0.1)
  }
  rock(g, bronze, 0, 1.95, 0, 0.41, 0.32, 0.4)
  disc(g, bronze, 0, 2.42, 0, 0.27, 0.72, 0.44, 10)
  rock(g, bronze, 0, 2.88, 0, 0.14, 0.17, 0.14)
  line(g, bronze, [-0.08, 2.65, 0], [-0.44, 2.36, 0.05], 0.08)
  line(g, bronze, [0.07, 2.65, 0], [0.34, 3.07, 0.08], 0.08)
  rock(g, gold, 0.34, 3.13, 0.08, 0.098)
}
