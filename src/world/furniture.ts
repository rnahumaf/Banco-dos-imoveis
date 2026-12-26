import type { Setting } from '../../shared/venues'
import { group, type Kit, type Parent } from './model'
import { fanlight, glass, gold, ivory, petal, planter, timber } from './architecture'

const wood = '#703525',
  bronze = '#bc7d36',
  pine = '#164a48',
  plum = '#62243b'

export function flooring(k: Kit, root: Parent, setting: Setting) {
  const train = setting === 'station' || setting === 'harbor'
  const floor = train ? ['#c1ac8b', '#cdb793'] : ['#bb7046', '#cf864d', '#c67e4b']
  const show = setting === 'theater'
  k.box(root, show ? plum : '#754830', 0, -0.29, 1.7, 38, 0.4, 13.12)
  for (let j = 0; j < (show ? 10 : 25); j++) {
    const z = -2.54 + j * 0.442
    k.box(root, floor[j % floor.length], 0, -0.043, z, 38, 0.08, 0.435)
    if (!train) {
      for (let i = -3; i < 3; i++)
        k.box(root, '#915037', (i + (j % 3) / 3) * 3.32, -0.001, z, 0.018, 0.003, 0.436)
    }
  }
  if (show) {
    k.box(root, '#451c2b', 0, -0.04, 5.018, 38, 0.075, 6.438)
    k.box(root, '#a02c32', 0, 0, 5.038, 1.823, 0.02, 6.451)
    for (const s of [-1, 1]) k.box(root, bronze, s * 0.789, 0.016, 5.038, 0.055, 0.009, 6.464)
  } else if (train) {
    for (let i = -18; i <= 18; i++) k.box(root, '#957f6a', i * 0.88, 0, 2.71, 0.019, 0.003, 10.861)
    for (const z of [-0.717, 2.558]) k.box(root, '#ffcd42', 0, 0.005, z, 38, 0.009, 0.13)
    for (let j = -20; j <= 20; j++) k.box(root, '#fde9b2', j * 0.693, 0.005, 2.784, 0.442, 0.012, 0.072)
  }
}

function chair(k: Kit, parent: Parent, x: number, z: number, yaw: number, color: string) {
  const g = group(parent, x, 0.017, z, 1, yaw)
  for (const s of [-1, 1]) {
    k.box(g, wood, s * 0.239, 0.466, -0.194, 0.061, 0.933, 0.071)
    k.box(g, wood, s * 0.239, 0.196, 0.193, 0.061, 0.395, 0.071)
    k.box(g, color, 0, 0.817 + s * 0.09, -0.202, 0.521, 0.133, 0.061)
  }
  k.box(g, color, 0, 0.414, 0, 0.565, 0.09, 0.534)
}

function gardenTable(k: Kit, parent: Parent, x: number, z: number, yaw: number) {
  const groupOfSeats = group(parent, x, 0, z, 1, yaw)
  const { disc, box } = k
  disc(groupOfSeats, '#965135', 0, 0.006, 0, 0.961, 0.009)
  for (const side of [-1, 1]) {
    chair(k, groupOfSeats, 0.847 * side, 0, -side * 1.438, pine)
    disc(groupOfSeats, ivory, 0.319 * side, 0.907, 0, 0.162, 0.027)
    disc(groupOfSeats, '#ffdda5', 0.319 * side, 0.995, 0, 0.089, 0.15)
    disc(groupOfSeats, wood, 0.319 * side, 1.074, 0, 0.066, 0.015)
    box(groupOfSeats, ivory, 0.408 * side, 0.996, 0, 0.088, 0.061, 0.052)
  }
  disc(groupOfSeats, wood, 0, 0.051, 0, 0.372, 0.082)
  disc(groupOfSeats, pine, 0, 0.437, 0, 0.095, 0.814)
  disc(groupOfSeats, timber, 0, 0.796, 0, 0.61, 0.106)
  disc(groupOfSeats, '#f8bf6e', 0, 0.868, 0, 0.612, 0.052)
  disc(groupOfSeats, pine, 0, 1.008, -0.117, 0.089, 0.254)
  for (let j = -1; j <= 1; j++) {
    petal(k, groupOfSeats, '#498c38', j * 0.046, 1.166, -0.117, 0.057, 0.187, 0.063).rotation.z = -j * 0.672
    k.rock(groupOfSeats, j ? '#dd513a' : gold, j * 0.123, 1.306 - 0.052 * j, -0.117, 0.089)
  }
}

