import * as T from 'three'
import type { Room } from '../../../shared/game'
import { places } from '../../../shared/manaus/map'
import { catalog } from '../../../shared/manaus/projects'
import { residentAt } from '../../../shared/manaus/residents'
import { awning, glass, gold, ivory, planter, timber } from '../../world/architecture'
import { group, kit, type Kit, type Parent } from '../../world/model'
import { sculpture } from './geometry'
import { booth } from './historic'

// Cada obra fica no lote de entrega do catálogo. Os recuos mantêm as entradas,
// o trajeto do peão e os jardins do cenário original livres.
const sites: Record<string, [number, number, number, number]> = {
  casarao: [3.42, -1.79, 0.25, 0.84],
  festival: [-1.56, 1.62, -0.1, 0.84],
  igarape: [-3.35, -0.05, 0.04, 0.95],
  janauari: [0, -3.62, 0, 0.94],
  horta: [3.92, 2.48, -0.13, 1.17],
  cozinha: [4.68, -0.95, 0, 0.74],
  frete: [-0.95, -1.82, -0.12, 0.89],
  oficina: [-1.15, -1.74, 0.06, 0.96],
}

const red = '#cd4931',
  teal = '#13776d',
  coal = '#27383f'

function planting(k: Kit, g: Parent, stage: number, trees: boolean) {
  for (const side of [-1, 1]) {
    const z = side * 0.32
    k.box(g, '#b76839', 0, 0.14, z, 2.27, 0.21, 0.54)
    k.box(g, '#674332', 0, 0.26, z, 2.13, 0.072, 0.43)
    if (stage < 2) continue
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.409
      k.rock(g, i % 2 ? '#89c842' : '#2c8b49', x, 0.38, z, 0.19, 0.18, 0.19)
      if (stage < 3) continue
      if (trees && side < 0 && !(i % 2)) {
        k.disc(g, timber, x, 0.72, z, 0.062, 0.97, 0.67, 7)
        k.rock(g, '#268247', x, 1.14, z, 0.44, 0.45, 0.44)
        k.rock(g, '#67b833', x - 0.07, 1.41, z, 0.35)
      } else {
        k.rock(g, trees ? '#b8d940' : i % 2 ? red : gold, x, 0.51, z + 0.05, 0.106)
      }
    }
  }
}

function bicycle(k: Kit, g: Parent) {
  for (const s of [-1, 1]) {
    k.ring(g, coal, s * 0.48, 0.32, 0, 0.254, 0.14).rotation.x = 0
    k.line(g, gold, [s * 0.48, 0.32, 0], [0, 0.32, 0], 0.029)
    k.line(g, gold, [s * 0.48, 0.32, 0], [s * 0.3, 0.69, 0], 0.031)
    k.line(g, gold, [s * 0.3, 0.69, 0], [0, 0.32, 0], 0.026)
  }
  k.box(g, gold, 0, 0.69, 0, 0.63, 0.056, 0.063)
  k.box(g, coal, -0.3, 0.756, 0, 0.24, 0.085, 0.11)
  k.line(g, coal, [0.3, 0.66, 0], [0.37, 0.9, 0], 0.034)
  k.box(g, coal, 0.37, 0.9, 0, 0.13, 0.056, 0.39)
}

function cargo(k: Kit, g: Parent, stage: number) {
  k.box(g, '#c98f57', 0, 0.19, 0, 2.19, 0.13, 0.88)
  if (stage >= 2) {
    for (let i = 0; i < 3; i++) {
      k.box(g, [red, gold, teal][i], -0.83 + i * 0.47, 0.55, 0, 0.42, 0.61, 0.82)
      k.box(g, ivory, -0.83 + i * 0.47, 0.565, 0, 0.061, 0.61, 0.846)
    }
  }
  if (stage < 3) return
  k.box(g, teal, 0.77, 0.67, 0, 0.66, 0.92, 0.89)
  k.box(g, '#84c7cc', 0.8, 0.84, 0, 0.68, 0.37, 0.921)
  k.box(g, ivory, 0.76, 1.16, 0, 0.78, 0.12, 0.97)
  for (const s of [-1, 1]) {
    for (const x of [-0.72, 0.74]) {
      k.disc(g, coal, x, 0.23, s * 0.42, 0.18, 0.12, 1, 10).rotation.x = Math.PI / 2
      k.disc(g, ivory, x, 0.23, s * 0.48, 0.087, 0.039, 1, 10).rotation.x = Math.PI / 2
    }
  }
}

