import * as T from 'three'
import { group, tau, type Kit, type Parent } from './model'
import {
  awning,
  clay,
  clockFace,
  fanlight,
  glass,
  gold,
  ivory,
  opening,
  petal,
  planter,
  roof,
  timber,
} from './architecture'

const bronze = '#b47633',
  fern = '#26814d',
  marine = '#174771',
  iron = '#134c57',
  lagoon = '#27bebb'

// As fachadas olham para +Z. Cada imóvel cabe no seu lote circular, inclusive beirais e balcões.
export function property(k: Kit, parent: Parent, tile: number) {
  const g = group(parent, 0, 0.122)
  // O porte é independente da planta. A câmera e a placa usam a altura final do telhado.
  g.scale.y = tile === 2 ? 1.187 : tile === 1 ? 1.27 : 1.11
  const { box, disc, line, rock } = k
  const pair = [-1, 1]
  function hall(x: number, width: number, height: number, wall: string, trim: string, top = clay) {
    const middle = group(g, x, 0, -0.13)
    box(middle, wall, 0, height / 2, 0, width, height, 1.05)
    box(middle, ivory, 0, 0.09, 0, width + 0.03, 0.174, 1.082)
    box(middle, ivory, 0, height - 0.075, 0, width + 0.072, 0.132, 1.122)
    opening(k, middle, 0, 0, 0.531, 0.44, 0.971, ivory, trim, true)
    roof(k, middle, 0, height + 0.012, 0, width + 0.072, 1.274, top)
    return middle
  }
  function arch(x: number, y: number, z: number, half: number, height: number, depth: number, color: string) {
    const geo = k.geometry('vault', () =>
      new T.CylinderGeometry(1, 1, 1, 16, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2),
    )
    k.part(g, geo, color, x, y, z, half, height, depth)
  }

  switch (tile) {
    // Baía das Cores
    case 1: {
      // Mercado de ferro, quatro torres, oitão envidraçado e banca de frutas.
      box(g, '#40a5a7', 0, 0.696, -0.092, 1.95, 1.384, 0.975)
      roof(k, g, 0, 1.485, -0.09, 2.11, 1.19, '#187b94')
      for (const side of pair)
        for (const back of pair) {
          const tower = group(g, side * 0.9, 0, back * 0.431 - 0.07)
          box(tower, '#74cec7', 0, 0.872, 0, 0.405, 1.744, 0.359)
          opening(k, tower, 0, 0.828, 0.182, 0.284, 0.664, ivory, iron)
          box(tower, ivory, 0, 1.661, 0, 0.498, 0.105, 0.483)
          disc(tower, '#166684', 0, 2.043, 0, 0.38, 0.694, 0, 4).rotation.y = Math.PI / 4
          disc(tower, gold, 0, 2.418, 0, 0.033, 0.254)
        }
      for (const j of [-1, 0, 1]) opening(k, g, j * 0.438, 0.136, 0.4, 0.436, 1.246, ivory, iron)
      awning(k, g, 0, 1.256, 0.423, 1.394, '#ea6738')
      box(g, timber, 0, 0.251, 0.722, 1.372, 0.492, 0.413)
      for (const h of [0.178, 0.466]) box(g, '#e58748', 0, h, 0.73, 1.426, 0.075, 0.421)
      for (let j = -4; j <= 4; j++) {
        const tint = ['#752549', gold, '#e3492a'][Math.floor((j + 4) / 3)]
        for (let n = 0; n < 2; n++) rock(g, tint, j * 0.151, 0.542 + n * 0.108, 0.833 - n * 0.126, 0.106)
      }
      break
    }
    case 2: {
      const pink = '#ed8975'
      box(g, pink, 0, 1.148, -0.081, 2.349, 2.292, 1.202)
      for (const y of [0.113, 1.062, 1.218, 2.192, 2.308])
        box(g, ivory, 0, y, -0.062, 2.431, y === 0.113 ? 0.219 : 0.091, 1.334)
      for (let j = -2; j <= 2; j++) {
        const x = j * 0.451
        opening(k, g, x, 0.135, 0.527, 0.387, 0.866, ivory, iron, true)
        opening(k, g, x, 1.294, 0.527, 0.351, 0.782, ivory, glass)
        for (const s of pair) {
          const px = x + s * 0.193
          disc(g, ivory, px, 1.579, 0.712, 0.031, 0.757)
          disc(g, ivory, px, 1.991, 0.712, 0.055, 0.092)
        }
      }
      for (let n = 0; n < 3; n++)
        box(g, '#ebbd90', 0, 0.032 + 0.055 * n, 0.86 - n * 0.147, 1.73, 0.076, 0.298)
      box(g, ivory, 0, 1.335, 0.726, 2.273, 0.036, 0.117)
      for (let j = -8; j <= 8; j++) box(g, ivory, j * 0.138, 1.285, 0.73, 0.025, 0.182, 0.044)
      fanlight(k, g, ivory, 0, 2.307, 0.616, 0.753, 0.393)
      fanlight(k, g, pink, 0, 2.307, 0.622, 0.689, 0.337)
      for (const s of pair)
        petal(k, g, ivory, s * 0.158, 2.427, 0.644, 0.154, 0.071, 0.037).rotation.z = s * 0.234
      disc(g, '#286f69', 0, 2.464, -0.073, 0.705, 0.28)
      disc(g, gold, 0, 2.569, -0.073, 0.749, 0.079)
      k.bulb(g, '#179066', 0, 2.565, -0.073, 0.728, 0.764, 0.728)
      // Losangos assentados sobre a cúpula, em lugar de esferas individuais.
      for (let j = 0; j < 18; j++) {
        for (let row = 0; row < 4; row++) {
          const a = ((j + row * 0.5) * tau) / 18
          const angle = row * 0.272 + 0.15
          const segment = group(g, 0, 2.569, -0.073, 1, a)
          const size = 0.18 * Math.cos(angle)
          const mosaic = box(
            segment,
            [gold, '#1861a4', '#fff184', '#23b361'][(j + row) % 4],
            0,
            Math.sin(angle) * 0.765,
            Math.cos(angle) * 0.728,
            size,
            size,
            0.031,
          )
          mosaic.rotation.set(-angle, 0, Math.PI / 4)
        }
      }
      disc(g, gold, 0, 3.445, -0.073, 0.087, 0.386, 0)
      break
    }
    case 4: {
      box(g, ivory, 0, 0.206, 0, 1.984, 0.414, 1.246)
      for (let j = 0; j < 4; j++) {
        const r = 0.567 - j * 0.045
        disc(g, j % 2 ? ivory : '#193653', 0, 0.534 + 0.481 * j, 0, r, 0.493, 0.932)
        opening(k, g, 0, 0.401 + 0.481 * j, r - 0.005, 0.187, 0.303, j % 2 ? marine : ivory)
      }
      disc(g, marine, 0, 2.284, 0, 0.586, 0.136)
      disc(g, '#ffcb47', 0, 2.57, 0, 0.291, 0.522)
      for (let j = 0; j < 8; j++) {
        const a = (j * tau) / 8
        disc(g, marine, 0.324 * Math.sin(a), 2.577, 0.324 * Math.cos(a), 0.026, 0.524)
      }
      disc(g, marine, 0, 2.969, 0, 0.46, 0.367, 0)
      disc(g, gold, 0, 3.225, 0, 0.032, 0.227)
      break
    }
    case 5: {
      for (const j of [-1, 0, 1]) {
        const trim = [marine, '#ac3020', '#188366'][j + 1]
        const row = hall(j * 0.74, 0.73, 1.907 + j * 0.178, ['#ffcf57', '#e68470', '#7cb4db'][j + 1], trim)
        opening(k, row, 0, 1.05, 0.53, 0.431, 0.588 + j * 0.127, ivory, trim)
        planter(k, row, 0, 0.929, 0.661, 0.553, '#bd295a')
      }
      break
    }
    case 24: {
      for (const s of pair) {
        const x = s * 0.52
        box(g, '#cb6d46', x, 0.576, -0.051, 1.027, 1.151, 1.203)
        arch(x, 1.134, -0.051, 0.51, 0.433, 1.275, iron)
        fanlight(k, g, '#8ab6ab', x, 1.134, 0.593, 0.453, 0.375)
        opening(k, g, x, 0.06, 0.55, 0.844, 1.071, ivory, glass, true)
        box(g, ivory, x, 1.113, 0.584, 1.017, 0.079, 0.199)
      }
      for (const y of [1.541, 2.1]) box(g, '#feaf26', 0.126, y, -0.338, 0.188, 0.198, 0.218)
      line(g, gold, [0.13, 0, -0.338], [0.13, 2.433, -0.338], 0.056)
      line(g, gold, [-0.723, 2.337, -0.338], [1.03, 2.337, -0.338], 0.053)
      line(g, gold, [0.13, 2.44, -0.338], [1.03, 2.337, -0.338], 0.036)
      line(g, timber, [-0.674, 2.34, -0.338], [-0.674, 1.935, -0.338], 0.017)
      box(g, timber, -0.674, 1.834, -0.338, 0.264, 0.23, 0.245)
      break
    }
    case 26: {
      box(g, '#c78659', 0, 0.425, 0, 1.94, 0.852, 1.152)
      box(g, '#f6d093', 0, 0.87, 0, 2.025, 0.106, 1.25)
      for (let j = -3; j <= 3; j++) box(g, '#c98c56', j * 0.287, 1.012, 0.49, 0.197, 0.239, 0.243)
      opening(k, g, 0, 0, 0.578, 0.578, 0.799, ivory, timber, true)
      for (const s of pair) {
        disc(g, '#c4835c', s * 0.897, 0.653, 0.269, 0.327, 1.291)
        disc(g, ivory, s * 0.897, 1.275, 0.269, 0.349, 0.094)
        line(g, iron, [s * 0.621, 0.383, 0.597], [s * 0.741, 0.57, 0.954], 0.109)
      }
      line(g, timber, [-0.47, 0.93, -0.36], [-0.47, 2.079, -0.36], 0.026)
      box(g, fern, -0.165, 1.904, -0.36, 0.598, 0.363, 0.046)
      box(g, gold, -0.165, 1.904, -0.331, 0.202, 0.202, 0.033).rotation.z = 0.785
      break
    }

    // Costa do Sol
    case 7: {
      disc(g, '#eea24b', 0, 0.041, 0, 1.195, 0.079)
      disc(g, ivory, 0, 0.096, 0, 1.053, 0.057)
      for (let j = 0; j < 8; j++) {
        const ray = group(g, 0, 0.13, 0, 1, (j * tau) / 8)
        petal(k, ray, j % 2 ? '#d64c34' : '#22699b', 0, 0, 0.458, 0.138, 0.026, 0.398)
        const umbrella = group(g, 0, 1.405, -0.12, 1, (j * tau) / 8)
        petal(
          k,
          umbrella,
          ['#d83f2b', '#28b372', gold, marine][j % 4],
          0,
          0,
          0.365,
          0.265,
          0.08,
          0.472,
        ).rotation.x = 0.34
      }
      line(g, timber, [0, 0, -0.12], [0, 1.629, -0.12], 0.051)
      disc(g, gold, 0, 0.28, -0.12, 0.217, 0.266)
      for (const s of pair) {
        const side = group(g, s * 0.518, 0, -0.635)
        box(side, s < 0 ? '#ec7658' : '#4baab5', 0, 0.546, 0, 0.725, 1.088, 0.437)
        opening(k, side, 0, 0.168, 0.222, 0.49, 0.807)
        roof(k, side, 0, 1.088, 0, 0.778, 0.55)
      }
      break
    }
    case 8: {
      disc(g, '#ffdc83', 0, 0.12, 0, 1.146, 0.213)
      rock(g, '#d7924c', 0.19, 0.596, -0.436, 0.704, 0.581, 0.552, 1)
      rock(g, '#8bbc44', 0.079, 0.974, -0.496, 0.548, 0.272, 0.418)
      line(g, ivory, [-0.419, 0.143, 0.093], [-0.569, 1.334, 0.093], 0.039)
      disc(g, '#d8442d', -0.569, 1.334, 0.093, 0.675, 0.342, 0.2, 8)
      for (const j of [-1, 1]) {
        const chair = group(g, 0.117 + j * 0.312, 0.252, 0.493, 1, -0.244)
        box(chair, ivory, 0, 0.086, 0.103, 0.412, 0.123, 0.623)
        box(chair, '#2e9dad', 0, 0.148, 0.103, 0.174, 0.026, 0.604)
        box(chair, ivory, 0, 0.263, -0.222, 0.412, 0.507, 0.072).rotation.x = -0.399
      }
      break
    }
    case 10: {
      disc(g, '#c18265', 0, 0.075, 0, 1.141, 0.151)
      disc(g, ivory, 0, 0.159, 0, 1.066, 0.077)
      for (let i = 0; i < 8; i++) {
        const post = group(g, 0, 0, 0, 1, ((i + 0.5) * tau) / 8)
        disc(post, iron, 0, 0.863, 0.76, 0.052, 1.343)
        disc(post, gold, 0, 0.394, 0.76, 0.075, 0.312)
        line(post, iron, [0, 1.022, 0.76], [0, 1.526, 0.437], 0.036)
      }
      disc(g, '#258177', 0, 1.706, 0, 1.104, 0.449, 0.2, 8)
      disc(g, gold, 0, 1.928, 0, 0.349, 0.067)
      disc(g, iron, 0, 2.134, 0, 0.417, 0.395, 0, 8)
      planter(k, g, 0, 0.174, 0.929, 0.811, '#d33547')
      break
    }
    case 11: {
      for (const [x, r, h] of [
        [-0.316, 0.739, 1.693],
        [0.642, 0.258, 0.877],
        [1.031, 0.175, 0.578],
      ]) {
        arch(x, 0.004, 0, r, h, 1.197, ivory)
        arch(x, 0.006, 0.62, r * 0.879, h * 0.937, 0.074, '#28649b')
      }
      for (let j = -2; j <= 2; j++) {
        const x = -0.316 + j * 0.201
        box(g, '#85bfda', x, 0.617, 0.667, 0.063, 1.234, 0.027)
        petal(k, g, ivory, x, 0.868 + 0.154 * Math.cos(j), 0.686, 0.115, 0.169, 0.024)
      }
      box(g, ivory, 0, 0.703, 0.757, 1.89, 0.064, 0.365)
      box(g, '#c98650', 0.738, 0.897, -0.257, 0.192, 1.795, 0.243)
      box(g, glass, 0.738, 1.568, -0.131, 0.121, 0.264, 0.054)
      break
    }
    case 27: {
      const house = hall(0, 2.097, 1.854, ivory, '#563028')
      for (const j of [-2, -1, 0, 1, 2]) {
        const x = j * 0.389
        opening(k, house, x, 1.103, 0.527, 0.28, 0.587, '#995e42', iron)
        if (Math.abs(j) === 2) opening(k, house, x, 0.218, 0.529, 0.369, 0.667, '#995e42', glass)
      }
      box(house, timber, 0, 1.064, 0.637, 2.093, 0.08, 0.284)
      box(house, iron, 0, 1.285, 0.746, 2.055, 0.037, 0.053)
      for (let j = -6; j <= 6; j++) box(house, iron, j * 0.165, 1.174, 0.745, 0.037, 0.207, 0.043)
      break
    }
    case 29: {
      for (let j = 0; j < 3; j++)
        box(g, '#a58b79', 0, 0.072 + 0.147 * j, 0, 1.77 - 0.274 * j, 0.147, 1.28 - 0.188 * j)
      for (const side of pair) planter(k, g, side * 0.845, 0.17, 0.465, 0.521, '#b73440')
      box(g, '#be9d71', 0, 0.928, 0, 0.557, 1.054, 0.546)
      box(g, iron, 0, 0.952, 0.286, 0.33, 0.411, 0.038)
      box(g, ivory, 0, 1.48, 0, 0.695, 0.126, 0.694)
      disc(g, '#2d6b60', 0, 1.89, 0, 0.173, 0.687, 0.81)
      rock(g, iron, 0, 2.346, 0, 0.124, 0.149, 0.121)
      for (const s of pair) line(g, iron, [s * 0.103, 2.153, 0], [s * 0.197, 1.812, 0.147], 0.063)
      break
    }

    // Ilha das Artes
    case 13: {
      box(g, '#4c9ca3', 0, 0.079, 0, 2.074, 0.144, 1.282)
      box(g, gold, 0, 0.587, -0.097, 0.59, 1.142, 0.527)
      for (let j = -2; j <= 2; j++) box(g, '#cc8836', j * 0.109, 0.601, 0.172, 0.018, 0.871, 0.035)
      for (let j = -6; j <= 6; j++) {
        const x = j * 0.184,
          h = 0.932 - x * x * 0.642
        box(g, '#193b56', x, 1.412, 0, 0.194, h, 0.619)
        box(g, '#24516e', x, 1.419, 0.319, 0.031, h, 0.047)
        for (const s of pair)
          box(g, ivory, x, 1.414 + h * 0.5 * s, 0, 0.283, 0.096, 0.719).rotation.z = -s * Math.atan(x * 0.642)
      }
      break
    }
    case 14: {
      box(g, '#197c74', 0, 0.355, 0, 2.177, 0.724, 0.964)
      for (const i of [-1, 0, 1]) {
        const x = i * 0.712,
          h = i ? 0.854 : 1.432
        const dome = k.geometry('greenhouse', () => new T.SphereGeometry(1, 16, 8, 0, tau, 0, Math.PI / 2))
        k.part(g, dome, '#65c6bf', x, 0.695, 0, i ? 0.38 : 0.49, h, 0.487)
        for (let n = 0; n < 8; n++) {
          const a = (n * tau) / 8
          const rib = group(g, x, 0.695, 0, 1, a)
          const w = (i ? 0.394 : 0.504) + (i ? Math.abs(Math.cos(a)) * 0.101 : 0)
          for (let v = 0; v < 4; v++) {
            const u = (v * Math.PI) / 8,
              next = u + Math.PI / 8
            line(
              rib,
              ivory,
              [0, Math.sin(u) * h, Math.cos(u) * w],
              [0, Math.sin(next) * h, Math.cos(next) * w],
              0.013,
            )
          }
        }
        opening(k, g, x, 0.018, 0.478, 0.529, 0.799, ivory, iron)
      }
      for (const s of pair) planter(k, g, s * 0.697, 0, 0.717, 0.652, '#bd305b')
      break
    }
    case 16: {
      disc(g, '#4686ae', 0, 0.648, 0, 1.002, 1.297, 0.389)
      disc(g, glass, 0, 1.507, 0, 0.434, 0.482)
      for (let n = 0; n < 16; n++) {
        const rib = group(g, 0, 0, 0, 1, (n * tau) / 16)
        line(rib, ivory, [0, 0, 1.182], [0, 1.012, 0.632], 0.082)
        line(rib, ivory, [0, 1.012, 0.632], [0, 1.687, 0.491], 0.075)
        line(rib, ivory, [0, 1.687, 0.491], [0, 2.413, 0.777], 0.051)
      }
      box(g, bronze, 0, 2.341, 0, 0.041, 0.938, 0.038)
      box(g, bronze, 0, 2.654, 0, 0.291, 0.048, 0.038)
      break
    }
    case 17: {
      disc(g, lagoon, 0, 0.067, 0, 1.16, 0.138)
      box(g, glass, 0, 0.376, 0, 2.43, 0.156, 0.524)
      for (const s of pair) box(g, ivory, 0, 0.463, 0.23 * s, 2.45, 0.077, 0.052)
      for (const n of [-1, 0, 1]) {
        const x = n * 0.749,
          side = n ? -1 : 1
        const point = (t: number): [number, number, number] => [
          x + 0.418 * t,
          0.18 + (1 - t * t) * 1.161,
          t * 0.532 * side,
        ]
        for (let j = -5; j < 5; j++) {
          const a = point(j / 5)
          line(g, ivory, a, point((j + 1) / 5), 0.046)
          if (j % 2 && Math.abs(j) < 5) line(g, ivory, a, [a[0], 0.474, a[2] * 0.5], 0.011)
        }
      }
      break
    }
    case 30: {
      disc(g, '#a7bc46', 0, 0.067, 0, 1.144, 0.138)
      const trunk = group(g, -0.558, 0.108, -0.333)
      line(trunk, timber, [0, 0, 0], [0.137, 0.967, 0], 0.116)
      for (const s of pair) {
        line(trunk, timber, [0.12, 0.784, 0], [s * 0.341, 1.314, 0], 0.077)
        rock(trunk, '#7a9b34', s * 0.301, 1.419, 0, 0.479, 0.264, 0.416)
        rock(trunk, '#f9ba27', s * 0.202, 1.573, 0, 0.484, 0.196, 0.429)
      }
      for (const s of pair) {
        const bird = group(g, 0.23 + s * 0.351, 0.099, -s * 0.306, s > 0 ? 0.79 : 1)
        for (const foot of pair) line(bird, timber, [0.092 * foot, 0, 0], [0.065 * foot, 0.494, 0], 0.027)
        rock(bird, '#846d54', 0, 0.577, 0, 0.249, 0.263, 0.356)
        line(bird, '#473834', [0, 0.584, 0.178], [0, 1.157, 0.236], 0.067)
        rock(bird, '#a0815e', 0, 1.22, 0.249, 0.104, 0.118, 0.136)
        petal(k, bird, gold, 0, 1.195, 0.389, 0.064, 0.057, 0.169)
      }
      break
    }
    case 32: {
      disc(g, lagoon, 0, 0.101, 0, 1.105, 0.186)
      for (const side of pair) {
        const h = side > 0 ? 1.592 : 1.114
        rock(g, '#bc6746', side * 0.476, h * 0.491, -0.217, 0.62, h * 0.655, 0.639, 1)
        rock(g, '#75b341', side * 0.476, h * 1.027, -0.219, 0.604, 0.246, 0.555)
        rock(g, '#c37a52', side * 0.663, 0.363, 0.434, 0.356, 0.421, 0.394)
      }
      for (let j = -2; j <= 2; j++) {
        box(g, j % 2 ? '#84e9ee' : '#3bb9eb', j * 0.081, 0.779, 0.439, 0.086, 1.175, 0.084).rotation.x =
          -0.322
        rock(g, ivory, j * 0.131, 0.227, 0.708, 0.18, 0.133, 0.185)
      }
      break
    }

    // Vale do Café
    case 19: {
      for (let j = -6; j <= 6; j++) {
        const x = j * 0.176,
          z = Math.sin(2.736 * x) * 0.198
        const panel = group(g, x, 0, z, 1, -Math.atan(0.542 * Math.cos(2.736 * x)))
        box(panel, '#22485a', 0, 1.413, 0, 0.216, 2.821, 0.619)
        for (let n = 0; n < 10; n++) box(panel, ivory, 0, 2.816 - n * 0.223, 0, 0.236, 0.091, 0.766)
      }
      for (let j = -2; j <= 2; j++) {
        const x = j * 0.394
        box(g, ivory, x, 0.348, 0.566, 0.366, 0.684, 0.129)
        box(g, j ? '#327e87' : iron, x, 0.325, 0.639, 0.292, 0.637, 0.054)
      }
      awning(k, g, 0, 0.809, 0.621, 1.185, '#147564')
      break
    }
    case 20: {
      box(g, '#a8b5b3', 0, 0.087, 0, 2.017, 0.163, 1.131)
      for (const s of pair) {
        const tower = group(g, 0.569 * s, 0, -0.617)
        const h = s > 0 ? 1.896 : 2.479
        box(tower, glass, 0, h / 2, 0, 0.523, h, 0.412)
        for (let i = 0; i < 4; i++) box(tower, '#8fc2c7', -0.196 + i * 0.13, h / 2, 0.206, 0.035, h, 0.042)
      }
      const coral = '#d73728'
      box(g, '#435364', 0, 0.962, 0.212, 2.135, 0.655, 0.828)
      for (let i = -5; i <= 5; i++) box(g, '#88c3c5', i * 0.184, 0.937, 0.63, 0.014, 0.545, 0.036)
      for (const s of pair) {
        box(g, coral, 0, 1.391, 0.218 + s * 0.427, 2.362, 0.181, 0.172)
        for (const p of pair) box(g, coral, p * 1.08, 0.682, 0.218 + s * 0.427, 0.193, 1.373, 0.172)
      }
      break
    }
    case 22: {
      for (const floor of [0, 0.678]) {
        for (let j = -2; j <= 2; j++) box(g, ivory, j * 0.549, floor + 0.301, 0, 0.123, 0.602, 0.522)
        for (let j = -1.5; j <= 1.5; j++) {
          for (let v = 0; v < 6; v++) {
            const a = ((v + 0.5) * Math.PI) / 6
            box(
              g,
              ivory,
              j * 0.549 + 0.229 * Math.cos(a),
              floor + 0.393 + 0.229 * Math.sin(a),
              0,
              0.17,
              0.103,
              0.525,
            ).rotation.z = a + Math.PI / 2
          }
        }
        box(g, ivory, 0, 0.638 + floor, 0, 2.345, 0.136, 0.579)
      }
      box(g, gold, -0.225, 1.595, 0, 0.991, 0.428, 0.487)
      for (let j = -2; j <= 2; j++) box(g, glass, -0.225 + j * 0.177, 1.674, 0.246, 0.139, 0.191, 0.036)
      box(g, '#c3422d', -0.225, 1.817, 0, 1.092, 0.069, 0.521)
      break
    }
    case 23: {
      rock(g, '#626957', 0, 0.313, 0, 1.033, 0.626, 0.899, 1)
      rock(g, fern, -0.183, 0.648, 0, 0.782, 0.395, 0.674)
      for (let j = -2; j <= 2; j++) rock(g, '#78b731', j * 0.341, 0.555, 0.456, 0.296, 0.258, 0.287)
      disc(g, '#b38962', 0, 0.994, 0, 0.473, 0.207)
      disc(g, ivory, 0, 1.785, 0, 0.331, 1.472, 0.498)
      for (const s of pair) {
        line(g, ivory, [0, 2.362, 0], [1.102 * s, 2.469, 0], 0.219, 0.427)
        k.bulb(g, ivory, 1.158 * s, 2.466, 0, 0.147, 0.074, 0.069)
        line(g, '#e1d7bf', [s * 0.112, 2.284, 0.135], [s * 0.216, 1.121, 0.239], 0.047)
      }
      k.bulb(g, ivory, 0, 2.724, 0, 0.193, 0.259, 0.189)
      break
    }
    case 33: {
      const building = hall(-0.196, 1.724, 1.875, '#e19d65', '#633528')
      for (let j = -1; j <= 1; j++)
        opening(k, building, 0.478 * j, 1.08, 0.522, 0.384, 0.659, ivory, '#285663')
      awning(k, building, 0, 1.111, 0.602, 1.656, '#0f655b')
      box(g, '#f0bf84', 0.753, 1.221, 0.036, 0.758, 2.442, 0.759)
      for (const h of [1.036, 1.705, 2.461]) box(g, ivory, 0.753, h, 0.036, 0.854, 0.091, 0.853)
      opening(k, g, 0.753, 0, 0.417, 0.442, 0.912, ivory, timber, true)
      clockFace(k, g, 0.753, 2.085, 0.455, 0.313)
      k.bulb(g, iron, 0.753, 2.498, 0.031, 0.418, 0.41, 0.419)
      disc(g, gold, 0.753, 2.975, 0.031, 0.083, 0.264, 0)
      break
    }
    case 35: {
      box(g, '#bc6743', 0, 0.666, 0, 2.126, 1.334, 0.938)
      arch(0.187, 1.319, 0, 0.844, 0.648, 1.082, iron)
      fanlight(k, g, '#81b2b5', 0.187, 1.322, 0.549, 0.761, 0.579)
      for (let j = -2; j <= 2; j++) {
        const x = 0.194 + 0.298 * j
        opening(k, g, x, 0.07, 0.471, 0.279, 1.134, ivory, glass, true)
        box(g, iron, x, 1.474, 0.572, 0.042, 0.726 - Math.abs(j) * 0.179, 0.073)
      }
      box(g, '#f9cd89', -0.821, 1.332, 0, 0.574, 2.662, 0.641)
      for (const y of [1.005, 1.843, 2.627]) box(g, ivory, -0.821, y, 0, 0.649, 0.087, 0.767)
      opening(k, g, -0.821, 1.12, 0.321, 0.289, 0.581)
      clockFace(k, g, -0.821, 2.236, 0.38, 0.243)
      disc(g, iron, -0.821, 2.979, 0, 0.498, 0.649, 0, 4).rotation.y = Math.PI / 4
      box(g, iron, 0.188, 1.086, 0.717, 1.68, 0.057, 0.461).rotation.x = 0.141
      break
    }
    default:
      throw new Error('Imóvel sem fachada ' + tile)
  }
}
