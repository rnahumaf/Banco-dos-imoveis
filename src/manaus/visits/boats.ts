import * as T from 'three'
import { group, pos, type Kit, type Parent, type Point } from '../../world/model'
import { triangles } from '../art/geometry'
import type { Models } from './models'

const cream = '#fff4ce',
  keel = '#18445b',
  teak = '#b0673f',
  orange = '#fb5d31'

// Meias-bocas, posição longitudinal e elevação da borda. A proa aponta para +Z.
function hull(color: string) {
  const sections = [
    [0.47, -1.46, 0.04],
    [0.62, -1.16, 0.02],
    [0.66, 0.54, 0],
    [0.55, 1.1, 0.055],
    [0.29, 1.48, 0.12],
    [0.035, 1.75, 0.18],
  ]
  const outline = [...sections.map(([x, z, y]) => [-x, z, y]), ...sections.reverse()]
  const ring = (width: number, height: number): Point[] =>
    outline.map(([x, z, y]) => [x * width, height + y, z * (0.74 + 0.26 * width)])
  const shape = triangles()
  let lower = ring(0.64, -0.24)
  for (const [tint, w, h] of [
    [keel, 0.91, 0.05],
    [color, 0.98, 0.19],
    [cream, 1, 0.24],
    [color, 1, 0.28],
    [cream, 0.87, 0.28],
    [teak, 0.84, 0.2],
  ] as const) {
    const upper = ring(w, h)
    for (let i = 0; i < outline.length; i++) {
      const j = (i + 1) % outline.length
      shape.face(tint, lower[i], lower[j], upper[j])
      shape.face(tint, lower[i], upper[j], upper[i])
    }
    lower = upper
  }
  lower.forEach((p, i) => shape.face('#dfaa66', [0, 0.2, 0], p, lower[(i + 1) % lower.length]))
  return shape.finish()
}

function decks(k: Kit, g: Parent, accent: string) {
  const { box, line, ring } = k
  const blue = '#164e87', white = '#fffcef'
  for (const [level, y] of [0.31, 0.85].entries()) {
    const deck = group(g, 0, y, level ? -0.12 : 0)
    box(deck, white, 0, 0.053, -0.11, 1.24, 0.138, 2.55)
    box(deck, blue, 0, 0.11, -0.11, 1.253, 0.051, 2.57)
    box(deck, '#235263', 0, 0.311, -0.18, 0.827, 0.398, 2.13)
    box(deck, white, 0, 0.285, 0.94, 0.943, 0.431, 0.235)
    for (let j = -1; j <= 1; j++)
      box(deck, '#1d4969', j * 0.27, 0.354, 1.069, 0.218, 0.191, 0.02)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        const z = i * 0.34 - 1.286
        box(deck, white, s * 0.59, 0.297, z, 0.029, 0.538, 0.037)
        box(deck, i % 2 ? '#aa382c' : '#d75732', s * 0.437, 0.315, z, 0.05, 0.374, 0.088)
      }
      for (const h of [0.186, 0.24])
        box(deck, h < 0.2 ? white : accent, s * 0.611, h, -0.09, 0.027, 0.019, 2.56)
      if (!level) {
        for (const z of [-1.03, -0.11, 0.83])
          ring(deck, orange, s * 0.636, 0.19, z, 0.106, 0.24).rotation.set(0, Math.PI / 2, 0)
      }
    }
    box(deck, white, 0, 0.522, -0.11, 1.346, 0.079, 2.705)
    box(deck, blue, 0, 0.493, -0.11, 1.35, 0.033, 2.71)
  }
  box(g, '#e6e2d2', 0, 1.43, -0.61, 0.62, 0.102, 0.94)
  for (let i = 0; i < 4; i++)
    box(g, '#4772a1', 0, 1.486, -0.898 + 0.186 * i, 0.52, 0.021, 0.156)
  line(g, blue, [0, 1.41, 0.57], [0, 1.91, 0.57], 0.022)
  line(g, blue, [-0.24, 1.72, 0.57], [0.24, 1.72, 0.57], 0.021)
  box(g, accent, 0, 1.827, 0.427, 0.024, 0.116, 0.305)
  for (const x of [-0.24, 0.24]) k.rock(g, orange, x, 1.757, 0.57, 0.034)
}

