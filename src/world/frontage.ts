import * as T from 'three'
import { group, type Kit, type Parent } from './model'
import { links, addresses, doorsteps, nodes, along, type Lots } from './streets'
import { residents } from '../../shared/neighborhood'
const color = ['#df634b', '#43aba1', '#ffbc42', '#6987c9', '#fff0bb', '#2c9473']
const cream = '#fff0ce',
  teal = '#10515a',
  wood = '#743323',
  ochre = '#ffb82a'

// As fachadas ocupam lotes fixos. Cada fileira acompanha a orientação da rua.
export function neighborhood(k: Kit, parent: Parent, lots: Lots) {
  const { box: b, bulb: o, disc: d, line: l } = k
  let street: T.Group
  function pot(x: number, z: number, s: number) {
    const g = group(street, x, 0.12, z, s)
    d(g, '#b75236', 0, 0.27, 0, 0.31, 0.47, 1.18, 10)
    d(g, '#f28548', 0, 0.49, 0, 0.39, 0.14)
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4,
        x = 0.32 * Math.sin(a),
        z = 0.32 * Math.cos(a)
      l(g, i % 2 ? '#57991d' : '#247335', [0, 0.5, 0], [x, 0.76 + 0.1 * (i % 3), z], 0.11, 0.35)
      o(g, i % 3 ? '#ff6c5b' : '#ffb82a', x, 0.86 + 0.11 * (i % 3), z, 0.087)
    }
  }
  function lamp(x: number, z: number) {
    const a = group(street, x, 0.12, z)
    d(a, teal, 0, 1.32, 0, 0.044, 2.6, 0.78)
    d(a, teal, 0, 0.28, 0, 0.11, 0.54, 0.63)
    d(a, '#ffd979', 0, 2.7, 0, 0.158, 0.43, 1.4, 6)
    d(a, teal, 0, 2.97, 0, 0.28, 0.22, 0.11, 6)
    o(a, ochre, 0, 3.1, 0, 0.05)
    for (let j = 0; j < 4; j++)
      l(
        a,
        teal,
        [Math.sin(j * 1.57) * 0.17, 2.49, Math.cos(j * 1.57) * 0.17],
        [Math.sin(j * 1.57) * 0.22, 2.91, Math.cos(j * 1.57) * 0.22],
        0.016,
      )
  }
  function house(i: number) {
    const a = group(street, 0, 0, 1.64),
      wall = color[i % 6],
      h = 3 + (i % 3) * 0.68
    b(a, wood, 0, -0.96, -1.88, 5.3, 1.92, 3.76)
    b(a, wall, 0, h / 2, -1.88, 5.3, h, 3.76)
    b(a, cream, 0, 0.18, 0, 5.32, 0.34, 0.16)
    b(a, cream, 0, h - 0.34, 0, 5.42, 0.21, 0.2)
    b(a, wood, 0, h + 0.06, -1.62, 5.7, 0.22, 4.2).rotation.x = 0.19
    for (let j = -12; j <= 12; j++)
      l(
        a,
        ['#b63924', '#c4532d', '#cf5225'][Math.abs(j) % 3],
        [j * 0.23, h - 0.23, 0.48],
        [j * 0.23, h + 0.55, -3.61],
        0.13,
      )
    for (const y of h < 4 ? [0.98] : [0.98, 2.76])
      for (let j = -1; j <= 1; j++) {
        const wx = j * 1.57,
          door = y < 2 && !j
        b(a, cream, wx, y, 0.09, 1.14, door ? 2.06 : 1.38, 0.186)
        b(a, door ? wood : teal, wx, y, 0.22, 0.93, door ? 1.88 : 1.16, 0.1)
        if (door) {
          o(a, ochre, 0.23, 1, 0.31, 0.05)
          continue
        }
        for (let j = -2; j <= 2; j++) b(a, '#246c7a', wx, y + 0.18 * j, 0.32, 0.83, 0.062, 0.085)
        b(a, cream, wx, y - 0.66, 0.27, 1.34, 0.12, 0.33)
        b(a, cream, wx, y + 0.69, 0.25, 1.32, 0.12, 0.32)
      }
  }

  // Uma segunda fileira de sobrados fecha os quarteirões junto à orla.
  for (const [i, site] of addresses.entries()) {
    const yaw = site.yaw
    for (const offset of [0, -0.57, 0.57, -1.11, 1.11]) {
      for (const radius of [8.65, 10.75, 7.42]) {
        const face = yaw + offset
        const p = along(nodes[i], face + Math.PI, radius)
        const width = radius > 8 ? 2.13 : 1.59
        if (!lots.free(p, width)) continue
        lots.mark(p, width, 'casario')
        street = group(parent, p.x, p.y - 0.05, p.z, 1, face)
        street.scale.set(0.257 * width, 1.04, 0.198 * width)
        b(street, cream, 0, -1.04, 0, 5.95, 2.15, 4.7)
        house((i + Math.round((offset + 1.2) * 2)) % 6)
        break
      }
    }
  }
  for (const [i, road] of links.entries()) {
    if (road.bridge) continue
    for (const side of [-1, 1]) {
      const yaw = road.heading - (side * Math.PI) / 2
      for (const frac of [0.5, 0.04, 0.96]) {
        for (const width of [2.12, 1.64]) {
          const point = road.point(road.length * frac, side * (2.4 + width))
          if (!lots.free(point, width)) continue
          lots.mark(point, width, 'sobrado')
          street = group(parent, point.x, point.y - 0.09, point.z, 1, yaw)
          street.scale.set(0.265 * width, 0.92, 0.215 * width)
          house((i * 3 + side + 1 + Math.floor(frac * 5)) % 6)
          break
        }
      }
    }
    const middle = road.length / 2
    const posts = [-1, 1].map((side) => road.point(middle, side * 2.43))
    if (i % 2 === 0 && posts.every((p) => lots.free(p, 0.14))) {
      for (const p of posts) lots.mark(p, 0.14, 'poste')
      street = group(parent, 0, 0, 0, 1, road.heading)
      street.position.copy(road.point(middle))
      for (const side of [-1, 1]) d(street, teal, 2.43 * side, 2.17, 0, 0.057, 4.53)
      const h = (x: number) => 3.58 + x * x * 0.125
      for (let j = 0; j < 10; j++) {
        const x = -2.43 + j * 0.486
        l(street, wood, [x, h(x), 0], [x + 0.486, h(x + 0.486), 0], 0.016)
        const flag = group(street, x + 0.243, h(x + 0.243) - 0.16, 0, 1)
        flag.rotation.z = 0.22 * (x + 0.243)
        const shade = color[(i + j) % 6]
        b(flag, shade, 0, 0, 0, 0.35, 0.36, 0.027)
        for (const s of [-1, 1])
          b(flag, shade, s * 0.098, -0.165, 0, 0.127, 0.136, 0.027).rotation.z = s * 0.785
      }
    }
    for (const side of [-1, 1]) {
      const point = road.point(middle + 0.66, side * 2.63)
      if (!lots.free(point, 0.49)) continue
      lots.mark(point, 0.49, 'calçada')
      street = group(parent, point.x, point.y, point.z)
      d(street, cream, 0, -0.67, 0, 0.49, 1.54)
      if (i % 3 === 0 && side === 1) lamp(0, 0)
      else pot(0, 0, 0.74)
    }
  }
}

