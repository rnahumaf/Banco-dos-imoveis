import { awning, clockFace, glass, gold, ivory, opening, petal, planter, timber } from '../../world/architecture'
import { group, type Kit, type Parent } from '../../world/model'
import type { Sector } from '../../../shared/manaus/model'

export type Venue = Sector | 'teatro' | 'feira' | 'arena' | 'pesquisa'
const red = '#b51f39', brass = '#e69b3d', blue = '#0c6a74', ink = '#19344a'

function theater(k: Kit, g: Parent) {
  const { box, disc, rock } = k
  box(g, '#4c2330', 0, 1.49, -2.66, 7.92, 3, 0.17)
  box(g, timber, 0, 0.14, -1.59, 7.75, 0.32, 2.25)
  for (let i = -8; i <= 8; i++) {
    const x = i * 0.45
    box(g, i % 2 ? '#bd7443' : '#b66d40', x, 0.323, -1.58, 0.441, 0.068, 2.18)
    box(g, brass, x, 0.28, -0.423, 0.45, 0.047, 0.068)
    if (i % 2) rock(g, '#ffec99', x, 0.355, -0.47, 0.072)
  }
  for (const side of [-1, 1]) {
    const x = side * 3.16
    opening(k, g, x, 0.54, -2.58, 1.14, 1.91, brass, '#5e2c42')
    for (const dx of [-0.42, 0.42]) {
      disc(g, ivory, x + dx, 1.58, -1.19, 0.119, 2.51, 0.82, 10)
      for (const y of [0.52, 2.61]) disc(g, gold, x + dx, y, -1.19, 0.149, 0.23, 1, 10)
    }
    // Camarotes e fileiras de poltronas deixam o corredor central livre.
    for (const y of [0.78, 1.69]) {
      box(g, red, x, y, -1.65, 1.19, 0.34, 0.94)
      box(g, brass, x, y + 0.16, -1.65, 1.26, 0.076, 1.02)
    }
    for (let j = 0; j < 2; j++) {
      for (let i = 0; i < 3; i++) {
        const seat = group(g, side * (1.32 + 0.798 * i), 0, 0.012 + j * 2.06)
        box(seat, '#641f32', 0, 0.138, 0, 0.48, 0.274, 0.412)
        box(seat, red, 0, 0.3, 0, 0.63, 0.15, 0.57)
        box(seat, '#8a223c', 0, 0.49, 0.223, 0.636, 0.54, 0.148)
        box(seat, brass, 0, 0.76, 0.223, 0.649, 0.038, 0.161)
      }
    }
  }
  // Um piano de cauda no centro do palco.
  const piano = group(g, 0.12, 0.342, -1.66, 1, -0.34)
  for (const x of [-0.56, 0.56]) box(piano, ink, x, 0.35, 0.35, 0.096, 0.72, 0.096)
  box(piano, ink, 0, 0.35, -0.39, 0.103, 0.72, 0.103)
  box(piano, ink, 0, 0.733, 0.17, 1.38, 0.416, 0.718)
  disc(piano, ink, 0, 0.737, -0.156, 0.693, 0.411, 1, 16)
  box(piano, gold, 0, 0.946, 0.169, 1.394, 0.024, 0.737)
  box(piano, '#26314a', 0, 1.14, 0, 1.43, 0.072, 1.32).rotation.z = -0.245
  box(piano, ivory, 0, 0.687, 0.624, 1.29, 0.087, 0.212)
  for (let i = -8; i <= 8; i++) {
    if (i % 4) box(piano, ink, i * 0.073, 0.747, 0.593, 0.031, 0.038, 0.13)
  }
  box(g, brass, 0, 2.88, -1.11, 7.75, 0.126, 0.36)
  for (let i = -7; i <= 7; i++)
    rock(g, i % 2 ? red : '#d1363b', i * 0.49, 2.694, -1.094, 0.41, 0.286, 0.138)
}

