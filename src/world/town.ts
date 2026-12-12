import type { Lots } from './streets'
import { pos, group, white, sun, deep, rose, tau, type Kit, type Parent } from './model'
import { islands, worldScale } from './layout'

export function landmarks(k: Kit, world: Parent, lots: Lots) {
  const { box, bulb, rock, line, disc, ring } = k
  const glass = '#21668c'
  const block = (i: number, x: number, z: number, scale = 1, yaw = 0, r = 1) => {
    const want = pos(x * worldScale, islands[i].y, z * worldScale)
    if (i === 4) return group(world, x * 1.88, want.y, z * 1.88, 1.88, yaw)
    for (const amount of [1.87, 1.46, 1.14, 0.89]) {
      const site = lots.nearest(want, scale * r * amount, i, 7.5, 'monumento')
      if (site) return group(world, site.x, site.y, site.z, scale * amount, yaw)
    }
    throw new Error('Sem espaço para monumento da ilha ' + i)
  }
  // Ópera com cúpula em mosaico e fachada de arcos.
  const opera = block(0, -7.261, 6.154, 1.044, 0.295, 1.91)
  box(opera, '#ed7257', 0, 0.633, 0, 3.116, 1.273, 1.397)
  box(opera, white, 0, 1.255, 0, 3.282, 0.161, 1.548)
  box(opera, white, 0, 0.072, 0, 3.32, 0.18, 1.59)
  for (const s of [-1, 1]) {
    box(opera, '#e46346', s * 1.224, 0.852, 0.158, 0.722, 1.536, 1.277)
    box(opera, white, s * 1.224, 1.63, 0.158, 0.832, 0.121, 1.43)
    disc(opera, '#c74228', s * 1.224, 1.834, 0.158, 0.599, 0.335, 0.22, 4).rotation.y = 0.78
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.416
    box(opera, deep, x, 0.383, 0.821, 0.202, 0.41, 0.08)
    bulb(opera, deep, x, 0.598, 0.821, 0.101, 0.121, 0.043)
    box(opera, glass, x, 0.995, 0.821, 0.187, 0.229, 0.08)
    box(opera, white, x - 0.184, 0.686, 0.817, 0.054, 1.18, 0.112)
  }
  box(opera, white, 0, 0.774, 0.835, 3.237, 0.078, 0.16)
  disc(opera, white, 0, 1.51, 0, 0.784, 0.386)
  bulb(opera, '#19818a', 0, 1.675, 0, 0.8, 0.835, 0.8)
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24
    for (let j = 0; j < 3; j++) {
      const r = 0.823 - j * 0.093
      const m = box(
        opera,
        (i + j) % 2 ? '#fdda17' : '#36b76a',
        Math.sin(a) * r,
        1.768 + j * 0.199,
        Math.cos(a) * r,
        0.17,
        0.16,
        0.04,
      )
      m.rotation.order = 'YXZ'
      m.rotation.y = a
      m.rotation.z = 0.785
    }
  }
  disc(opera, sun, 0, 2.649, 0, 0.09, 0.492, 0)
  ring(opera, sun, 0, 1.635, 0, 0.817, 0.05)
  // Farol em faixas, lanternim e plataforma.
  const beacon = block(0, -10.488, 6.445, 0.947, -0.193, 0.755)
  disc(beacon, '#824f37', 0, 0.125, 0, 0.731, 0.32, 0.81)
  for (let i = 0; i < 5; i++)
    disc(beacon, i % 2 ? '#1e3959' : white, 0, 0.462 + i * 0.379, 0, 0.433 - i * 0.031, 0.386, 0.932)
  disc(beacon, deep, 0, 2.206, 0, 0.552, 0.14)
  disc(beacon, '#ffd758', 0, 2.498, 0, 0.303, 0.543)
  for (let i = 0; i < 8; i++)
    disc(beacon, white, Math.sin(i * 0.785) * 0.31, 2.539, Math.cos(i * 0.785) * 0.31, 0.026, 0.56, 1, 6)
  disc(beacon, rose, 0, 2.956, 0, 0.483, 0.459, 0)
  function village(i: number, x: number, z: number, n: number, yaw: number, s = 0.846) {
    const buildings = block(i, x, z, s, yaw, n * 0.54 + 0.23)
    for (let j = 0; j < n; j++) {
      const g = group(buildings, (j - (n - 1) * 0.5) * 0.986, 0, 0, 1 + (j % 3) * 0.053)
      box(g, ['#ffad18', '#11afb3', '#fa6a8d', '#89c0f9', '#ffd069'][j % 5], 0, 0.716, 0, 0.934, 1.412, 1.071)
      box(g, white, 0, 0.742, 0.551, 0.939, 0.06, 0.101)
      box(g, white, 0, 0.363, 0.566, 0.324, 0.701, 0.068)
      box(g, deep, 0, 0.333, 0.601, 0.246, 0.641, 0.064)
      for (const dir of [-1, 1]) {
        box(g, white, dir * 0.213, 1.041, 0.556, 0.298, 0.422, 0.034)
        box(g, deep, dir * 0.213, 1.041, 0.578, 0.203, 0.328, 0.044)
        box(g, j % 2 ? '#d34d29' : '#f87430', 0, 1.544, dir * 0.304, 1.027, 0.137, 0.752).rotation.x =
          dir * 0.406
      }
    }
  }
  village(1, -9.66, -4.5, 4, 0.146, 1.057)
  village(3, 8.82, 5.635, 3, -0.218)
  // Praia com calçadão, guarda-sóis e cadeiras.
  const beach = block(1, -12.294, -4.123, 1, -0.17, 2.54)
  rock(beach, '#ffe196', 0, 0, 0, 1.28, 0.121, 2.455, 1)
  for (let i = 0; i < 3; i++) {
    const x = i % 2 ? 0.369 : -0.222,
      z = 1.62 - i * 1.392
    disc(beach, white, x, 0.474, z, 0.042, 1.09)
    disc(beach, [sun, '#ef4f44', '#14bdd2'][i], x, 1.213, z, 0.642, 0.431, 0.2, 8)
    ring(beach, white, x, 1.017, z, 0.615, 0.041)
    box(beach, white, x + 0.743, 0.138, z, 0.342, 0.116, 0.846)
    box(beach, '#f06530', x + 0.743, 0.207, z, 0.123, 0.035, 0.846)
  }
  // Torre do relógio e estufa no alto da serra.
  const tower = block(1, -7.384, -4.128, 1.1, 0.277, 0.69)
  box(tower, '#f1ab5a', 0, 1.088, 0, 0.72, 2.206, 0.767)
  box(tower, white, 0, 2.23, 0, 0.864, 0.141, 0.853)
  disc(tower, deep, 0, 2.731, 0, 0.628, 0.937, 0, 4).rotation.y = 0.785
  disc(tower, white, 0, 1.78, 0.389, 0.272, 0.06).rotation.x = Math.PI / 2
  box(tower, deep, 0, 1.859, 0.433, 0.047, 0.189, 0.036)
  box(tower, deep, 0.078, 1.774, 0.433, 0.145, 0.048, 0.036)
  const dome = block(2, 3.939, -7.768, 0.953, 0.15, 1.8)
  box(dome, '#25958b', 0, 0.324, 0, 3.206, 0.643, 1.317)
  for (const x of [-1, 0, 1]) {
    const r = x ? 0.64 : 0.878
    bulb(dome, '#74d5cf', x, 0.655, 0, r, r * 1.34, r)
    for (const a of [0, 1.03, -1.03]) {
      const rim = ring(dome, white, x, 0.636, 0, r, 0.052)
      rim.rotation.set(0, a, 0, 'YXZ')
      rim.scale.y *= 1.381
    }
  }
  for (let n = -5; n <= 5; n++) box(dome, white, n * 0.297, 0.341, 0.692, 0.05, 0.642, 0.071)
  // Catedral e ponte em arcos.
  const cathedral = block(2, 10.27, -6.425, 1.16, -0.35, 1.52)
  disc(cathedral, glass, 0, 0.799, 0, 1.16, 1.63, 0.389)
  disc(cathedral, glass, 0, 1.727, 0, 0.446, 0.366, 1.241)
  for (let n = 0; n < 14; n++) {
    const s = group(cathedral, 0, 0, 0, 1, (n * tau) / 14)
    line(s, white, [0, 0, 1.346], [0, 1.252, 0.616], 0.131, 0.526)
    line(s, white, [0, 1.252, 0.616], [0, 1.791, 0.56], 0.07)
    line(s, white, [0, 1.791, 0.56], [0, 2.681, 0.879], 0.072, 0.32)
  }
  const bridge = block(2, 7.677, -7.075, 0.831, 0.154, 1.87)
  box(bridge, deep, 0, 0.317, 0, 3.096, 0.158, 0.847)
  for (let i = 0; i < 3; i++) {
    const hoop = ring(bridge, white, i - 0.925, 0.29, 0, 0.663, 0.083)
    hoop.rotation.set(0, 0.447, 0, 'YXZ')
    hoop.scale.y *= 1.803
  }
  // Fachada sinuosa do Copan e edifícios da Paulista.
  const copan = block(3, 11.326, 2.437, 1.094, 0.212, 1.69)
  for (let j = 0; j < 12; j++) {
    const x = (j - 5.5) * 0.217,
      z = Math.sin(x * 2.386) * 0.349,
      a = -Math.atan(0.832 * Math.cos(x * 2.386))
    const facade = group(copan, x, 0, z, 1, a)
    box(facade, glass, 0, 1.764, 0, 0.32, 3.528, 0.709)
    for (let i = 0; i < 12; i++) box(facade, white, 0, 0.395 + i * 0.295, 0, 0.371, 0.101, 0.914)
  }
  for (const [x, z, h] of [
    [8.74, 3.35, 1.684],
    [9.966, 2.48, 3.445],
    [9.401, 2.144, 2.138],
    [11.67, 4.34, 1.57],
  ]) {
    const block1 = block(3, x, z, 1, -0.23, 0.65)
    box(block1, '#f8eee0', 0, h / 2, 0, 0.887, h, 0.771)
    for (let i = 0.38; i < h - 0.16; i += 0.316) box(block1, '#3693b3', 0, i, 0, 0.924, 0.187, 0.79)
    box(block1, '#1b6173', 0, h, 0, 0.597, 0.217, 0.461)
  }
  // Corcovado e bondinho.
  const peak = block(4, -0.464, -0.262, 1, 0.089)
  rock(peak, '#368e48', 0, 0.339, 0, 2.515, 1.591, 2.238, 1)
  rock(peak, '#627958', -0.647, 1.052, -0.12, 1.486, 2.126, 1.416, 1)
  rock(peak, '#49a73c', -0.808, 1.758, -0.124, 1.19, 1.67, 1.307, 1)
  rock(peak, '#84c341', -0.806, 2.797, -0.18, 0.874, 0.834, 0.967)
  rock(peak, '#77806c', 1.828, 1.082, -0.114, 1.038, 1.868, 1.095, 1)
  rock(peak, '#50ae43', 1.859, 2.228, -0.153, 0.86, 0.736, 0.864)
  const statue = group(peak, -0.805, 3.316, -0.153, 1.266)
  disc(statue, '#b78c61', 0, 0.064, 0, 0.649, 0.24)
  disc(statue, white, 0, 0.906, 0, 0.375, 1.486, 0.498)
  disc(statue, '#fffdeb', 0, 1.736, 0, 0.199, 0.243, 2.189)
  for (const s of [-1, 1]) {
    line(statue, '#fffdeb', [s * 0.18, 1.641, 0], [s * 1.285, 1.831, 0], 0.232, 0.427)
    bulb(statue, white, s * 1.364, 1.852, 0, 0.133, 0.071, 0.087)
  }
  bulb(statue, white, 0, 2.061, 0, 0.223, 0.274, 0.231)
  line(world, deep, [-2.948, 6.904, -0.94], [3.822, 5.15, -0.645], 0.036)
  for (let j = 0; j < 10; j++) {
    const p = group(peak, 0, 0, 0, 1, j * 0.631)
    rock(p, j % 2 ? '#2e9942' : '#7fd541', 0, 0.551, 1.941, 0.531, 0.568, 0.651)
  }
}