function project(k: Kit, root: Parent, id: string, tile: number, stage: number, recognized: boolean) {
  const site = sites[id]
  if (!site || !stage) return
  const [dx, dz, yaw, size] = site,
    p = places[tile]
  const g = group(root, p.x + dx, 0, p.z + dz, size, yaw)
  const channel = id === 'janauari'
  k.box(g, channel ? timber : '#d8ad78', 0, -0.016, 0, 2.48, 0.151, 1.38)
  if (id === 'horta' || id === 'igarape') planting(k, g, stage, id === 'igarape')
  else if (channel) {
    for (const s of [-1, 1]) k.disc(g, timber, s * 0.83, 0.41, 0, 0.071, 1.07, 1, 8)
    if (stage >= 2) {
      for (const [x, z] of [
        [-1.97, 0.25],
        [-1.71, 1.86],
        [-0.53, 3.36],
        [1.21, 3.75],
      ]) {
        const buoy = group(root, p.x + x, -0.07, p.z + z)
        k.disc(buoy, red, 0, 0.106, 0, 0.21, 0.22, 0.81, 9)
        k.disc(buoy, ivory, 0, 0.26, 0, 0.16, 0.11, 0.61, 9)
        k.disc(buoy, red, 0, 0.37, 0, 0.11, 0.13, 0.41, 9)
      }
    }
    if (stage >= 3) {
      k.box(g, teal, 0, 0.87, 0, 2.02, 0.95, 0.14)
      k.box(g, ivory, 0, 0.87, 0.08, 1.82, 0.8, 0.035)
      for (const s of [-1, 1])
        k.box(g, '#379bc0', s * 0.4, 0.86, 0.12, 0.96, 0.19, 0.055).rotation.z = s * 0.46
    }
  } else if (id === 'frete') cargo(k, g, stage)
  else if (id === 'festival') {
    for (const s of [-1, 1]) {
      k.disc(g, timber, s * 1.1, 0.87, -0.43, 0.054, 1.72, 1, 7)
      if (stage >= 2) booth(k, group(g, s * 0.61, 0.062, 0.08, 0.77), s > 0 ? red : teal, gold)
    }
    if (stage >= 3)
      for (let i = -4; i <= 4; i++) {
        const y = 1.48 + i * i * 0.014
        k.box(g, timber, i * 0.25, y, -0.43, 0.27, 0.04, 0.035).rotation.z = i * 0.11
        k.disc(g, [red, gold, teal][(i + 4) % 3], i * 0.25, y - 0.116, -0.43, 0.02, 0.24, 6.3, 4)
      }
  } else {
    const cafe = id === 'casarao',
      shop = id === 'oficina'
    const paint = cafe ? '#bb3448' : shop ? teal : '#e97a1f'
    for (const s of [-1, 1]) k.box(g, timber, s * 1.01, 0.73, -0.39, 0.093, 1.46, 0.093)
    if (stage >= 2) {
      k.box(g, paint, 0, 0.32, -0.22, 1.92, 0.52, 0.43)
      k.box(g, ivory, 0, 0.61, -0.22, 2.04, 0.084, 0.55)
      awning(k, g, 0, 1.47, -0.42, 2.36, paint)
    }
    if (stage >= 3) {
      if (shop) bicycle(k, group(g, 0, 0.071, 0.38))
      else if (cafe) {
        planter(k, g, -0.57, 0.08, 0.29, 0.83, red)
        k.disc(g, coal, 0.51, 0.62, 0.34, 0.029, 1.1, 1, 7)
        k.rock(g, glass, 0.51, 1.14, 0.34, 0.107)
        for (const s of [-1, 1]) k.rock(g, gold, s * 0.9, 1.13, 0.07, 0.107)
      } else {
        k.disc(g, coal, -0.47, 0.81, -0.13, 0.289, 0.317)
        k.disc(g, ivory, -0.47, 0.98, -0.13, 0.32, 0.047)
        k.rock(g, timber, -0.47, 1.051, -0.13, 0.064)
        for (const x of [0.17, 0.52, 0.87]) k.disc(g, ivory, x, 0.73, -0.13, 0.125, 0.15, 1.37, 9)
      }
    }
  }
  if (recognized) {
    // O selo de latão só é instalado depois do reconhecimento no fechamento.
    k.box(g, timber, 1.08, 0.61, 0.54, 0.078, 1.19, 0.086)
    k.disc(g, gold, 1.08, 1.27, 0.53, 0.25, 0.078, 1, 8).rotation.x = Math.PI / 2
    k.disc(g, teal, 1.08, 1.27, 0.586, 0.176, 0.045, 1, 8).rotation.x = Math.PI / 2
    k.box(g, ivory, 1.08, 1.27, 0.615, 0.119, 0.119, 0.042).rotation.z = Math.PI / 4
  }
}