function stadium(k: Kit, g: Parent) {
  const { box } = k
  box(g, '#245555', 0, 1.52, -2.622, 7.922, 3.041, 0.31)
  for (let j = 0; j < 5; j++) {
    const y = 0.35 + j * 0.328, z = -0.893 - j * 0.353
    box(g, '#ead9b4', 0, y / 2, z, 7.78, y, 0.387)
    for (let i = -9; i <= 9; i++) {
      if (i % 7 === 0) continue
      box(g, ['#f19f27', '#e5511b', '#ffb431'][(19 + i + j) % 3], i * 0.397, y + 0.11, z, 0.341, 0.238, 0.286)
    }
  }
  for (let i = -5; i <= 5; i++) {
    if (i === 0) continue
    box(g, ivory, i * 0.71, 2.316, -2.11, 0.114, 1.6, 0.146).rotation.z = i % 2 ? 0.516 : -0.516
  }
  box(g, glass, 0, 2.438, -2.01, 2.39, 1.14, 0.227)
  clockFace(k, g, 0, 2.416, -1.832, 0.436)
  for (const s of [-1, 1]) {
    box(g, s > 0 ? red : '#40acdb', 0.808 * s, 2.43, -1.886, 0.427, 0.612, 0.092)
  }
  // O túnel de entrada do jogador fica livre à esquerda do campo.
  for (const z of [0.552, 1.776]) box(g, ivory, 3.11, 0.448, z, 0.05, 0.898, 0.052)
  box(g, ivory, 3.11, 0.898, 1.164, 0.051, 0.052, 1.272)
  for (let j = 0; j < 8; j++) box(g, ivory, 3.35, 0.455, 0.602 + j * 0.165, 0.021, 0.835, 0.02)
  for (let j = 1; j < 6; j++) box(g, ivory, 3.35, j * 0.162, 1.164, 0.02, 0.018, 1.204)
  for (let i = -6; i <= 6; i++)
    box(g, i % 2 ? '#43a05d' : '#369450', i * 0.581, 0.008, 1.112, 0.581, 0.031, 3.642)
  for (const z of [-0.283, 2.64]) box(g, ivory, 0, 0.033, z, 6.28, 0.018, 0.039)
  for (const x of [-3.12, 0, 3.12]) box(g, ivory, x, 0.033, 1.18, 0.04, 0.018, 2.93)
  k.ring(g, ivory, 0, 0.048, 1.18, 0.691, 0.03)
}

function market(k: Kit, g: Parent) {
  for (let i = -2; i <= 2; i++) {
    const rack = group(g, i * 1.34, 0, -1.84)
    opening(k, rack, 0, 0.1, -0.77, 1.21, 2.422, '#275645', '#84c5b6')
    awning(k, rack, 0, 2.387, -0.61, 1.34, i % 2 ? blue : '#e04834', 5)
    for (const side of [-1, 1]) k.box(rack, timber, side * 0.503, 0.48, 0.412, 0.08, 0.956, 0.722)
    k.box(rack, timber, 0, 0.89, 0.388, 1.31, 0.273, 1.101)
    for (const h of [0.8, 0.95]) k.box(rack, '#db8f4e', 0, h, 0.96, 1.28, 0.099, 0.072)
    const color = ['#ee5627', '#ac6a38', '#fba21b', '#553560', '#99bd34'][i + 2]
    for (let j = -2; j <= 2; j++) {
      for (let q = -1; q <= 1; q++) {
        const height = 1.286 - (Math.abs(j) + Math.abs(q)) * 0.06
        k.rock(rack, color, j * 0.211, height, q * 0.294 + 0.427, 0.164, 0.159, 0.189)
        petal(k, rack, '#448146', j * 0.207, height + 0.144, 0.424 + q * 0.292, 0.059, 0.099, 0.039)
          .rotation.z = j * 0.471
      }
    }
  }
  for (const x of [-2.31, 2.31]) {
    const basket = group(g, x, 0, -0.09)
    k.disc(basket, '#b96f30', 0, 0.325, 0, 0.39, 0.678, 1.28, 12)
    for (const y of [0.12, 0.37, 0.615]) k.ring(basket, '#714831', 0, y, 0, 0.38 + y * 0.19, 0.06)
    for (let i = 0; i < 18; i++) {
      const r = 0.087 * Math.sqrt(i), a = i * 2.4
      const tint = x > 0 ? ['#fdba34', '#ec8533'] : ['#9a3b49', '#762641']
      k.rock(basket, tint[i % 2], r * Math.cos(a), 0.82 - r * 0.4, r * Math.sin(a), 0.117)
    }
  }
}

