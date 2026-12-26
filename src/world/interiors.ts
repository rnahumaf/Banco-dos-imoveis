import * as T from 'three'
import { regionOf } from '../../shared/game'
import { venueAt, workAt, type Inside, type Setting } from '../../shared/venues'
import { group, pos, type Kit, type Parent } from './model'
import {
  awning,
  clockFace,
  fanlight,
  glass,
  gold,
  ivory,
  petal,
  planter,
  quarters,
  timber,
} from './architecture'
import { flooring, furnish } from './furniture'

const burgundy = '#82162e',
  bronze = '#b47633',
  walnut = '#472434',
  brass = '#ffca68'
type Puzzle = NonNullable<ReturnType<typeof workAt>>
type ReactToPlay = (game: Puzzle, picks: number[]) => void

// O interior usa um kit próprio. A câmera recorta a área livre acima ou ao lado do painel.
export function interior(k: Kit, parent: Parent, tile: number) {
  const { setting } = venueAt(tile)
  const palette = quarters[regionOf(tile)]
  const fixed = group(parent)
  const host = pos(1.035, 0, 0.03),
    visitor = pos(-1.08, 0, 0.21)
  const light = new T.MeshBasicMaterial({ color: '#fff2a8' })
  const rays = new T.MeshBasicMaterial({
    color: '#ffc970',
    transparent: true,
    depthWrite: false,
    opacity: 0.18,
    blending: T.AdditiveBlending,
  })
  const show = setting === 'theater',
    agency = setting === 'agency'
  const wall = show ? '#371f35' : agency ? '#427682' : palette.walls[tile % 3]
  k.box(fixed, wall, 0, 2.2, -2.88, 38, 14, 0.18)
  flooring(k, fixed, setting)
  furnish(k, fixed, setting)
  for (const p of [host, visitor]) {
    const contact = k.disc(fixed, '#864337', p.x, 0.003, p.z, 0.52, 0.005)
    contact.scale.z = 0.343
  }
  // Friso e rodapé atravessam a sala também no enquadramento em paisagem.
  for (const y of [0.124, 4.32]) {
    k.box(fixed, walnut, 0, y, -2.676, 38, 0.28, 0.24)
    k.box(fixed, bronze, 0, y + 0.105, -2.535, 38, 0.064, 0.063)
  }

  let react: ReactToPlay
  if (show || setting === 'plaza' || setting === 'atelier') {
    if (show) theater(k, fixed)
    else {
      for (let j = -2; j <= 2; j++)
        openingPanels(k, fixed, j * 2.3, palette.trim, j % 2 ? '#81bfab' : '#458a8a')
      if (setting === 'atelier') workbench(k, fixed, palette.trim, palette.flower)
      else awning(k, fixed, 0, 4.54, -2.42, 5.8, palette.trim, 13)
    }
    react = lamps(k, fixed, parent, light, rays)
  } else if (setting === 'coffee') react = coffeeBar(k, fixed, parent)
  else if (setting === 'agency' || setting === 'gallery') react = exhibition(k, fixed, parent, setting, tile)
  else if (setting === 'market') react = stall(k, fixed, parent, palette.trim)
  else react = terminal(k, fixed, parent, setting === 'station', light)
  k.batch(fixed, false)
  return {
    camera: pos(0, 2.52, 8.3),
    target: pos(0, 1.34, 0),
    host,
    visitor,
    update(inside: Inside) {
      if (inside.tile !== tile) return
      const game = workAt(inside)
      if (game) react(game, inside.picks)
    },
    dispose() {
      light.dispose()
      rays.dispose()
    },
  }
}