function boat({ k, piece }: Models, color: string, service: 'jogador' | 'passeio' | 'recreio') {
  const root = new T.Group()
  const passenger = service === 'recreio'
  const player = service === 'jogador'
  const model = piece(service + color, (g) => {
    const { box, line, disc, ring } = k
    const paint = passenger ? '#fffcef' : color
    k.part(g, k.geometry('hull' + paint, () => hull(paint)), '#ffffff', 0, 0, 0)
    if (passenger) return decks(k, g, color)
    for (let i = -4; i <= 4; i++) box(g, teak, 0, 0.215, i * 0.22, 0.94, 0.014, 0.018)
    for (const z of [-0.74, 0, 0.72]) box(g, '#995034', 0, 0.25, z, 1.04, 0.06, 0.25)
    // Motor de popa, banco de proa e boia.
    box(g, keel, 0, 0.13, -1.55, 0.26, 0.52, 0.18)
    box(g, '#355973', 0, 0.39, -1.56, 0.32, 0.22, 0.35)
    box(g, cream, 0, 0.45, -1.56, 0.33, 0.044, 0.36)
    ring(g, orange, 0, 0.31, 1.12, 0.207, 0.24)
    for (const j of [-1, 1]) {
      for (const x of [-0.54, 0.54]) {
        const z = j === -1 ? -1.04 : player ? -0.53 : 0.6
        line(g, cream, [x, 0.25, z], [x, 1.07, z], 0.029)
      }
      box(g, cream, 0, 0.312, 1.12 + 0.205 * j, 0.09, 0.103, 0.1)
      // Defensas de borracha presas às amuradas.
      for (const z of [-0.8, 0.4])
        ring(g, '#263545', j * 0.65, 0.19, z, 0.11, 0.33).rotation.set(0, Math.PI / 2, 0)
    }
    if (!player) {
      const pilot = group(g, 0.21, 0.29, 0.69)
      disc(pilot, orange, 0, 0.16, 0, 0.134, 0.31, 0.86, 8)
      k.rock(pilot, '#99513a', 0, 0.39, 0, 0.127)
      disc(pilot, '#fac168', 0, 0.479, 0, 0.174, 0.031, 1, 12)
      disc(pilot, '#e7ae59', 0, 0.509, 0, 0.109, 0.077, 0.84, 12)
    }
    const canopy = player ? -0.821 : -0.217
    for (let i = -3; i <= 3; i++) {
      const y = 1.136 - 0.009 * i ** 2
      box(g, i % 2 ? color : cream, i * 0.178, y, canopy, 0.188, 0.067, player ? 0.83 : 2.12)
        .rotation.z = -i * 0.095
    }
  })
  root.add(model)
  return root
}

