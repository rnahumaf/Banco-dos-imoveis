import { group, deep, white, rose, sun, type Kit, type Parent } from './model'

// Cada par compartilha o estilo arquitetônico e a cor do piso.
export function property(k: Kit, parent: Parent, i: number, district: number) {
  const g = group(parent, 0, 0.056, 0, 0.932, i % 2 ? 0.256 : -0.312)
  const { box, bulb, disc, line, rock } = k
  const blue = '#3294be'
  function roof(x: number, y: number, z: number, w: number, d: number, tint: string) {
    for (const s of [-1, 1]) box(g, tint, x + s * w * 0.25, y, z, w * 0.628, 0.097, d).rotation.z = -s * 0.539
  }
  function home(w: number, height: number, body: string, top: string) {
    box(g, body, 0, height * 0.5, 0, w, height, 0.663)
    box(g, '#884629', 0, 0.179, 0.343, 0.192, 0.367, 0.052)
    for (const s of [-1, 1]) box(g, deep, s * w * 0.311, 0.307, 0.348, 0.121, 0.142, 0.036)
    roof(0, height + 0.066, 0, w + 0.101, 0.853, top)
  }
  switch (district) {
    case 0:
      box(g, white, 0, 0.21, 0, 1.09, 0.402, 0.677)
      for (const x of [-0.39, 0, 0.39]) box(g, deep, x, 0.17, 0.338, 0.177, 0.31, 0.031)
      disc(g, i === 2 ? rose : blue, 0, 0.488, 0, 0.799, 0.188, 0.6, 4).rotation.y = 0.785
      disc(g, white, 0, 0.641, 0, 0.311, 0.243)
      bulb(g, i === 2 ? sun : blue, 0, 0.763, 0, 0.318, 0.357, 0.318)
      break
    case 1:
      if (i === 4) {
        for (let j = 0; j < 4; j++)
          disc(g, j % 2 ? white : deep, 0, 0.157 + 0.234 * j, 0, 0.362 - j * 0.031, 0.237, 0.918)
        disc(g, deep, 0, 0.99, 0, 0.394, 0.12)
        disc(g, sun, 0, 1.143, 0, 0.225, 0.268)
        disc(g, rose, 0, 1.376, 0, 0.343, 0.266, 0)
      } else {
        home(0.952, 0.767, '#f6a038', rose)
        for (const x of [-0.309, 0, 0.309]) box(g, white, x, 0.581, 0.337, 0.148, 0.222, 0.053)
      }
      break
    case 2:
      disc(g, '#ffdc83', 0, 0.061, 0, 0.643, 0.123)
      line(g, white, [-0.071, 0, 0], [-0.224, 0.703, 0], 0.039)
      disc(g, i === 7 ? rose : sun, -0.224, 0.713, 0, 0.539, 0.276, 0.17, 10)
      box(g, white, 0.326, 0.155, 0, 0.284, 0.121, 0.819)
      box(g, '#ea482d', 0.326, 0.216, 0, 0.151, 0.015, 0.81)
      break
    case 3:
      home(0.883, 0.523, '#fbd99a', blue)
      box(g, white, -0.358, 0.476, 0, 0.273, 0.962, 0.396)
      disc(g, deep, -0.358, 1.119, 0, 0.277, 0.436, 0, 4).rotation.y = 0.785
      box(g, blue, -0.358, 0.81, 0.196, 0.144, 0.163, 0.037)
      break
    case 4:
      box(g, white, 0, 0.183, 0, 1.021, 0.378, 0.713)
      for (const x of [-0.291, 0, 0.291]) bulb(g, '#36beb1', x, 0.392, 0, 0.322, x ? 0.298 : 0.494, 0.334)
      for (const x of [-0.315, 0, 0.315]) box(g, deep, x, 0.14, 0.358, 0.164, 0.278, 0.037)
      break
    case 5:
      disc(g, white, 0, 0.082, 0, 0.62, 0.165)
      for (let j = 0; j < 9; j++) {
        const a = (j * Math.PI * 2) / 9
        line(
          g,
          white,
          [Math.sin(a) * 0.56, 0.126, Math.cos(a) * 0.56],
          [Math.sin(a) * 0.212, 1.038, Math.cos(a) * 0.212],
          0.084,
          0.486,
        )
      }
      disc(g, blue, 0, 0.484, 0, 0.437, 0.702, 0.33)
      break
    case 6:
      for (const side of [-1, 1]) {
        const height = side < 0 ? 1.315 : 0.861
        box(g, deep, side * 0.226, height * 0.5, 0, 0.416, height, 0.626)
        for (let j = height; j > 0.087; j -= 0.228) box(g, white, side * 0.226, j, 0, 0.464, 0.081, 0.689)
      }
      break
    case 7:
      if (i === 23) {
        rock(g, '#8a836a', 0, 0.1, 0, 0.62, 0.48, 0.56, 1)
        rock(g, '#48a343', 0, 0.34, 0, 0.52, 0.261, 0.49)
        disc(g, '#b39069', 0, 0.58, 0, 0.28, 0.14)
        disc(g, white, 0, 0.94, 0, 0.154, 0.62, 0.56)
        bulb(g, white, 0, 1.37, 0, 0.096, 0.123, 0.102)
        for (const side of [-1, 1]) {
          line(g, white, [0, 1.18, 0], [0.54 * side, 1.249, 0], 0.113, 0.45)
          bulb(g, white, 0.585 * side, 1.25, 0, 0.063, 0.036, 0.045)
        }
      } else {
        for (const x of [-0.508, -0.171, 0.171, 0.508]) box(g, white, x, 0.374, 0, 0.114, 0.748, 0.438)
        for (const y of [0.394, 0.762]) box(g, white, 0, y, 0, 1.169, 0.145, 0.479)
      }
      break
    case 8:
      box(g, '#965027', 0, 0.185, 0, 0.988, 0.349, 0.668)
      box(g, white, 0, 0.356, 0, 1.12, 0.171, 0.833)
      disc(g, '#317ca7', 0, 0.69, 0, 0.433, 0.626, 0.115, 8)
      break
    case 9:
      home(0.896, 0.6, white, '#e66729')
      for (const side of [-1, 1]) {
        box(g, '#fff4cf', side * 0.375, 0.681, 0, 0.228, 0.808, 0.353)
        disc(g, sun, side * 0.375, 1.184, 0, 0.199, 0.212, 0)
      }
      break
    case 10:
      rock(g, '#ba623c', 0, 0.39, 0, 0.613, 0.636, 0.582)
      rock(g, '#79bf3d', -0.051, 0.836, 0.011, 0.59, 0.24, 0.569)
      rock(g, '#1fa059', 0.228, 0.982, 0, 0.238, 0.29, 0.263)
      break
    default:
      home(0.92, 0.518, '#f8cc7c', '#b83220')
      disc(g, white, 0.225, 0.736, -0.062, 0.126, 0.483)
      disc(g, rose, 0.225, 0.982, -0.062, 0.163, 0.096)
  }
}