function theater(k: Kit, root: Parent) {
  // O proscênio se prolonga nas laterais com camarotes e arandelas.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = side * (4.33 + i * 2.07)
      for (const y of [0.6, 2.47]) {
        fanlight(k, root, burgundy, x, y + 0.61, -2.65, 0.94, 0.78)
        k.box(root, burgundy, x, y, -2.62, 1.88, 1.23, 0.21)
        k.box(root, '#ac4d37', x, y, -2.3, 2.07, 0.43, 0.42)
        for (const h of [-0.21, 0.21]) k.box(root, brass, x, y + h, -2.05, 2.07, 0.063, 0.08)
        k.disc(root, bronze, x + 0.975, y + 0.83, -2.28, 0.08, 1.72)
      }
    }
    // Panos com pregas em três tons e abraçadeira de latão.
    for (let j = 0; j < 6; j++) {
      const x = side * (2.185 + j * 0.19)
      const curtain = ['#9d1d37', '#ce2842', '#b72237'][j % 3]
      for (const sign of [-1, 1]) {
        const fold = k.disc(
          root,
          curtain,
          x + 0.165 * side,
          2.04 + sign * 1.128,
          -0.83 + j * 0.045,
          0.194,
          2.51,
        )
        fold.rotation.z = sign * side * (0.224 - j * 0.028)
        fold.scale.z = 0.148
      }
    }
    k.box(root, brass, side * 2.94, 2.02, -0.41, 1.05, 0.13, 0.26).rotation.z = side * 0.114
    k.disc(root, bronze, side * 2.38, 1.73, -0.36, 0.1, 0.42, 0.24)
  }
  for (let i = -1; i <= 1; i++) {
    for (const [y, color, z] of [
      [4.58, brass, -0.71],
      [4.66, '#b9223c', -0.63],
    ] as const) {
      k.bulb(root, color, 2.16 * i, y, z, 1.42, 1.13, 0.24)
    }
  }
  k.box(root, '#bb1b36', 0, 4.62, -0.57, 6.42, 1.284, 0.23)
  k.box(root, gold, 0, 4.063, -0.445, 6.42, 0.06, 0.052)
  k.box(root, bronze, 0, 3.491, -1.32, 5.33, 0.062, 0.091)
  for (let j = -7; j <= 7; j++) {
    const x = j * 0.46
    k.disc(root, '#63203a', x, 1.74, -2.71, 0.243, 3.44)
    k.rock(root, brass, x, 0.051, 1.193, 0.048)
  }
  for (const side of [-1, 1]) {
    k.box(root, brass, 0, 0.004, 1.15 + 0.17 * side, 6.8, 0.01, 0.038)
  }
}

function lamps(k: Kit, root: Parent, parent: Parent, light: T.Material, rays: T.Material): ReactToPlay {
  const bulbs = Array.from({ length: 6 }, (_, i) => {
    const x = (i - 2.5) * 0.81
    k.box(root, walnut, x, 3.35, -1.22, 0.096, 0.303, 0.117)
    k.disc(root, walnut, x, 3.078, -1.22, 0.253, 0.442).rotation.x = Math.PI / 2
    k.disc(root, bronze, x, 3.078, -0.989, 0.227, 0.065).rotation.x = Math.PI / 2
    k.disc(root, '#654444', x, 3.078, -0.949, 0.18, 0.03).rotation.x = Math.PI / 2
    const lit = group(parent, x, 3.078, -0.918)
    const bulb = new T.Mesh(
      k.geometry('lens', () => new T.CircleGeometry(0.181, 20)),
      light,
    )
    const cone = new T.Mesh(
      k.geometry('shaft', () => new T.CylinderGeometry(0.053, 0.56, 2.95, 12, 1, true)),
      rays,
    )
    cone.position.set(0, -1.565, -0.144)
    lit.add(bulb, cone)
    return lit
  })
  return (game) => {
    if (game.kind === 'lights')
      bulbs.forEach((bulb, i) => {
        bulb.visible = game.lit[i]
      })
  }
}

