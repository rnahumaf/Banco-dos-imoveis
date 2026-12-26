import * as T from 'three'
import { group, type Kit, type Parent } from './model'

export const ivory = '#ffedcf',
  timber = '#773823',
  gold = '#fcb733',
  glass = '#165568',
  clay = '#bf4528'

// Parede, moldura, telhado e flor. A cor do par continua reservada ao selo do imóvel.
export const quarters = [
  { walls: ['#ed9279', '#76c8be', '#efb856'], trim: '#0b6574', roof: '#bd482c', flower: '#ee3e44' },
  { walls: ['#ffe5a8', '#f7b673', '#ffdfbf'], trim: '#245da1', roof: '#d45b36', flower: '#bb235c' },
  { walls: ['#d3dccb', '#f6e4c4', '#a8d3d9'], trim: '#15766a', roof: '#35687b', flower: '#966bcb' },
  { walls: ['#d7865d', '#e5b476', '#d9bc94'], trim: '#164950', roof: '#984028', flower: '#e88438' },
]

// Oito faces por folha ou pétala. As cores e transformações variam por instância.
export function petal(
  k: Kit,
  g: Parent,
  color: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
  d = w,
) {
  return k.part(
    g,
    k.geometry('petal', () => new T.OctahedronGeometry()),
    color,
    x,
    y,
    z,
    w,
    h,
    d,
  )
}

export function planter(k: Kit, root: Parent, x: number, y: number, z: number, width: number, bloom: string) {
  const pot = group(root, x, y, z, width)
  k.box(pot, '#914132', 0, 0.08, 0, 0.86, 0.16, 0.23)
  k.box(pot, '#e6804e', 0, 0.166, 0, 0.97, 0.072, 0.3)
  for (let j = -2; j <= 2; j++) {
    const h = 0.27 + 0.05 * (j % 2)
    petal(k, pot, j % 2 ? '#76a733' : '#25803d', j * 0.164, h, 0, 0.19, 0.18, 0.12).rotation.z = -j * 0.46
    if (!(j % 2)) petal(k, pot, bloom, j * 0.16, h + 0.116, 0.07, 0.113, 0.11, 0.123)
  }
}

// Semicírculo da bandeira de uma janela de arco, voltado para +Z.
export function fanlight(
  k: Kit,
  g: Parent,
  color: string,
  x: number,
  y: number,
  z: number,
  radius: number,
  height = radius,
) {
  const geo = k.geometry('fanlight', () => new T.CircleGeometry(1, 12, 0, Math.PI))
  return k.part(g, geo, color, x, y, z, radius, height)
}

export function opening(
  k: Kit,
  root: Parent,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  trim = ivory,
  pane = glass,
  door = false,
) {
  const frame = group(root, x, y, z)
  frame.scale.set(width, height, width)
  k.box(frame, trim, 0, 0.38, 0.033, 1, 0.76, 0.11)
  fanlight(k, frame, trim, 0, 0.759, 0.088, 0.5, 0.241)
  k.box(frame, pane, 0, 0.385, 0.097, 0.755, 0.695, 0.053)
  fanlight(k, frame, pane, 0, 0.731, 0.122, 0.378, 0.196)
  k.box(frame, trim, 0, 0.382, 0.132, 0.045, 0.685, 0.04)
  k.box(frame, trim, 0, 0.71, 0.134, 0.81, 0.032, 0.04)
  if (door) {
    k.box(frame, timber, 0, 0.12, 0.14, 0.78, 0.24, 0.055)
    k.box(frame, gold, 0.082, 0.375, 0.164, 0.065, 0.119, 0.054)
  } else {
    k.box(frame, trim, 0, 0.012, 0.13, 1.16, 0.066, 0.25)
    k.box(frame, '#5d9ca4', -0.2, 0.48, 0.128, 0.255, 0.39, 0.009)
  }
}

export function clockFace(k: Kit, parent: Parent, x: number, y: number, z: number, radius: number) {
  const clock = group(parent, x, y, z, radius)
  k.disc(clock, '#874728', 0, 0, 0, 1, 0.2).rotation.x = Math.PI / 2
  k.disc(clock, gold, 0, 0, 0.1, 0.96, 0.086).rotation.x = Math.PI / 2
  k.disc(clock, ivory, 0, 0, 0.15, 0.846, 0.043).rotation.x = Math.PI / 2
  for (const t of [0, 1, 2, 3]) {
    const mark = group(clock)
    mark.rotation.z = (t * Math.PI) / 2
    k.box(mark, timber, 0, 0.698, 0.184, 0.08, 0.176, 0.043)
  }
  k.box(clock, glass, -0.183, 0.124, 0.2, 0.101, 0.582, 0.052).rotation.z = 0.97
  k.box(clock, glass, 0.156, 0.22, 0.212, 0.066, 0.66, 0.052).rotation.z = -0.62
}

export function awning(
  k: Kit,
  parent: Parent,
  x: number,
  y: number,
  z: number,
  width: number,
  color: string,
  count = 7,
) {
  const root = group(parent, x, y, z, width)
  for (let j = 0; j < count; j++) {
    const px = (j + 0.5) / count - 0.5,
      tint = j % 2 ? ivory : color
    k.box(root, tint, px, -0.041, 0.107, 1 / count, 0.024, 0.249).rotation.x = 0.374
    k.box(root, tint, px, -0.111, 0.214, 1 / count, 0.068, 0.023)
    fanlight(k, root, tint, px, -0.143, 0.226, 0.5 / count, 0.031).rotation.z = Math.PI
  }
}

// Cada água do telhado tem doze canais. A faixa de telhas usa uma única malha de 48 triângulos.
function channels() {
  const positions: number[] = []
  for (let j = 0; j < 24; j++) {
    const a = j / 24 - 0.5,
      b = (j + 1) / 24 - 0.5
    const h = j % 2 ? 0.013 : 0,
      next = 0.013 - h
    positions.push(a, h, -0.5, a, h, 0.5, b, next, 0.5, a, h, -0.5, b, next, 0.5, b, next, -0.5)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  return geo
}

export function roof(
  k: Kit,
  root: Parent,
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number,
  color = clay,
) {
  const rise = depth * 0.18
  for (const s of [-1, 1]) {
    const panel = group(root, x, y + rise / 2, z + s * depth * 0.25)
    panel.rotation.x = s * Math.atan(0.36)
    k.box(panel, '#8d402f', 0, 0, 0, width, 0.051 * depth, depth * 0.55)
    k.part(panel, k.geometry('roof-tiles', channels), color, 0, depth * 0.026, 0, width, width, depth * 0.55)
  }
  k.box(root, color, x, y + rise, z, width * 1.011, depth * 0.089, depth * 0.097)
  k.box(root, timber, x, y, z, width * 0.963, depth * 0.056, depth * 0.927)
  k.box(root, color, x, y + rise * 0.31, z, width * 0.964, rise * 0.67, depth * 0.465)
}