export function localFacade(k: Kit, street: T.Group, tile: number) {
  const { box: b, bulb: o, disc: d, rock: r } = k
  function theatre() {
    const a = group(street, 0, 0.12, 0.55)
    a.scale.set(0.38, 0.73, 0.43)
    const pink = '#e98472',
      blue = '#086976'
    b(a, pink, 0, 1.94, -1.85, 7.5, 3.85, 3.7)
    for (const [y, w] of [
      [0.22, 0.42],
      [1.94, 0.12],
      [2.15, 0.13],
      [3.66, 0.2],
      [3.86, 0.21],
    ])
      b(a, cream, 0, y, 0, 7.72, w, 0.59)
    for (let j = -3; j <= 3; j++) {
      const x = j * 1.04
      for (const row of [0, 1]) {
        const y = row === 0 ? 1 : 2.82
        b(a, cream, x, y, 0.145, 0.87, 1.15, 0.24)
        d(a, cream, x, y + 0.56, 0.145, 0.435, 0.24).rotation.x = 1.57
        b(a, blue, x, y, 0.275, 0.695, 1.08, 0.08)
        d(a, blue, x, y + 0.51, 0.275, 0.349, 0.08).rotation.x = 1.57
        b(a, '#144049', x, y, 0.325, 0.038, 1.04, 0.04)
        if (row === 1) b(a, cream, x, y - 0.52, 0.31, 0.91, 0.095, 0.24)
      }
      for (let j = 0; j < 4; j++) b(a, '#fff8df', x - 0.425 + j * 0.26, 2.46, 0.5, 0.066, 0.53, 0.078)
      d(a, cream, x - 0.515, 1.18, 0.42, 0.085, 1.6, 0.76)
      for (const y of [0.52, 1.84]) d(a, cream, x - 0.515, y, 0.42, 0.135, 0.14)
    }
    b(a, cream, 0, 2.65, 0.5, 7.5, 0.07, 0.12)
    for (let j = 0; j < 3; j++) b(a, '#e7be92', 0, 0.08 + j * 0.12, 0.6 - j * 0.16, 6, 0.14, 0.84)
    d(a, blue, 0, 4, -0.4, 1.44, 0.6)
    o(a, blue, 0, 4.3, -0.4, 1.39, 1.3, 1.39)
    for (let v = 0; v < 5; v++)
      for (let j = 0; j < 18; j++) {
        const q = (j + v * 0.5) * 0.349,
          s = Math.cos(0.237 * v) * 1.408
        o(
          a,
          ['#e5ab29', '#159963', '#3266b8'][j % 3],
          Math.sin(q) * s,
          4.36 + Math.sin(0.237 * v) * 1.26,
          Math.cos(q) * s - 0.4,
          0.159,
          0.164,
          0.154,
        )
      }
    d(a, ochre, 0, 5.6, -0.4, 0.12, 0.64, 0.55)
  }
  function shop() {
    const a = group(street, 0, 0.12, 0)
    a.scale.set(0.55, 1, 0.93)
    b(a, '#ab5834', 0, 0.45, 0, 3.85, 0.82, 0.86)
    b(a, '#642e26', 0, 0.89, 0, 4, 0.13, 1.26)
    for (let j = -1; j <= 1; j += 2) d(a, wood, j * 1.82, 1.4, 0, 0.061, 2.8)
    for (let j = -5; j <= 5; j++) {
      const c = j % 2 ? cream : '#e94325'
      b(a, c, j * 0.4, 2.64, 0.08, 0.41, 0.11, 2.25).rotation.x = 0.23
      o(a, c, j * 0.4, 2.36, 1.132, 0.215, 0.22, 0.075)
      for (let k = 0; k < 3; k++)
        r(a, color[Math.floor((j + 5) / 3)], j * 0.375, 1.08, 0.41 - 0.32 * k, 0.194, 0.162, 0.172)
    }
  }

  if (tile === 2) theatre()
  else shop()
}

