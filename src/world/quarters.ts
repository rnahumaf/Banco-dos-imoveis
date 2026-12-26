import { regionOf } from '../../shared/game'
import { group, pos, type Kit, type Parent } from './model'
import { worldScale, islands } from './layout'
import { addresses, along, links, nodes, type Lots } from './streets'
import { awning, glass, gold, ivory, opening, petal, planter, quarters, roof, timber } from './architecture'
import type { Breeze } from './wind'

// A partida tem um pavilhão de turismo com mapa do arquipélago, distinto da banca do mercado.
export function pavilion(k: Kit, parent: Parent) {
  const g = group(parent, 0, 0.122)
  for (const s of [-1, 1]) {
    k.box(g, '#177567', 0.897 * s, 0.961, 0, 0.116, 1.932, 0.167)
    k.box(g, ivory, 0.897 * s, 0.149, 0, 0.204, 0.306, 0.22)
  }
  k.box(g, timber, 0, 1.086, 0, 1.821, 1.251, 0.154)
  k.box(g, ivory, 0, 1.086, 0.085, 1.758, 1.156, 0.067)
  k.box(g, '#47bfcb', 0, 1.093, 0.123, 1.636, 1.051, 0.034)
  for (let i = 0; i < 4; i++) {
    const x = i < 2 ? -0.417 : 0.414,
      y = 1.097 + (i === 1 || i === 2 ? 0.241 : -0.241)
    k.rock(g, i % 2 ? '#8cbe4a' : '#297d51', x, y, 0.148, 0.368, 0.215, 0.036)
    k.disc(g, gold, x, y, 0.195, 0.066, 0.021).rotation.x = Math.PI / 2
  }
  roof(k, g, 0, 1.904, 0, 2.27, 1.214, '#12756a')
  planter(k, g, 0.726, 0.003, 0.593, 0.711, '#ea5245')
  k.box(g, timber, -0.276, 0.504, 0.426, 1.129, 0.974, 0.511)
  k.box(g, '#e9a45a', -0.276, 1.006, 0.411, 1.204, 0.088, 0.638)
  for (const s of [-1, 1])
    k.box(g, ivory, -0.275 + 0.132 * s, 1.092, 0.491, 0.283, 0.035, 0.246).rotation.z = s * 0.222
}