function openingPanels(k: Kit, root: Parent, x: number, trim: string, pane: string) {
  k.box(root, trim, x, 1.84, -2.655, 2.19, 2.66, 0.12)
  fanlight(k, root, trim, x, 3.144, -2.585, 1.096, 0.93)
  k.box(root, pane, x, 1.872, -2.567, 2, 2.46, 0.056)
  fanlight(k, root, pane, x, 3.082, -2.533, 1, 0.87)
  for (const j of [-1, 0, 1]) k.box(root, trim, x + j * 0.534, 2.164, -2.514, 0.047, 3.198, 0.068)
  for (const y of [1.19, 2.74, 3.104]) k.box(root, trim, x, y, -2.49, 2.07, 0.053, 0.046)
}

function cabinet(k: Kit, root: Parent, trim: string, height: number) {
  k.box(root, trim, 0, 0.5 * height, -1.971, 11.7, height, 0.861)
  k.box(root, brass, 0, height - 0.073, -1.51, 11.7, 0.076, 0.076)
  k.box(root, timber, 0, height + 0.022, -1.942, 11.9, 0.107, 1.147)
  for (let i = -9; i <= 9; i++)
    k.box(root, walnut, i * 0.579, height * 0.45, -1.52, 0.038, height * 0.87, 0.063)
}

function workbench(k: Kit, root: Parent, trim: string, paint: string) {
  cabinet(k, root, trim, 1.28)
  for (let j = -3; j <= 3; j++) {
    const x = j * 1.432
    k.disc(root, trim, x, 1.503, -1.797, 0.159, 0.311, 1, 8)
    for (let i = -1; i <= 1; i++) {
      const brush = group(root, x, 1.371, -1.797)
      brush.rotation.z = 0.319 * i
      k.box(brush, brass, 0, 0.312, 0, 0.041, 0.624, 0.041)
      petal(k, brush, i ? paint : gold, 0, 0.694, 0, 0.059, 0.121, 0.066)
    }
    k.box(root, ivory, x + 0.578, 1.391, -1.663, 0.441, 0.071, 0.404)
    k.box(root, paint, x + 0.6, 1.479, -1.664, 0.414, 0.072, 0.38).rotation.y = 0.23
  }
}