export function neighbors(k: Kit, scene: Parent) {
  const { box: b, bulb: o, disc: d, rock: r, line: l } = k
  const all = group(scene)
  for (const [tile, site] of doorsteps.entries()) {
    const kind = residents[tile][2],
      merchant = kind === 'market' || kind === 'square'
    const person = group(all, site.x, site.y, site.z, 1, addresses[tile].yaw)
    person.userData.tile = tile
    d(person, '#ba8760', 0, -0.66, 0, 0.538, 1.345, 1, 18)
    d(person, cream, 0, 0.014, 0, 0.535, 0.031, 1, 18)
    d(person, '#b39670', 0, 0.032, 0, 0.31, 0.012, 1, 18)
    const short = [1, 3, 5, 9, 11, 13, 15, 17, 18, 20, 22, 24, 26, 27, 29, 32, 34].includes(tile)
    const curls = [2, 5, 6, 7, 16, 18, 22, 27, 30, 35].includes(tile)
    const f = group(person, 0, 0.042, 0, 0.95 + (tile % 3) * 0.025)
    const skin = ['#b16b40', '#ce8355', '#9e5330', '#985034'][tile % 4],
      hair = [11, 22, 26, 33, 34].includes(tile)
        ? '#716767'
        : ['#281d22', '#41222b', '#301e26', '#402b20'][tile % 4],
      cloth = tile === 2 ? '#b02c52' : tile === 1 ? teal : color[(tile + 1) % 6]
    for (const side of [-1, 1]) {
      b(f, '#263748', 0.125 * side, 0.31, 0, 0.19, 0.58, 0.22)
      o(f, wood, 0.145 * side, 0.092, 0.052, 0.135, 0.092, 0.202)
    }
    d(f, cloth, 0, 0.72, 0, 0.321, 0.6, 0.8, 12)
    if (!short && !merchant) d(f, '#842748', 0, 0.49, 0, 0.399, 0.34, 0.78)
    else {
      d(f, wood, 0, 0.48, 0, 0.325, 0.068)
      b(f, ochre, 0, 0.48, 0.328, 0.09, 0.061, 0.015)
      for (let j = 0; j < 3; j++) o(f, teal, 0, 0.9 - j * 0.12, 0.301, 0.018)
    }
    d(f, cream, 0, 0.98, 0, 0.26, 0.052)
    d(f, skin, 0, 1.015, 0, 0.122, 0.22)
    o(f, skin, 0, 1.32, 0.011, 0.339, 0.352, 0.335)
    o(f, hair, 0, 1.45, -0.07, 0.387, 0.39, 0.37)
    if (!merchant && curls) {
      for (let j = 0; j < 10; j++)
        r(
          f,
          hair,
          0.315 * Math.sin(j * 0.67),
          1.57 + 0.055 * Math.cos(j * 2),
          0.335 * Math.cos(j * 0.67),
          0.18,
          0.174,
          0.172,
          1,
        )
      if (!short) {
        o(f, hair, 0.08, 1.856, -0.091, 0.217)
        d(f, ochre, 0.08, 1.718, -0.091, 0.181, 0.09)
      }
    } else if (!merchant) {
      o(f, hair, 0.077, 1.613, 0.151, 0.304, 0.144, 0.173).rotation.z = -0.26
      if (!short) {
        o(f, hair, -0.217, 1.273, -0.185, 0.182, 0.384, 0.227)
        o(f, hair, 0.217, 1.273, -0.185, 0.182, 0.384, 0.227)
      }
    } else {
      const brim = tile % 3 === 0 ? ochre : color[tile % 6]
      d(f, brim, 0, 1.61, 0, 0.508, 0.07)
      d(f, brim, 0, 1.7, 0, 0.345, 0.19, 0.84)
      d(f, tile % 2 ? cream : '#d84924', 0, 1.66, 0, 0.351, 0.058)
    }
    if (tile % 3 === 1) {
      for (const s of [-1, 1]) {
        for (let j = 0; j < 10; j++) {
          const at = (q: number): [number, number, number] => [
            0.125 * s + 0.103 * Math.sin((q * Math.PI) / 5),
            1.335 + 0.083 * Math.cos((q * Math.PI) / 5),
            0.35,
          ]
          l(f, teal, at(j), at(j + 1), 0.012)
        }
      }
      b(f, teal, 0, 1.34, 0.35, 0.049, 0.018, 0.012)
    }
    for (const s of [-1, 1]) {
      o(f, skin, 0.32 * s, 1.322, 0, 0.082, 0.1, 0.07)
      if (!short) o(f, ochre, 0.34 * s, 1.225, 0.06, 0.04, 0.058, 0.041)
      if (short && tile % 2 === 0)
        o(f, hair, 0.07 * s, 1.256, 0.341, 0.091, 0.032, 0.025).rotation.z = -0.21 * s
      o(f, hair, 0.121 * s, 1.333, 0.316, 0.031, 0.048, 0.029)
      o(f, cream, 0.12 * s - 0.007, 1.349, 0.338, 0.012)
      l(f, cloth, [s * 0.194, 0.917, 0], [s * 0.352, 0.752, 0.09], 0.121, 0.84)
      l(f, skin, [s * 0.35, 0.75, 0.09], [s * 0.167, 0.718 + 0.12 * s, 0.362], 0.074)
      o(f, skin, s * 0.176, 0.726 + 0.12 * s, 0.35, 0.092)
    }
    o(f, hair, 0, 1.225, 0.323, 0.076, 0.037, 0.024)
    o(f, skin, 0, 1.247, 0.333, 0.092, 0.042, 0.026)
    if (kind === 'sums') {
      const book = group(f, 0, 0.73, 0.36)
      book.rotation.z = 0.37
      b(book, teal, 0, 0, 0, 0.316, 0.398, 0.071)
      b(book, cream, 0, 0, 0.033, 0.275, 0.348, 0.014)
      for (let j = 0; j < 3; j++)
        b(book, color[(tile + j) % 6], 0, 0.091 - j * 0.09, 0.042, 0.191, 0.034, 0.01)
    }
    if (kind === 'notes') {
      const a = group(f, 0.011, 0.716, 0.35)
      a.rotation.z = -0.65
      o(a, '#8d3621', 0, 0, 0, 0.178, 0.197, 0.069)
      o(a, '#dd7120', 0, 0, 0.036, 0.152, 0.183, 0.059)
      o(a, '#ce6a1d', 0, 0.19, 0.003, 0.137, 0.129, 0.071)
      o(a, hair, 0, 0.109, 0.088, 0.064, 0.06, 0.011)
      b(a, hair, 0, 0.414, 0.041, 0.073, 0.5, 0.062)
      b(a, ochre, 0, 0.676, 0.041, 0.111, 0.111, 0.072)
    }
  }
  k.batch(all, true, false, 21)
}