function lounge(k: Kit, parent: Parent, trim: string) {
  const { box } = k
  box(parent, '#704934', 0, 0.008, 0.714, 3.433, 0.012, 2.38)
  box(parent, '#e6b970', 0, 0.018, 0.714, 3.17, 0.012, 2.144)
  box(parent, wood, 0, 0.18, 0, 2.044, 0.316, 0.766)
  box(parent, trim, 0, 0.724, -0.313, 2.136, 0.83, 0.233)
  for (const side of [-1, 1]) {
    box(parent, trim, side * 0.463, 0.406, 0.054, 0.911, 0.179, 0.673)
    box(parent, trim, side * 1.009, 0.449, 0, 0.186, 0.465, 0.793)
    box(
      parent,
      side < 0 ? '#e7a13d' : '#d45e48',
      side * 0.549,
      0.744,
      -0.056,
      0.441,
      0.452,
      0.227,
    ).rotation.z = side * 0.29
    box(parent, wood, side * 0.384, 0.213, 1.179, 0.087, 0.407, 0.548)
  }
  box(parent, timber, 0, 0.421, 1.179, 1.087, 0.082, 0.677)
  box(parent, ivory, -0.247, 0.493, 1.212, 0.317, 0.068, 0.384).rotation.y = 0.302
  planter(k, parent, 0.201, 0.458, 1.162, 0.43, '#e14529')
}

function bench(k: Kit, parent: Parent) {
  for (const s of [-1, 1]) {
    k.box(parent, pine, s * 0.939, 0.517, -0.193, 0.078, 1.033, 0.081)
    k.box(parent, pine, s * 0.939, 0.258, 0.181, 0.078, 0.514, 0.082)
  }
  for (const h of [0.72, 0.913]) k.box(parent, timber, 0, h, -0.171, 2.227, 0.134, 0.071)
  k.box(parent, bronze, 0, 0.474, 0.081, 2.227, 0.09, 0.498)
}

function audience(k: Kit, root: Parent, side: number) {
  for (let row = 0; row < 5; row++) {
    for (let j = 0; j < 12 - row; j++) {
      const x = side * (1.32 + j * 0.633)
      const z = 2.265 + row * 0.991 - 0.018 * x * x
      const seat = group(root, x, 0, z, 1, 0.043 * x)
      k.box(seat, '#4c1625', 0, 0.244, 0.022, 0.604, 0.504, 0.261)
      k.box(seat, '#892039', 0, 0.315, 0.135, 0.56, 0.403, 0.133)
      fanlight(k, seat, '#b13044', 0, 0.514, 0.205, 0.282, 0.133)
      k.box(seat, bronze, -side * 0.287, 0.261, 0.13, 0.041, 0.085, 0.221)
    }
  }
}

export function furnish(k: Kit, root: Parent, setting: Setting) {
  for (const s of [-1, 1]) {
    if (setting === 'theater') {
      audience(k, root, s)
      continue
    }
    if (setting === 'coffee') {
      gardenTable(k, root, s * 3.936, 0.012, s * 0.374)
      gardenTable(k, root, s * 5.396, 1.928, -s * 0.692)
      gardenTable(k, root, s * 3.321, 3.326, -s * 0.401)
      gardenTable(k, root, s * 2.675, 5.443, s * 0.748)
    } else if (setting === 'station' || setting === 'harbor') {
      bench(k, group(root, s * 4.456, 0, 0.384, 1, -s * 0.316))
      bench(k, group(root, s * 4.506, 0, 3.739, 1, -s * 1.212))
      const cart = group(root, s * 3.319, 0, 4.52, 1, -s * 0.522)
      for (const side of [-1, 1]) {
        k.disc(cart, pine, side * 0.42, 0.147, 0.19, 0.142, 0.119).rotation.x = Math.PI / 2
        k.box(cart, bronze, side * 0.528, 0.691, -0.259, 0.061, 0.902, 0.061)
      }
      k.box(cart, bronze, 0, 1.14, -0.259, 1.119, 0.063, 0.065)
      k.box(cart, pine, 0, 0.266, 0, 1.155, 0.099, 0.608)
      for (const y of [0.491, 0.851]) {
        k.box(cart, y < 0.5 ? timber : glass, 0, y, 0, 0.942, 0.343, 0.509)
        for (const j of [-1, 1]) k.box(cart, '#efaf47', j * 0.276, y, 0, 0.082, 0.353, 0.52)
      }
    } else {
      lounge(k, group(root, s * 4.546, 0, -0.1, 1, -s * 0.464), setting === 'agency' ? pine : '#914332')
      lounge(k, group(root, s * 3.958, 0, 3.679, 1, -s * 1.188), glass)
    }
    const pot = group(root, s * 2.846, 0, 0.421)
    k.disc(pot, '#ac5037', 0, 0.306, 0, 0.297, 0.596)
    k.disc(pot, '#dd854d', 0, 0.564, 0, 0.342, 0.129)
    for (let j = -3; j <= 3; j++) {
      const y = 1.004 - 0.068 * Math.abs(j)
      petal(
        k,
        pot,
        j % 2 ? '#539539' : '#13724a',
        j * 0.105,
        y,
        j % 2 ? 0.08 : -0.063,
        0.143,
        y * 0.616,
        0.142,
      ).rotation.z = -j * 0.287
    }
  }
}