function coffeeBar(k: Kit, root: Parent, parent: Parent): ReactToPlay {
  openingPanels(k, root, 0, bronze, '#83c7bc')
  clockFace(k, root, 0, 3.17, -2.18, 0.533)
  cabinet(k, root, '#15605b', 1.22)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const x = side * (2.3 + 2.36 * j)
      k.box(root, timber, x, 2.66, -2.638, 2.294, 2.8, 0.206)
      for (const y of [1.66, 2.53, 3.39]) {
        k.box(root, walnut, x, y, -2.337, 2.29, 0.104, 0.527)
        for (let q = -2; q <= 2; q++) {
          const px = x + q * 0.438,
            h = 0.395 + (q % 2) * 0.074
          k.disc(root, q % 2 ? '#3e6762' : '#762b22', px, y + h / 2, -2.29, 0.166, h, 1, 8)
          k.disc(root, brass, px, y + h, -2.29, 0.17, 0.069, 1, 8)
          k.box(root, ivory, px, y + h * 0.51, -2.134, 0.202, 0.122, 0.027)
        }
      }
    }
    const px = side * 1.947
    k.disc(root, walnut, px, 3.634, -0.421, 0.029, 1.29)
    k.disc(root, '#35746a', px, 2.921, -0.421, 0.362, 0.344, 0.3)
    k.disc(root, brass, px, 2.739, -0.421, 0.366, 0.064)
    k.bulb(root, '#fff5bb', px, 2.648, -0.421, 0.143, 0.164, 0.143)
  }
  // Máquina de espresso, bicos de extração e grãos no moinho.
  k.box(root, '#b6472d', -0.164, 1.878, -1.963, 1.311, 0.95, 0.55)
  for (const y of [1.414, 2.287]) k.box(root, '#d69253', -0.164, y, -1.854, 1.41, 0.121, 0.833)
  k.box(root, walnut, -0.16, 1.755, -1.665, 1.148, 0.536, 0.098)
  for (const x of [-0.477, 0.133]) {
    k.disc(root, brass, x, 2.103, -1.607, 0.092, 0.118).rotation.x = Math.PI / 2
    k.disc(root, bronze, x, 1.947, -1.527, 0.087, 0.259)
    k.disc(root, ivory, x, 1.564, -1.547, 0.124, 0.19, 1.18)
  }
  k.disc(root, '#48756a', 0.792, 1.531, -1.951, 0.201, 0.54)
  k.disc(root, walnut, 0.792, 1.971, -1.951, 0.142, 0.376, 1.73)
  k.disc(root, brass, 0.792, 2.171, -1.951, 0.256, 0.068)
  k.disc(root, walnut, 0, 0.427, 0.342, 0.121, 0.855)
  k.disc(root, timber, 0, 0.822, 0.342, 0.517, 0.108)
  k.disc(root, ivory, 0, 0.913, 0.342, 0.371, 0.068)
  k.ring(root, ivory, 0.251, 1.138, 0.342, 0.122, 0.239).rotation.x = 0
  k.disc(root, ivory, 0, 0.963, 0.342, 0.218, 0.047)
  k.ring(root, ivory, 0, 1.414, 0.342, 0.233, 0.101)
  for (const x of [-0.226, 0.226]) k.box(root, ivory, x, 1.189, 0.342, 0.031, 0.434, 0.04)
  const layers = ['#602b1c', '#fac98f', '#fff7e1'].map((c) => k.disc(parent, c, 0, 0, 0.342, 0.208, 1))
  return (game) => {
    if (game.kind !== 'pour') return
    let y = 0.979
    layers.forEach((layer, i) => {
      const h = (0.427 * game.used[i]) / game.volume
      layer.visible = h > 0
      layer.position.y = y + h / 2
      layer.scale.y = h
      y += h
    })
  }
}