// Local de conversa em relação ao ponto de chegada. Há espaço reservado
// para os demais jogadores dos dois lados do peão, inclusive no Largo.
const positions: [number, number][] = [
  [1.4, -3.2],
  [2.8, -2.1],
  [-3.2, 1.0],
  [1.0, -2.4],
  [3.4, -0.6],
  [-1.2, -2.2],
  [0, -3.6],
  [3, 2.2],
  [1.2, 1.8],
  [-3.2, 0.3],
  [1.4, 1.5],
  [-1.4, -2.8],
  [0, -1.92],
  [2.2, -3.21],
  [3.4, 0.3],
  [-3.2, -1.6],
  [-3.4, -1.3],
  [0.86, -2.07],
  [3.2, -0.9],
  [-1.2, -1.8],
  [3.2, -1.3],
  [-1.4, 2.3],
  [-1.4, 1.7],
  [3.2, -1.0],
  [-3.4, -0.7],
  [1.4, -2.6],
  [-3.2, -1.7],
  [-1.37, -1.09],
  [1.4, 1.5],
  [3.4, -0.3],
  [-1.4, 1.7],
  [-1.4, -2.3],
  [-1.8, -2.9],
  [-1.6, 1.9],
  [1.0, -2.0],
  [-1.4, -2.1],
  [-3.2, 0.3],
  [1.6, 1.7],
  [-2.6, -2.5],
  [-3.4, -0.3],
  [2.8, 1.7],
  [0.35, -3.52],
  [-1.4, -2.3],
  [-3, 0.9],
  [2.4, 3.0],
  [-2.8, 1.3],
]

// A ferramenta e o figurino acompanham o ofício de cada morador.
function keepsake(k: Kit, body: Parent, tile: number, coat: string, plants: boolean) {
  const { box, disc, rock } = k
  const item = group(body, -0.32, 0.52, 0.287, 1, positions[tile][0] > 0 ? 0.39 : -0.31)
  if (tile === 0) {
    // A gravura da Lídia acompanha as ondas do calçamento.
    box(item, ivory, 0, 0, 0, 0.396, 0.451, 0.046)
    for (const y of [-0.09, 0.03, 0.15])
      for (const s of [-1, 1])
        box(item, coal, s * 0.083, y, 0.031, 0.169, 0.039, 0.018).rotation.z = s * 0.254
  } else if (plants) {
    disc(item, '#b95335', 0, 0.064, 0, 0.101, 0.203, 1.28, 9)
    for (const s of [-1, 1])
      rock(item, '#7bc336', s * 0.074, 0.24, 0, 0.092, 0.179, 0.062).rotation.z = -s * 0.59
  } else if (tile === 8 || tile === 44) {
    item.rotation.z = 0.44
    const steel = '#9eb4bc'
    box(item, steel, 0, 0.06, 0, 0.086, 0.51, 0.08)
    box(item, steel, 0, 0.27, 0, 0.214, 0.08, 0.08)
    for (const s of [-1, 1]) box(item, steel, s * 0.093, 0.33, 0, 0.073, 0.17, 0.08)
  } else if (tile === 7 || tile === 16) {
    disc(item, timber, 0, 0.16, 0, 0.025, 0.8, 1, 6)
    for (let i = 0; i < 3; i++)
      box(item, [red, ivory, coat][i], -0.181, 0.48 - i * 0.083, 0, 0.361, 0.088, 0.048)
  } else if (tile === 13 || tile === 42) {
    box(item, coal, 0, 0.03, 0, 0.382, 0.24, 0.18)
    box(item, ivory, 0, 0.147, 0, 0.151, 0.084, 0.14)
    disc(item, glass, 0, 0.03, 0.118, 0.104, 0.111, 1, 10).rotation.x = Math.PI / 2
    disc(item, '#73c9d5', 0, 0.03, 0.18, 0.071, 0.019, 1, 10).rotation.x = Math.PI / 2
  } else if (tile === 4 || tile === 32 || tile === 1) {
    disc(item, '#b5782c', 0, 0.057, 0, 0.163, 0.204, 1.32, 12)
    for (const s of [-1, 0, 1]) rock(item, [red, gold, teal][s + 1], s * 0.101, s ? 0.2 : 0.25, 0, 0.094)
  } else if (tile === 22 || tile === 27) {
    disc(item, ivory, 0, 0.1, 0, 0.113, 0.213, 1.14, 12)
    disc(item, timber, 0, 0.21, 0, 0.109, 0.02, 1, 12)
    k.ring(item, ivory, -0.131, 0.1, 0, 0.065, 0.28).rotation.x = 0
  } else if ([19, 20, 21, 26, 29, 30, 43].includes(tile)) {
    box(item, '#c98c47', 0, 0.056, 0, 0.358, 0.329, 0.3)
    box(item, ivory, 0, 0.056, 0, 0.065, 0.338, 0.309)
  } else if ([2, 37, 39].includes(tile)) {
    item.rotation.z = 0.27
    disc(item, coal, 0, 0.054, 0, 0.039, 0.439, 1, 8)
    rock(item, glass, 0, 0.266, 0, 0.112)
  } else {
    item.rotation.z = 0.15
    box(item, timber, 0, 0, 0, 0.274, 0.357, 0.069)
    box(item, ivory, 0, 0.02, 0.036, 0.214, 0.243, 0.021)
  }
}