function equipment(k: Kit, g: Parent, style: Sector | 'pesquisa') {
  const { box, disc, line, rock } = k
  const corner = group(g, 2.79, 0, -1.12, 1, -0.58)
  if (style === 'hotelaria' || style === 'transporte') {
    for (const i of [0, 1]) {
      const bag = group(corner, (i - 0.5) * 0.79, 0.047, 0.147 * i, i ? 0.78 : 1)
      box(bag, i ? '#e39b2d' : '#943633', 0, 0.44, 0, 0.671, 0.81, 0.463)
      box(bag, timber, 0, 0.911, 0, 0.217, 0.13, 0.085)
      for (const s of [-1, 1]) {
        box(bag, '#653329', s * 0.207, 0.442, 0, 0.064, 0.832, 0.487)
        rock(bag, ink, s * 0.23, 0.028, 0, 0.074)
      }
      box(bag, ivory, 0.105, 0.56, 0.253, 0.176, 0.104, 0.018).rotation.z = 0.19
    }
  } else if (style === 'pesquisa' || style === 'moradia') {
    disc(corner, '#bc5434', 0, 0.25, 0, 0.285, 0.522, 1.32, 10)
    disc(corner, '#713f28', 0, 0.505, 0, 0.355, 0.042, 1, 10)
    line(corner, '#399344', [0, 0.52, 0], [0, 1.75, 0], 0.046)
    for (let i = 0; i < 11; i++) {
      const twig = group(corner, 0, 0.69 + 0.091 * i, 0, 1, 2.4 * i)
      petal(k, twig, i % 2 ? '#468c39' : '#8fbf37', 0.25, 0.105, 0, 0.354, 0.095, 0.157)
        .rotation.z = 0.354
    }
  } else if (style === 'logística') {
    box(corner, '#995c39', 0, 0.057, 0, 1.17, 0.111, 1.061)
    for (let i = 0; i < 5; i++) {
      const parcel = group(corner, i === 4 ? 0 : (i % 2 - 0.5) * 0.539, i === 4 ? 0.797 : 0.334,
        i === 4 ? 0 : (Math.floor(i / 2) - 0.5) * 0.522)
      box(parcel, '#d8934e', 0, 0, 0, 0.527, 0.45, 0.504)
      box(parcel, ivory, 0, 0, 0, 0.083, 0.466, 0.524)
    }
  } else if (style === 'turismo') {
    box(corner, timber, 0, 0.741, 0, 0.095, 1.481, 0.087)
    disc(corner, timber, 0, 0.042, 0, 0.39, 0.084)
    k.ring(corner, '#ee502d', 0, 0.94, 0.137, 0.515, 0.246).rotation.x = 0
    for (let i = 0; i < 4; i++) {
      const band = group(corner, 0, 0.94, 0.137)
      band.rotation.z = i * Math.PI / 2
      box(band, ivory, 0, 0.513, 0, 0.143, 0.261, 0.257)
    }
  }
}