function exhibition(k: Kit, root: Parent, parent: Parent, setting: Setting, tile: number): ReactToPlay {
  const office = setting === 'agency'
  if (office) {
    k.box(root, '#b2e0e4', 0, 2.225, -2.734, 32, 4.19, 0.104)
    for (let j = -18; j <= 18; j++) {
      const h = 1.292 + Math.cos(j * 4.01) * 1.247
      k.box(root, '#69a0b6', j * 0.727, h / 2, -2.624, 0.71, h, 0.063)
    }
    // Brises sinuosos na vista do Copan.
    for (let j = -8; j <= 8; j++) {
      const x = j * 0.286,
        z = -2.238 + Math.sin(j * 0.465) * 0.181
      const wing = group(root, x, 0, z, 1, -0.284 * Math.cos(j * 0.465))
      k.box(wing, glass, 0, 1.756, 0, 0.319, 3.516, 0.169)
      for (let n = 0; n < 9; n++) k.box(wing, ivory, 0, 3.52 - n * 0.196, 0, 0.341, 0.069, 0.37)
    }
    for (let j = -7; j <= 7; j++) k.box(root, '#173e47', (j + 0.5) * 4.31, 2.26, -1.731, 0.124, 4.544, 0.127)
  }
  cabinet(k, root, office ? '#115958' : '#bf633b', 1.02)
  for (const x of [-2.46, 2.46]) planter(k, root, x, 1.09, -1.75, 1.147, '#dc473d')
  const checks = Array.from({ length: 3 }, (_, i) => {
    const x = (i - 1) * 1.44,
      y = office ? 1.926 : 2.455
    const frame = group(root, x, y, -1.321, office ? 1 : 1.18)
    k.box(frame, walnut, 0, 0, -0.072, 1.15, 1.384, 0.157)
    k.box(frame, brass, 0, 0, 0, 1.075, 1.315, 0.06)
    k.box(frame, office ? glass : '#f2d198', 0, 0, 0.04, 0.994, 1.238, 0.043)
    if (office) {
      for (const s of [-1, 1]) {
        k.box(frame, ivory, 0, 0.49 * s, 0.074, 0.819, 0.038, 0.027)
        k.box(frame, ivory, 0.39 * s, 0, 0.074, 0.046, 0.967, 0.027)
      }
      k.box(frame, ivory, 0.1 * (i - 1), 0.244, 0.076, 0.041, 0.469, 0.025)
      k.box(frame, ivory, 0.157, 0.012, 0.076, 0.466, 0.038, 0.025)
      k.box(frame, gold, -0.3, -0.193, 0.076, 0.167, 0.283, 0.038)
    } else if (i === 0) {
      for (let n = -2; n <= 2; n++)
        k.box(frame, n % 2 ? '#df6440' : glass, 0.172 * n, 0, 0.096, 0.151, 0.711, 0.035).rotation.z =
          n * 0.108
      k.disc(frame, gold, 0.03, 0.07, 0.13, 0.202, 0.029).rotation.x = Math.PI / 2
    } else if (i === 2) {
      fanlight(k, frame, glass, 0, -0.44, 0.094, 0.413, 0.378)
      for (const [tint, x, y, r] of [
        [timber, -0.061, 0.206, 0.297],
        ['#c8714a', 0.061, 0.1, 0.241],
      ] as const)
        k.disc(frame, tint, x, y, x > 0 ? 0.116 : 0.079, r, 0.022).rotation.x = Math.PI / 2
    } else {
      k.disc(frame, gold, 0.15, 0.242, 0.084, 0.211, 0.06).rotation.x = Math.PI / 2
      for (const s of [-1, 1])
        petal(
          k,
          frame,
          [glass, '#e05243', '#4d9664'][(tile + i + s) % 3],
          s * 0.19,
          -0.117,
          0.126,
          0.184,
          0.4,
          0.042,
        ).rotation.z = s * 0.371
    }
    const mark = group(parent, x, y + 0.325, -1.177)
    k.disc(mark, '#238155', 0, 0, 0, 0.28, 0.053).rotation.x = Math.PI / 2
    k.box(mark, ivory, -0.093, -0.042, 0.036, 0.153, 0.055, 0.022).rotation.z = -0.79
    k.box(mark, ivory, 0.045, 0.011, 0.036, 0.295, 0.055, 0.022).rotation.z = 0.87
    return mark
  })
  if (office) {
    k.box(root, timber, 0, 0.42, 0.2, 1.02, 0.841, 0.72)
    k.box(root, '#e1a85d', 0, 0.862, 0.2, 1.18, 0.092, 0.855)
    k.box(root, ivory, -0.183, 0.929, 0.347, 0.379, 0.029, 0.438).rotation.y = 0.21
    k.ring(root, gold, 0.189, 1.439, 0.277, 0.157, 0.31).rotation.x = 0
    k.box(root, gold, 0.189, 1.119, 0.277, 0.074, 0.392, 0.079)
    for (const y of [0.996, 1.093]) k.box(root, gold, 0.116, y, 0.277, 0.147, 0.055, 0.076)
  }
  return (_, picks) =>
    checks.forEach((check, i) => {
      check.visible = picks.includes(i)
    })
}