function shop(k: Kit, root: Parent, area: number, variant: number, frontage: boolean) {
  const { walls, roof: clay, trim, flower } = quarters[area]
  const wall = walls[variant % 3]
  const { box } = k
  const h = 2.751 + 0.389 * (variant % 4)
  // As dimensões de planta já incluem a sacada, a marquise e a soleira.
  box(root, '#cc9a67', 0, -0.629, -0.01, 1.475, 1.237, 1.127)
  box(root, ivory, 0, -0.034, 0.025, 1.496, 0.134, 1.221)
  box(root, wall, 0, h / 2, -0.067, 1.367, h, 0.751)
  box(root, ivory, 0, 0.191, -0.067, 1.381, 0.321, 0.785)
  box(root, ivory, 0, h - 0.092, -0.067, 1.403, 0.136, 0.806)
  if (area === 2) {
    box(root, clay, 0, h + 0.069, -0.064, 1.493, 0.184, 0.917)
    box(root, ivory, -0.142, h + 0.209, -0.127, 0.718, 0.194, 0.488)
  } else roof(k, root, 0, h, -0.061, 1.461, 0.894, clay)

  // Molduras voltadas para as ruas transversais.
  for (const side of [-1, 1]) {
    const facade = group(root, side * 0.684, 0, -0.072, 1, (side * Math.PI) / 2)
    box(facade, ivory, 0, 1.431, 0.006, 0.41, 1.323, 0.014)
    box(facade, trim, 0, 1.44, 0.017, 0.337, 1.128, 0.019)
    box(facade, ivory, 0, 1.44, 0.034, 0.02, 1.122, 0.017)
    box(facade, ivory, 0, 0.78, 0.04, 0.46, 0.088, 0.076)
  }

  if (area === 2 || area === 3) {
    // As lojas modernistas têm brises. No vale, o caixilho escuro separa vitrine e marquise.
    box(root, trim, 0, 1.03, 0.322, 1.222, 1.989, 0.043)
    for (let j = -2; j <= 2; j++) {
      const x = j * 0.236
      box(root, j ? '#487f8d' : glass, x, 1.036, 0.357, 0.218, 1.77, 0.045)
      if (j) {
        box(root, '#adcebe', x, 1.492, 0.384, 0.199, 0.776, 0.018)
        box(root, j % 2 ? ivory : flower, x, 0.683, 0.394, 0.173, 0.431 + (j % 2) * 0.124, 0.037)
      } else box(root, gold, 0.067, 0.991, 0.407, 0.035, 0.279, 0.049)
    }
    box(root, ivory, 0, 2.049, 0.385, 1.278, 0.132, 0.264)
    if (area === 2) {
      box(root, glass, 0, 2.113 + (h - 2.332) * 0.5, 0.316, 1.228, h - 2.338, 0.044)
      for (let j = -4; j <= 4; j++)
        box(root, ivory, j * 0.142, 2.113 + (h - 2.292) * 0.5, 0.362, 0.046, h - 2.305, 0.103).rotation.y =
          0.39
    } else {
      for (const j of [-1, 0, 1]) opening(k, root, j * 0.41, 2.164, 0.311, 0.282, h - 2.48, ivory, trim)
      awning(k, root, 0, 1.985, 0.339, 1.222, trim)
    }
  } else {
    opening(k, root, 0, 0.035, 0.315, 0.36, 1.841, ivory, trim, true)
    for (const s of [-1, 1]) {
      const x = s * 0.441
      opening(k, root, x, 0.579, 0.314, 0.347, 1.24, ivory, trim)
      if (area === 1) {
        for (const v of [-1, 1]) box(root, trim, x + 0.177 * v, 1.022, 0.388, 0.044, 0.882, 0.064)
      }
      if (s > 0 || frontage) planter(k, root, x, 0.469, 0.421, 0.377, flower)
    }
    if (h > 3.18) {
      box(root, ivory, 0, 2.072, 0.327, 1.399, 0.091, 0.134)
      for (const j of [-1, 0, 1]) opening(k, root, j * 0.415, 2.211, 0.314, 0.279, h - 2.489, ivory, trim)
      if (area === 0) {
        box(root, trim, 0, 2.535, 0.438, 1.239, 0.064, 0.043)
        for (let j = -5; j <= 5; j++) box(root, trim, j * 0.119, 2.308, 0.438, 0.019, 0.441, 0.021)
      }
    }
    if (variant % 2 || frontage) awning(k, root, 0, 2.001, 0.323, 0.854, variant % 3 ? trim : flower, 5)
  }
}

