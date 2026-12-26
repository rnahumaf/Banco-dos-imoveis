import { glass, gold, ivory, roof, timber } from '../../world/architecture'
import { group, tau, type Kit, type Parent, type Point } from '../../world/model'
import { triangles } from './geometry'

// A seção vai das arquibancadas ao piso do lado de fora. O perfil
// arredondado cria uma cobertura contínua com a fachada da Arena.
function envelope() {
  const shell = triangles()
  const profile = [
    [1.88, 1.19, 0.18],
    [2.12, 1.37, 0.42],
    [2.23, 1.51, 0.61],
    [2.5, 1.8, 0.89],
    [2.62, 1.96, 1.06],
    [2.78, 2.16, 1.28],
    [2, 1.32, 1.57],
    [2.28, 1.58, 1.66],
    [2.76, 2.13, 1.7],
    [3.04, 2.4, 1.5],
    [3.08, 2.43, 0.94],
    [2.95, 2.3, 0.51],
    [2.83, 2.2, 0.09],
  ]
  const bend = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.64)
  const point = (i: number, j: number): Point => {
    const [rx, rz, y] = profile[j],
      t = (i * tau) / 48
    return [rx * bend(Math.sin(t)), y, rz * bend(Math.cos(t))]
  }
  const seats = ['#ffb426', '#de4c21', '#f58419', '#ffe372', '#b4321b']
  const weave = ['#fdf5dc', '#e1d5b9', '#d6e0e2', '#ffeed4']
  for (let i = 0; i < 48; i++) {
    for (let j = 0; j + 1 < profile.length; j++) {
      if (j === 5) continue
      const a = point(i, j),
        b = point(i + 1, j),
        c = point(i + 1, j + 1),
        d = point(i, j + 1)
      const tone = (i + j) % 4
      const paint = j < 5 ? seats[(i * 3 + j) % 5] : j >= 9 ? '#38525d' : weave[tone]
      shell.face(paint, a, d, c)
      shell.face(j < 5 ? paint : j >= 9 ? '#536867' : weave[(tone + 1) % 4], a, c, b)
    }
  }
  return shell.finish()
}

export function arena(k: Kit, g: Parent) {
  const { box, line } = k
  k.part(g, k.geometry('manaus-arena', envelope), '#ffffff', 0, 0, 0)
  box(g, '#547464', 0, 0.1, 0, 4.2, 0.15, 2.57)
  for (let j = 0; j < 10; j++) {
    box(g, j % 2 ? '#56b243' : '#70bd52', (j - 4.5) * 0.36, 0.192, 0, 0.36, 0.045, 2.15)
  }
  for (const x of [-1.66, 0, 1.66]) box(g, ivory, x, 0.218, 0, 0.026, 0.015, 1.95)
  for (const z of [-0.98, 0.98]) box(g, ivory, 0, 0.218, z, 3.35, 0.015, 0.023)
  k.ring(g, ivory, 0, 0.225, 0, 0.32, 0.05)
  for (const s of [-1, 1]) {
    box(g, ivory, s * 1.67, 0.43, 0, 0.061, 0.059, 0.68)
    for (const z of [-0.32, 0.32]) box(g, ivory, s * 1.67, 0.32, z, 0.05, 0.23, 0.05)
    for (const z of [-0.53, 0.53]) box(g, ivory, s * 1.46, 0.22, z, 0.4, 0.015, 0.025)
    box(g, ivory, s * 1.26, 0.22, 0, 0.025, 0.015, 1.08)
  }
  const p = (index: number, h: number, d: number): Point => {
    const t = (index * tau) / 24
    const bend = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.64)
    return [(2.08 + d) * bend(Math.sin(t)), h, (1.42 + d) * bend(Math.cos(t))]
  }
  for (let i = 0; i < 24; i++) {
    for (const s of [-1, 1]) {
      const a = p(i, 0.11, 0.92),
        b = p(i + s, 1.47, 1.13),
        c = p(i + s, 1.74, 0.72)
      line(g, '#fffefa', a, b, 0.072)
      line(g, '#fffefa', b, c, 0.05)
      line(g, '#fffefa', c, p(i + s * 1.5, 1.61, -0.07), 0.037)
    }
  }
}

