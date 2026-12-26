import * as T from 'three'
import { group, type Kit, type Parent, type PosePart } from './model'
import { addresses, doorsteps } from './streets'
import { residents } from '../../shared/neighborhood'
const color = ['#df634b', '#43aba1', '#ffbc42', '#6987c9', '#fff0bb', '#2c9473']
const cream = '#fff0ce',
  teal = '#10515a',
  wood = '#743323',
  ochre = '#ffb82a'

const residentScale = (tile: number) => 0.95 + (tile % 3) * 0.025
const streetScale = 0.88
const neck = 1.035

// O mesmo morador ocupa a calçada e recebe as visitas no interior. O eixo +Z aponta para a frente.
function personModel(k: Kit, parent: Parent, tile: number) {
  const { box: b, disc: d, rock: r, line: l } = k
  const detail = k.geometry('small', () => new T.SphereGeometry(1, 8, 6))
  const o = (p: Parent, color: string, x: number, y: number, z: number, w: number, h = w, depth = w) =>
    w < 0.2 ? k.part(p, detail, color, x, y, z, w, h, depth) : k.bulb(p, color, x, y, z, w, h, depth)
  const kind = residents[tile][2],
    merchant = kind === 'market' || kind === 'square'
  const short = [1, 3, 5, 9, 11, 13, 15, 17, 18, 20, 22, 24, 26, 27, 29, 32, 34].includes(tile)
  const curls = [2, 5, 6, 7, 16, 18, 22, 27, 30, 35].includes(tile)
  const f = group(parent, 0, 0, 0, residentScale(tile))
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
  const head = group(f)
  head.userData.joint = true
  o(head, skin, 0, 1.32, 0.011, 0.339, 0.352, 0.335)
  o(head, hair, 0, 1.45, -0.07, 0.387, 0.39, 0.37)
  if (!merchant && curls) {
    for (let j = 0; j < 10; j++)
      r(
        head,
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
      o(head, hair, 0.08, 1.856, -0.091, 0.217)
      d(head, ochre, 0.08, 1.718, -0.091, 0.181, 0.09)
    }
  } else if (!merchant) {
    o(head, hair, 0.077, 1.613, 0.151, 0.304, 0.144, 0.173).rotation.z = -0.26
    if (!short) {
      o(head, hair, -0.217, 1.273, -0.185, 0.182, 0.384, 0.227)
      o(head, hair, 0.217, 1.273, -0.185, 0.182, 0.384, 0.227)
    }
  } else {
    const brim = tile % 3 === 0 ? ochre : color[tile % 6]
    d(head, brim, 0, 1.61, 0, 0.508, 0.07)
    d(head, brim, 0, 1.7, 0, 0.345, 0.19, 0.84)
    d(head, tile % 2 ? cream : '#d84924', 0, 1.66, 0, 0.351, 0.058)
  }
  if (tile % 3 === 1) {
    for (const s of [-1, 1]) {
      for (let j = 0; j < 10; j++) {
        const at = (q: number): [number, number, number] => [
          0.125 * s + 0.103 * Math.sin((q * Math.PI) / 5),
          1.335 + 0.083 * Math.cos((q * Math.PI) / 5),
          0.35,
        ]
        l(head, teal, at(j), at(j + 1), 0.012)
      }
    }
    b(head, teal, 0, 1.34, 0.35, 0.049, 0.018, 0.012)
  }
  for (const s of [-1, 1]) {
    o(head, skin, 0.32 * s, 1.322, 0, 0.082, 0.1, 0.07)
    if (!short) o(head, ochre, 0.34 * s, 1.225, 0.06, 0.04, 0.058, 0.041)
    if (short && tile % 2 === 0)
      o(head, hair, 0.07 * s, 1.256, 0.341, 0.091, 0.032, 0.025).rotation.z = -0.21 * s
    o(head, hair, 0.121 * s, 1.333, 0.316, 0.031, 0.048, 0.029)
    o(head, cream, 0.12 * s - 0.007, 1.349, 0.338, 0.012)
    l(f, cloth, [s * 0.194, 0.917, 0], [s * 0.352, 0.752, 0.09], 0.121, 0.84)
    l(f, skin, [s * 0.35, 0.75, 0.09], [s * 0.167, 0.718 + 0.12 * s, 0.362], 0.074)
    o(f, skin, s * 0.176, 0.726 + 0.12 * s, 0.35, 0.092)
  }
  o(head, hair, 0, 1.225, 0.323, 0.076, 0.037, 0.024)
  o(head, skin, 0, 1.247, 0.333, 0.092, 0.042, 0.026)
  if (kind === 'sums') {
    const book = group(f, 0, 0.73, 0.36)
    book.rotation.z = 0.37
    b(book, teal, 0, 0, 0, 0.316, 0.398, 0.071)
    b(book, cream, 0, 0, 0.033, 0.275, 0.348, 0.014)
    for (let j = 0; j < 3; j++) b(book, color[(tile + j) % 6], 0, 0.091 - j * 0.09, 0.042, 0.191, 0.034, 0.01)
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
  head.position.y = neck
  for (const part of head.children) part.position.y -= neck
  return { body: f, head }
}

export function resident(k: Kit, parent: Parent, tile: number) {
  const { body, head } = personModel(k, parent, tile)
  body.remove(head)
  k.batch(body, false)
  k.batch(head, false)
  body.add(head)
  return { body, head }
}

export function neighbors(k: Kit, scene: Parent) {
  const { disc: d } = k
  const all = group(scene)
  for (const [tile, site] of doorsteps.entries()) {
    const person = group(all, site.x, site.y, site.z, 1, addresses[tile].yaw)
    person.userData.tile = tile
    d(person, '#ba8760', 0, -0.66, 0, 0.538, 1.345, 1, 18)
    d(person, cream, 0, 0.014, 0, 0.535, 0.031, 1, 18)
    d(person, '#b39670', 0, 0.032, 0, 0.31, 0.012, 1, 18)
    const { body } = personModel(k, person, tile)
    body.scale.multiplyScalar(streetScale)
    body.position.y = 0.042
  }
  const joints: PosePart[] = []
  k.batch(all, true, false, 21, joints)
  const pose = new T.Matrix4(),
    local = new T.Matrix4(),
    tilt = new T.Matrix4()
  let last = -1
  // O pescoço é o pivô. O corpo, os pés e o objeto nas mãos não saem do lugar.
  return (tile: number, visitor: T.Vector3, progress: number) => {
    if (tile === -1 && last === -1) return
    if (tile >= 0) {
      const p = doorsteps[tile],
        a = addresses[tile].yaw
      const y = p.y + 0.042 + neck * residentScale(tile) * streetScale
      const angle = Math.atan2(visitor.x - p.x, visitor.z - p.z) - a
      const look = T.MathUtils.clamp(Math.atan2(Math.sin(angle), Math.cos(angle)), -0.62, 0.62)
      const turn = T.MathUtils.smoothstep(progress, 0, 0.64)
      const nod = 0.13 * Math.sin(Math.PI * progress * 3) * Math.sin(Math.PI * progress)
      pose
        .makeTranslation(p.x, y, p.z)
        .multiply(local.makeRotationY(a + look * turn))
        .multiply(tilt.makeRotationX(nod + 0.04 * turn))
        .multiply(local.makeRotationY(-a))
        .multiply(local.makeTranslation(-p.x, -y, -p.z))
    }
    for (const apply of joints) apply(tile, pose)
    last = tile
  }
}