export function neighborhood(k: Kit, root: Parent, lots: Lots, wind: Breeze) {
  // Uma segunda fileira fecha os quarteirões junto à orla.
  for (const [i, site] of addresses.entries()) {
    for (const offset of [0, -0.57, 0.57, -1.11, 1.11]) {
      for (const radius of [8.65, 10.75, 7.42]) {
        const face = site.yaw + offset
        const p = along(nodes[i], face + Math.PI, radius)
        const width = radius > 8 ? 2.13 : 1.59
        if (!lots.free(p, width)) continue
        lots.mark(p, width, 'casario')
        const street = group(root, p.x, p.y - 0.083, p.z, 1, face)
        street.scale.set(width, 1.04, width)
        shop(k, street, regionOf(i), i + Math.round((offset + 1.2) * 2), false)
        break
      }
    }
  }
  for (const [i, road] of links.entries()) {
    if (road.bridge) continue
    const area = regionOf(road.i),
      { trim, flower } = quarters[area]
    for (const side of [-1, 1]) {
      const yaw = road.heading - (side * Math.PI) / 2
      for (const frac of [0.5, 0.04, 0.96]) {
        for (const width of [2.12, 1.64]) {
          const p = road.point(road.length * frac, side * (2.4 + width))
          if (!lots.free(p, width)) continue
          lots.mark(p, width, 'sobrado')
          const street = group(root, p.x, p.y - 0.074, p.z, 1, yaw)
          street.scale.set(width, 0.92, width)
          shop(k, street, area, i * 3 + side + 1 + Math.floor(frac * 5), true)
          break
        }
      }
    }
    const middle = road.length / 2
    const posts = [-1, 1].map((side) => road.point(middle, side * 2.46))
    if ((i % 2 === 0 || road.i % 3 !== 1) && posts.every((p) => lots.free(p, 0.153))) {
      const p = road.point(middle)
      const span = group(root, p.x, p.y, p.z, 1, road.heading)
      for (const [j, site] of posts.entries()) {
        lots.mark(site, 0.153, 'poste')
        k.disc(span, trim, j ? 2.46 : -2.46, 2.074, 0, 0.052, 4.176)
        k.rock(span, gold, j ? 2.46 : -2.46, 4.192, 0, 0.103)
      }
      const h = (x: number) => 3.405 + x * x * 0.111
      for (let j = -6; j <= 6; j++) {
        const x = j * 0.378
        k.line(span, timber, [x - 0.189, h(x - 0.189), 0], [x + 0.189, h(x + 0.189), 0], 0.013)
        wind.flag(span, [flower, gold, ivory, trim][(j + 6 + i) % 4], x, h(x), 0)
      }
    }
    // Bancos, lampiões e vasos têm seu próprio lote fora da faixa de circulação.
    for (const side of [-1, 1]) {
      const point = road.point(middle + 0.679, side * 2.732)
      if (!lots.free(point, 0.497)) continue
      lots.mark(point, 0.497, 'calçada')
      const base = group(root, point.x, point.y, point.z, 1, road.heading - (side * Math.PI) / 2)
      k.disc(base, ivory, 0, -0.703, 0, 0.493, 1.439)
      if (i % 3 === 0 && side === 1) {
        k.disc(base, trim, 0, 1.28, 0, 0.049, 2.6)
        k.disc(base, trim, 0, 0.237, 0, 0.097, 0.478)
        k.disc(base, '#ffd477', 0, 2.684, 0, 0.158, 0.394)
        k.disc(base, trim, 0, 2.963, 0, 0.261, 0.21, 0, 8)
      } else if ((i + side) % 3 === 0) {
        for (const j of [-1, 1]) k.box(base, trim, j * 0.31, 0.171, 0, 0.088, 0.339, 0.283)
        k.box(base, timber, 0, 0.356, 0, 0.843, 0.09, 0.356)
        k.box(base, timber, 0, 0.61, -0.17, 0.843, 0.243, 0.064)
      } else planter(k, base, 0, 0.026, 0, 0.899, flower)
    }
  }

  for (const [x, area, z, yaw] of [
    [-2.96, 0, 10.27, 0.1],
    [-8.87, 0, 6.39, -0.21],
    [-11.4, 1, -4.55, 0.6],
    [-6.15, 1, -4.11, -0.55],
    [2.37, 2, -7.8, 0.03],
    [9.66, 2, -6.97, 1.8],
    [11.65, 3, 3.19, 0.4],
    [5.25, 3, 6.04, -0.45],
  ]) {
    const near = lots.nearest(
      pos(x * worldScale, islands[area].y, z * worldScale),
      1.245,
      area,
      5.65,
      'feira',
    )
    if (!near) continue
    const g = group(root, near.x, near.y, near.z, 1.22, yaw)
    k.box(g, '#b9592e', 0, 0.314, 0, 1.34, 0.58, 0.657)
    k.box(g, '#ffe697', 0, 0.64, 0, 1.422, 0.077, 0.693)
    for (const side of [-1, 1]) k.disc(g, timber, side * 0.57, 0.98, 0, 0.04, 1.14)
    awning(k, g, 0, 1.611, -0.122, 1.634, quarters[area].trim)
    for (let j = 0; j < 7; j++)
      for (let n = 0; n < 2; n++) {
        k.rock(
          g,
          [gold, '#9aca3a', '#d8442d'][Math.floor((j * 3) / 7)],
          (j - 3) * 0.165,
          0.75 + n * 0.09,
          0.154 - n * 0.183,
          0.102,
        )
      }
  }
  for (const road of links) {
    if (road.bridge) continue
    for (const side of [-1, 1])
      for (let d = 2.66; d < road.length - 2.42; d += 0.812) {
        const p = road.point(d, side * 2.552, -0.139)
        if (!lots.free(p, 0.253)) continue
        lots.mark(p, 0.253, 'flores')
        const g = group(root, p.x, p.y, p.z, 1, road.heading + Math.PI / 2)
        for (let n = -1; n <= 1; n++) {
          petal(k, g, n ? '#569631' : '#247844', n * 0.101, 0.129, 0, 0.069, 0.184, 0.081).rotation.z =
            -n * 0.586
          petal(
            k,
            g,
            n ? quarters[regionOf(road.i)].flower : gold,
            n * 0.148,
            0.264 - 0.042 * Math.abs(n),
            0,
            0.092,
          )
        }
      }
  }
}