function neighbor(k: Kit, material: T.Material, tile: number) {
  const person = residentAt(tile)
  const p = places[tile],
    [dx, dz] = positions[tile]
  const water = p.key === 'encontro' || p.key === 'botos' || p.key === 'catalao'
  const coat = ['#de6539', '#1378ac', '#f29c22', '#33884c', '#77589d', '#cb4666'][person.avatar]
  const skin = ['#ae6342', '#d99567', '#85432d', '#efb986'][tile % 4]
  const hair = ['#432a23', '#2a2026', '#4a302d', '#2e2120'][tile % 4]
  const earth = [9, 10, 15, 31, 34, 38].includes(tile)
  const artist = tile === 0
  const { box, disc, rock, line } = k
  const root = new T.Group()
  root.name = person.name
  const base = water ? -0.15 : p.key === 'igapo' ? 0.055 : 0
  root.position.set(p.x + dx, base, p.z + dz)
  root.rotation.y = dx > 0 ? -0.53 : 0.49
  const torso = new T.Group(),
    face = new T.Group(),
    arm = new T.Group()
  if (water) {
    k.bulb(torso, '#a95732', 0, -0.04, 0, 0.51, 0.24, 1.39)
    k.bulb(torso, ivory, 0, 0.019, 0, 0.49, 0.21, 1.34)
    k.bulb(torso, timber, 0, 0.072, 0, 0.42, 0.176, 1.19)
    line(torso, timber, [-0.5, -0.22, 0.88], [-0.31, 0.68, -0.36], 0.035)
  }
  const offset = water ? 0.21 : 0
  const body = group(torso, 0, offset, 0)
  for (const s of [-1, 1]) {
    box(body, glass, s * 0.106, 0.215, 0, 0.157, 0.39, 0.16)
    rock(body, timber, s * 0.106, 0.067, 0.04, 0.099, 0.082, 0.164)
  }
  disc(body, coat, 0, 0.584, 0, 0.262, 0.494, 0.91, 10)
  box(body, ivory, 0, 0.59, 0.209, 0.32, 0.398, 0.076)
  box(body, artist ? red : coat, 0, 0.504, 0.251, 0.213, 0.114, 0.027)
  disc(body, skin, 0, 0.851, 0, 0.104, 0.205)
  line(body, coat, [-0.197, 0.759, 0], [-0.301, 0.51, 0.12], 0.091)
  rock(body, skin, -0.313, 0.51, 0.172, 0.081)
  keepsake(k, body, tile, coat, earth)
  k.bulb(face, skin, 0, 0, 0, 0.323, 0.324, 0.294)
  k.bulb(face, hair, 0, 0.138, -0.069, 0.349, 0.263, 0.294)
  for (const s of [-1, 1]) {
    rock(face, skin, s * 0.301, -0.016, 0, 0.064, 0.075, 0.062)
    rock(face, coal, s * 0.117, -0.016, 0.274, 0.029, 0.046, 0.023)
    line(face, hair, [s * 0.049, -0.133, 0.262], [0, -0.151, 0.262], 0.012)
  }
  if (artist) {
    k.bulb(face, coat, 0.041, 0.299, 0, 0.384, 0.122, 0.352).rotation.z = 0.16
    rock(face, red, 0.064, 0.403, 0, 0.057)
  } else if (tile === 27) {
    disc(face, ivory, 0, 0.277, 0, 0.322, 0.182, 1, 12)
    for (const i of [-1, 0, 1]) rock(face, ivory, i * 0.181, 0.403, 0, 0.203, 0.181, 0.292)
  } else if (earth || water) {
    disc(face, earth ? '#ecc271' : ivory, 0, 0.247, 0, 0.478, 0.056)
    disc(face, earth ? '#d79746' : coat, 0, 0.324, 0, 0.282, 0.198, 0.86)
    disc(face, teal, 0, 0.295, 0, 0.295, 0.068)
  } else if (person.avatar % 2) {
    rock(face, hair, -0.068, 0.349, -0.15, 0.192)
    disc(face, coat, 0, 0.211, 0, 0.326, 0.067)
  } else {
    disc(face, coat, 0, 0.269, 0, 0.317, 0.128, 0.82)
    k.rock(face, coat, 0, 0.214, 0.254, 0.284, 0.039, 0.174)
  }
  line(arm, coat, [0, 0, 0], [0.097, -0.235, 0.022], 0.093)
  line(arm, skin, [0.097, -0.235, 0.022], [0.123, -0.342, 0.105], 0.061)
  rock(arm, skin, 0.123, -0.342, 0.105, 0.08)
  const mesh = (piece: T.Group) => new T.Mesh(sculpture(piece), material)
  const bodyMesh = mesh(torso),
    head = mesh(face),
    hand = mesh(arm)
  head.position.set(0, offset + 1.147, 0.02)
  hand.position.set(0.201, offset + 0.721, 0)
  root.add(bodyMesh, head, hand)
  let start: number | undefined
  return {
    root,
    update(time: number, reduced: boolean) {
      start ??= time
      const t = reduced ? 0 : time - start
      const wave = Math.sin(Math.PI * Math.min(1, (t % 8) / 1.69)) ** 2
      hand.rotation.z = wave * (2.02 + Math.sin(t * 14) * 0.22)
      hand.rotation.x = -0.19 * wave
      head.rotation.x = Math.sin(t * 3.4) * 0.045 + wave * Math.sin(t * 7.4) * 0.14
      head.rotation.y = Math.sin(t * 1.3) * 0.117
      if (water) {
        root.position.y = base + Math.sin(t * 2.62) * 0.024
        root.rotation.z = Math.sin(t * 1.83) * 0.034
      }
    },
    dispose() {
      root.removeFromParent()
      for (const part of [bodyMesh, head, hand]) part.geometry.dispose()
    },
  }
}