function station(k: Kit, g: Parent, style: Sector | 'pesquisa') {
  const { box, disc } = k
  const freight = style === 'logística', lobby = style === 'hotelaria', home = style === 'moradia'
  const trim = freight ? '#435266' : style === 'turismo' ? '#237454' : lobby ? '#92532a' : blue
  equipment(k, g, style)
  for (const s of [-1, 1]) {
    opening(k, g, s * 2.64, 0.47, -2.637, 1.41, 2.133)
    planter(k, g, s * 2.64, 0.417, -2.332, 1.28, '#ee6446')
    box(g, trim, s * 1.55, 1.36, -2.465, 0.101, 2.536, 0.235)
  }
  if (freight || style === 'comércio' || style === 'pesquisa') {
    for (const h of [0.21, 0.986, 1.762]) {
      box(g, trim, 0, h, -2.245, 3.1, 0.092, 0.61)
      for (let j = -2; j <= 2; j++) {
        const x = j * 0.577
        if (freight) {
          box(g, '#c88045', x, h + 0.298, -2.273, 0.539, 0.503, 0.52)
          box(g, ivory, x, h + 0.298, -2.273, 0.088, 0.516, 0.532)
        } else if (style === 'pesquisa') planter(k, g, x, h + 0.045, -2.261, 0.62, '#8abb42')
        else {
          disc(g, j % 2 ? '#ee7133' : '#9e415e', x, h + 0.236, -2.223, 0.197, 0.4)
          disc(g, brass, x, h + 0.47, -2.223, 0.207, 0.077)
          box(g, ivory, x, h + 0.271, -2.022, 0.232, 0.113, 0.014)
        }
      }
    }
  } else if (lobby) {
    box(g, timber, 0, 1.563, -2.43, 2.934, 1.98, 0.142)
    for (let i = -3; i <= 3; i++) {
      for (const h of [1.04, 1.638, 2.187]) {
        box(g, ivory, i * 0.397, h + 0.167, -2.342, 0.227, 0.093, 0.055)
        k.ring(g, gold, i * 0.397, h, -2.319, 0.069, 0.21).rotation.x = 0
        box(g, gold, i * 0.397, h - 0.108, -2.319, 0.03, 0.147, 0.029)
      }
    }
  } else {
    box(g, timber, 0, 1.681, -2.459, 2.476, 1.59, 0.143)
    box(g, '#8bd5db', 0, 1.681, -2.36, 2.343, 1.46, 0.084)
    if (style === 'transporte') clockFace(k, g, 0, 1.682, -2.266, 0.698)
    else {
      disc(g, '#ffc756', 0.526, 1.966, -2.285, 0.276, 0.024).rotation.x = Math.PI / 2
      for (let i = -3; i <= 3; i++)
        petal(k, g, i % 2 ? '#267357' : '#418448', i * 0.314, 1.378, -2.246, 0.201, 0.42, 0.042)
      box(g, '#146282', 0, 1.137, -2.146, 2.34, 0.351, 0.023)
    }
  }
  if (home) {
    box(g, timber, 0, 0.267, -1.551, 2.61, 0.44, 0.944)
    box(g, trim, 0, 0.763, -1.975, 2.78, 0.899, 0.248)
    for (const s of [-1, 1]) {
      box(g, trim, s * 0.625, 0.527, -1.474, 1.231, 0.271, 0.791)
      box(g, trim, s * 1.286, 0.563, -1.491, 0.187, 0.648, 0.964)
      box(g, s < 0 ? gold : '#db5145', s * 0.838, 0.91, -1.577, 0.452, 0.478, 0.19).rotation.z = s * 0.27
    }
    disc(g, timber, 0, 0.235, -0.253, 0.216, 0.5)
    disc(g, '#b2693a', 0, 0.49, -0.253, 0.614, 0.094)
    planter(k, g, 0, 0.531, -0.253, 0.647, red)
    return
  }
  box(g, trim, 0, 0.464, -0.744, 3.792, 0.936, 0.761)
  box(g, brass, 0, 0.813, -0.34, 3.81, 0.048, 0.041)
  box(g, timber, 0, 0.967, -0.744, 3.978, 0.097, 0.907)
  box(g, ivory, 0, 1.03, -0.71, 0.565, 0.043, 0.463).rotation.y = 0.26
  planter(k, g, -1.384, 1.021, -0.75, 0.72, style === 'pesquisa' ? '#aadd58' : '#ff4827')
  disc(g, ink, 1.27, 1.08, -0.72, 0.212, 0.11)
  if (lobby) k.bulb(g, gold, 1.27, 1.143, -0.72, 0.173, 0.14, 0.173)
  else box(g, ink, 1.27, 1.327, -0.72, 0.54, 0.376, 0.058).rotation.x = 0.221
}

export function decorate(k: Kit, g: Parent, style: Venue) {
  if (style === 'teatro') return theater(k, g)
  if (style === 'arena') return stadium(k, g)
  if (style === 'feira') return market(k, g)
  station(k, g, style)
}