function stall(k: Kit, root: Parent, parent: Parent, trim: string): ReactToPlay {
  cabinet(k, root, trim, 1.193)
  for (let i = -2; i <= 2; i++) openingPanels(k, root, i * 2.3, trim, '#98d1c8')
  awning(k, root, 0, 4.25, -2.511, 6.48, '#cf4735', 15)
  const crates = ['#582854', '#ffac36', '#a4422c', '#f45626', '#94be45'].map((tint, i) => {
    const x = (i - 2) * 0.935
    const stall = group(root, x, 2.13, -1.4)
    k.box(stall, timber, 0, 0, 0, 0.87, 0.36, 0.59)
    for (const y of [-0.09, 0.07]) k.box(stall, bronze, 0, y, 0.301, 0.853, 0.121, 0.038)
    for (const s of [-1, 1]) k.box(stall, timber, 0.39 * s, -0.51, 0, 0.066, 0.871, 0.117)
    for (let n = -2; n <= 2; n++) {
      const y = 0.465 - 0.101 * Math.abs(n)
      k.rock(stall, tint, n * 0.143, y, 0, 0.168, 0.212, 0.214)
      petal(k, stall, '#447233', n * 0.143, y + 0.166, 0, 0.048, 0.143, 0.05).rotation.z = n * 0.32
    }
    return k.box(parent, brass, x, 1.89, -1.093, 0.873, 0.09, 0.111)
  })
  return (_, picks) =>
    crates.forEach((crate, i) => {
      crate.visible = picks.includes(i)
    })
}

function terminal(k: Kit, root: Parent, parent: Parent, train: boolean, lit: T.Material): ReactToPlay {
  const trim = train ? '#21484a' : glass
  for (let j = -6; j <= 6; j++) {
    const x = j * 2.31
    openingPanels(k, root, x, trim, '#81b9c5')
    k.box(root, trim, x, 3.49, -2.021, 2.32, 0.104, 0.225)
    k.box(root, trim, x + 1.13, 1.94, -2.082, 0.112, 3.936, 0.175)
    for (const side of [-1, 1])
      k.box(root, trim, x + 0.754 * side, 3.135, -2.016, 0.953, 0.072, 0.097).rotation.z = -side * 0.75
  }
  if (train) {
    k.box(root, '#9a2b2a', 0, 0.963, -1.685, 19, 1.819, 0.742)
    k.box(root, ivory, 0, 1.23, -1.303, 19, 0.928, 0.071)
    for (let i = -10; i <= 10; i++) k.box(root, '#305866', i * 0.91, 1.242, -1.254, 0.713, 0.732, 0.059)
    k.box(root, bronze, 0, 0.403, -1.238, 19, 0.091, 0.055)
    k.box(root, trim, 0, 1.913, -1.632, 19, 0.154, 0.943)
  } else cabinet(k, root, trim, 1.39)
  for (const side of [-1, 1]) {
    const bag = group(root, 2.16 * side, 0.36, -0.182)
    k.box(bag, side > 0 ? '#b75731' : '#396278', 0, 0, 0, 0.81, 0.684, 0.448)
    for (const s of [-1, 1]) k.box(bag, '#62281a', s * 0.21, 0, 0, 0.063, 0.695, 0.455)
    k.box(bag, bronze, 0, 0.381, 0, 0.274, 0.122, 0.106)
  }
  clockFace(k, root, 0, 3.429, -1.369, 0.465)
  k.box(root, bronze, 0, 2.027, -1.023, 1.536, 1.457, 0.146)
  k.box(root, '#1b3a43', 0, 2.027, -0.933, 1.426, 1.352, 0.058)
  const route = Array.from({ length: 9 }, (_, i) => {
    const x = ((i % 3) - 1) * 0.43,
      y = 2.454 - Math.floor(i / 3) * 0.429
    if (i % 3 < 2) k.box(root, bronze, x + 0.216, y, -0.87, 0.43, 0.038, 0.043)
    if (i < 6) k.box(root, bronze, x, y - 0.216, -0.87, 0.038, 0.43, 0.043)
    k.disc(root, '#8ea4a0', x, y, -0.847, 0.086, 0.056).rotation.x = Math.PI / 2
    const dot = new T.Mesh(
      k.geometry('stop', () => new T.CircleGeometry(0.111, 12)),
      lit,
    )
    dot.position.set(x, y, -0.783)
    parent.add(dot)
    return dot
  })
  return (game) => {
    if (game.kind === 'route')
      route.forEach((dot, i) => {
        dot.visible = game.path.includes(i)
      })
  }
}