// Os dois braços da esteira seguem o caminho já percorrido, inclusive nas curvas.
function wake(parent: T.Group, vessel: T.Group, material: T.Material) {
  const count = 18
  const history = Array.from({ length: count }, () => new T.Vector3())
  const geo = new T.BufferGeometry()
  const points = new T.BufferAttribute(new Float32Array(count * 4 * 3), 3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', points)
  const indices: number[] = []
  for (let i = 0; i < count - 1; i++) {
    for (const j of [i * 4, i * 4 + 2]) indices.push(j, j + 1, j + 4, j + 1, j + 5, j + 4)
  }
  geo.setIndex(indices)
  const mesh = new T.Mesh(geo, material)
  mesh.frustumCulled = false
  mesh.visible = false
  parent.add(mesh)
  let length = 0, last = 0
  const stern = new T.Vector3()
  return {
    update(t: number) {
      if (!vessel.visible || !vessel.parent) {
        length = 0
        mesh.visible = false
        return
      }
      stern.set(0, 0, -0.98).applyQuaternion(vessel.quaternion).multiplyScalar(vessel.scale.z)
      stern.add(vessel.position)
      const dist = stern.distanceTo(history[0])
      if (dist > 3) length = 0
      if (!length || dist > 0.205) {
        const next = history.pop()!
        history.unshift(next.copy(stern))
        length = Math.min(count, length + 1)
        last = t
      }
      const strength = 1 - T.MathUtils.smoothstep(t - last, 0.24, 0.83)
      if (!strength) length = 1
      mesh.visible = length > 1
      geo.setDrawRange(0, (length - 1) * 12)
      if (!mesh.visible) return
      for (let i = 0; i < length; i++) {
        const a = i ? history[i] : stern
        const b = history[Math.max(0, i - 1)]
        const c = history[Math.min(length - 1, i + 1)]
        const heading = Math.atan2(b.x - c.x, b.z - c.z)
        const foam = (0.16 + 0.067 * Math.cos(t * 5 - i)) * (1 - i / (length - 1)) * strength
        for (let j = 0; j < 4; j++) {
          const width = (j < 2 ? -1 : 1) * (vessel.scale.x * 0.48 + i * 0.061 + (j % 2) * foam)
          points.setXYZ(i * 4 + j, a.x + Math.cos(heading) * width, -0.313, a.z - Math.sin(heading) * width)
        }
      }
      points.needsUpdate = true
    },
    dispose: () => geo.dispose(),
  }
}

export function fleet(set: Models, root: T.Group) {
  const foam = new T.MeshBasicMaterial({
    color: '#defcf6', transparent: true, opacity: 0.82, side: T.DoubleSide, depthWrite: false, forceSinglePass: true,
  })
  const wakes: ReturnType<typeof wake>[] = []
  const routes: ((t: number) => void)[] = []
  function line(
    color: string,
    path: [number, number][],
    phase: number,
    scale: number,
    service: 'passeio' | 'recreio',
  ) {
    const curve = new T.CatmullRomCurve3(path.map(([x, z]) => pos(x, -0.35, z)), true)
    const circuit = curve.getLength()
    const vessel = boat(set, color, service)
    vessel.scale.setScalar(scale)
    if (service === 'recreio') vessel.scale.multiply(pos(1.08, 0.9, 1.26))
    root.add(vessel)
    const trail = wake(root, vessel, foam)
    wakes.push(trail)
    const tangent = new T.Vector3()
    const navigate = (t: number) => {
      const u = T.MathUtils.euclideanModulo(phase + (t * 1.65) / circuit, 1)
      curve.getPointAt(u, vessel.position)
      curve.getTangentAt(u, tangent)
      const swell = t * 2.2 + phase * 18
      vessel.position.y += 0.025 * Math.sin(swell)
      vessel.rotation.set(0.026 * Math.cos(swell), Math.atan2(tangent.x, tangent.z), 0.034 * Math.sin(swell), 'YXZ')
    }
    // As embarcações já estão em viagem quando a cidade aparece.
    for (let i = 18; i > 0; i--) {
      navigate(-0.15 * i)
      trail.update(-0.15 * i)
    }
    routes.push(navigate)
    return vessel
  }
  const port: [number, number][] = [
    [-31, 29], [-23, 31], [-11, 38], [-3, 41], [12, 44], [6, 45.3], [-12, 43], [-30, 38],
  ]
  line('#f04d2d', port, 0.249, 1.27, 'recreio')
  line('#ee9218', port, 0.338, 1.11, 'recreio')
  line('#129c8d', port, 0.55, 0.89, 'passeio')
  line('#1e81c2', [[-67, -24], [-55, -13], [-45, -1], [-53, 5], [-68, -9]], 0.15, 1.2, 'recreio')
  const escort = line('#da4429', [[48, 20], [58.5, 11], [66, 6], [61, 13], [56, 24], [50, 32]], 0.2, 1, 'passeio')
  const visitors: T.Group[] = []
  return {
    makeBoat(color: string) {
      const vessel = boat(set, color, 'jogador')
      wakes.push(wake(root, vessel, foam))
      visitors.push(vessel)
      return vessel
    },
    update(time: number, onTour = false) {
      escort.visible = !onTour
      for (const route of routes) route(time)
      for (const trail of wakes) trail.update(time)
    },
    dispose() {
      for (const vessel of visitors) vessel.removeFromParent()
      for (const trail of wakes) trail.dispose()
      foam.dispose()
    },
  }
}