export function tower(k: Kit, g: Parent) {
  const { box, line } = k
  const steel = '#415959',
    rails = '#f8ba4b'
  for (let f = 0; f < 3; f++) {
    const h = f * 1.83
    box(g, '#d7dcc9', 0, h + 1.83, 0, 1.54, 0.11, 1.54)
    for (const s of [-1, 1]) {
      for (const p of [-1, 1]) {
        box(g, steel, s * 0.61, h + 1.08, p * 0.61, 0.096, 2.15, 0.096)
        line(g, steel, [s * 0.61, h, p * 0.61], [-s * 0.61, h + 1.8, p * 0.61], 0.033)
        line(g, steel, [s * 0.61, h, p * 0.61], [s * 0.61, h + 1.8, -p * 0.61], 0.033)
      }
      for (const y of [1.99, 2.17]) {
        box(g, rails, s * 0.67, h + y, 0, 0.044, 0.049, 1.4)
        box(g, rails, 0, h + y, s * 0.67, 1.4, 0.049, 0.044)
      }
      const staircase = box(g, '#c4c8ae', 0, h + 0.915 + s * 0.447, s * 0.23, 1.45, 0.08, 0.38)
      staircase.rotation.z = s * 0.681
    }
  }
}

export function terminal(k: Kit, g: Parent) {
  const { box, disc } = k
  box(g, '#abaeb2', 0, 0.04, 0, 6.16, 0.08, 3.32)
  box(g, glass, 0, 0.72, 0.47, 5.25, 1.28, 1.58)
  for (let j = -5; j <= 5; j++) box(g, ivory, j * 0.5, 0.77, 1.26, 0.056, 1.41, 0.12)
  for (const y of [0.72, 1.41]) box(g, ivory, 0, y, 0.53, 5.54, 0.11, 1.82)
  box(g, '#d45d37', 0, 1.52, 0.49, 5.67, 0.18, 1.98)
  for (let j = -3; j <= 3; j++) box(g, '#fd9567', j * 0.71, 1.63, 0.49, 0.07, 0.078, 1.94)
  const control = group(g, -2.21, 0, -0.48)
  disc(control, ivory, 0, 1.31, 0, 0.32, 2.57, 0.7, 8)
  disc(control, glass, 0, 2.63, 0, 0.4, 0.49, 1.4, 8)
  disc(control, '#dc5127', 0, 2.92, 0, 0.61, 0.15, 0.82, 8)
  disc(control, ivory, 0, 3.24, 0, 0.041, 0.61)
  k.rock(control, '#e94126', 0, 3.58, 0, 0.08)
}

export function warehouse(k: Kit, g: Parent) {
  const { box, line } = k
  box(g, '#b57a52', -0.42, 0.7, -0.31, 3.26, 1.4, 2.13)
  for (const x of [-1.54, -0.43, 0.69]) {
    box(g, timber, x, 0.62, 0.76, 0.91, 1.19, 0.11)
    for (const y of [0.29, 0.58, 0.87]) box(g, '#96573c', x, y, 0.83, 0.86, 0.036, 0.04)
  }
  roof(k, g, -0.42, 1.41, -0.31, 3.55, 2.34, '#627984')
  const crane = group(g, 1.72, 0, 0.49, 1, 0.26)
  box(crane, gold, 0, 1.07, 0, 0.16, 2.12, 0.16)
  box(crane, glass, 0, 1.44, 0, 0.53, 0.38, 0.52)
  box(crane, gold, 0, 1.77, 0.55, 0.21, 0.17, 1.85)
  line(crane, '#6d5432', [0, 2.11, 0], [0, 1.81, 1.48], 0.033)
  line(crane, '#6d5432', [0, 1.76, 1.33], [0, 0.88, 1.33], 0.021)
  box(crane, '#d25534', 0, 0.74, 1.33, 0.57, 0.35, 0.38)
}