export function buildLegacy(scene: T.Scene) {
  const layer = group(scene),
    k = kit()
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  let current: ReturnType<typeof neighbor> | undefined
  let location: number | undefined
  let works: T.Mesh | undefined
  let previous = ''
  function sync(room: Room, id: string) {
    const tile = room.players.find((player) => player.id === id)?.pos
    if (tile !== location) {
      current?.dispose()
      location = tile
      current = tile === undefined ? undefined : neighbor(k, material, tile)
      if (current) layer.add(current.root)
    }
    // Mais de um jogador pode assumir o mesmo projeto. O espaço coletivo
    // exibe o avanço mais distante, sem sobrepor cópias da mesma obra.
    const progress = catalog.map((blueprint) => {
      const states = room.manaus?.projects.filter((p) => p.id === blueprint.id) ?? []
      const stage = Math.max(0, ...states.map((p) => p.stage))
      return { blueprint, stage, recognized: states.some((p) => p.recognized !== undefined) }
    })
    const key = progress.map((p) => p.stage * 2 + Number(p.recognized)).join(',')
    if (key === previous) return
    previous = key
    works?.removeFromParent()
    works?.geometry.dispose()
    works = undefined
    const pieces = new T.Group()
    for (const { blueprint, stage, recognized } of progress)
      project(k, pieces, blueprint.id, blueprint.tile, stage, recognized)
    if (!pieces.children.length) return
    works = new T.Mesh(sculpture(pieces), material)
    layer.add(works)
  }
  return {
    sync,
    update(time: number, reduced: boolean, indoor: boolean) {
      layer.visible = !indoor
      if (!indoor) current?.update(time, reduced)
    },
    dispose() {
      layer.removeFromParent()
      current?.dispose()
      works?.geometry.dispose()
      material.dispose()
      k.dispose()
    },
  }
}
