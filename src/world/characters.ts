import { colors } from '../../shared/game'
import { group, white, rose, sun, deep, tau, type Kit, type Parent } from './model'
import { MathUtils, type Group } from 'three'

export type Gesture = 'wave' | 'celebrate' | 'loss' | 'throw' | 'nod'
type Pose = {
  dt: number
  time: number
  reduced: boolean
  yaw: number
  walking?: boolean
  stride?: number
  held?: boolean
  gesture?: Gesture
  progress?: number
}

// Curva de um gesto completo. Tanto a preparação quanto o retorno têm velocidade zero nas pontas.
const pulse = (t: number) => Math.sin(MathUtils.clamp(t, 0, 1) * Math.PI) ** 2

const fur = ['#c67c41', '#237fe6', '#ffb628', '#71c552', '#975e48', '#ff8da9']
const pale = ['#ffd093', '#ffdd72', '#ffedc2', '#dcf483', '#ffd497', '#ffe6da']
const ink = '#301e2a'
export function character(k: Kit, parent: Parent, species: number, accentColor = species) {
  const outer = group(parent),
    body = group(outer),
    head = group(body, 0, 1.02, 0.04)
  const { bulb, disc, ring } = k
  const coat = fur[species],
    belly = pale[species],
    accent = colors[accentColor]
  const bird = species === 1,
    cat = species === 2,
    turtle = species === 3,
    monkey = species === 4,
    boto = species === 5
  bulb(body, coat, 0, 0.48, 0, 0.395, 0.445, 0.34)
  bulb(body, belly, 0, 0.47, 0.133, 0.29, 0.34, 0.235)
  if (turtle) {
    bulb(body, '#016747', 0, 0.54, -0.19, 0.47, 0.47, 0.34)
    bulb(body, '#8fc641', 0, 0.56, -0.24, 0.395, 0.4, 0.33)
  }
  if (monkey) {
    const tail = ring(body, coat, 0.44, 0.62, -0.25, 0.26, 0.27)
    tail.rotation.set(0.2, 0.2, 0)
  }
  // Focinhos, bicos, orelhas e proporções diferentes para cada espécie.
  bulb(head, coat, 0, 0.025, 0, 0.51, boto ? 0.47 : 0.44, 0.45)
  if (bird) {
    for (let i = -1; i <= 1; i++)
      bulb(
        head,
        i ? '#27b7ff' : '#1260c8',
        i * 0.115,
        0.411,
        -0.11,
        0.087,
        0.18 - Math.abs(i) * 0.04,
        0.085,
      ).rotation.x = -0.7
    bulb(head, sun, 0, -0.06, 0.375, 0.34, 0.21, 0.134)
    bulb(head, ink, 0, -0.095, 0.518, 0.174, 0.173, 0.125)
    bulb(head, '#354055', 0, -0.05, 0.535, 0.171, 0.11, 0.125)
  } else {
    if (boto) {
      bulb(head, coat, 0, 0.325, -0.22, 0.085, 0.268, 0.124).rotation.x = -0.7
      bulb(head, belly, 0, -0.105, 0.378, 0.3, 0.172, 0.255)
      bulb(head, coat, 0, -0.069, 0.525, 0.165, 0.09, 0.24)
    } else if (turtle) {
      bulb(head, belly, 0, -0.102, 0.311, 0.374, 0.2, 0.19)
      for (const i of [-1, 1]) bulb(head, '#376b39', i * 0.06, -0.045, 0.497, 0.019, 0.017, 0.013)
    } else {
      for (const side of [-1, 1]) {
        const x = side * (monkey ? 0.487 : 0.325),
          y = monkey ? 0.02 : 0.34
        const r = monkey ? 0.227 : cat ? 0.164 : 0.126
        bulb(head, cat ? ink : coat, x, y, -0.055, r, r, 0.1)
        bulb(head, cat ? sun : '#eea276', x, y, 0.01, r * 0.66, r * 0.66, 0.055)
        if (monkey) bulb(head, belly, side * 0.153, 0.011, 0.262, 0.243, 0.287, 0.198)
        if (cat) {
          for (let i = 0; i < 3; i++)
            bulb(head, '#873c1c', side * (0.08 + i * 0.105), 0.345 - 0.04 * i, 0.262, 0.044, 0.054, 0.036)
          for (let i = 0; i < 2; i++)
            bulb(head, ink, side * 0.456, -0.04 - i * 0.09, 0.155, 0.04, 0.037, 0.036)
        }
      }
      bulb(head, belly, 0, -0.116, 0.365, cat ? 0.31 : 0.293, 0.195, 0.173)
      bulb(head, ink, 0, -0.049, 0.52, monkey ? 0.057 : 0.092, 0.059, 0.043)
      if (species === 0) {
        bulb(head, white, -0.046, -0.208, 0.508, 0.046, 0.057, 0.023)
        bulb(head, white, 0.046, -0.208, 0.508, 0.046, 0.057, 0.023)
      }
    }
    bulb(head, ink, 0, -0.158, boto ? 0.608 : turtle ? 0.49 : 0.525, 0.091, 0.038, 0.019)
    bulb(head, belly, 0, -0.134, boto ? 0.611 : turtle ? 0.494 : 0.532, 0.11, 0.038, 0.018)
  }
  const limbs: { arm: Group; foot: Group; side: number }[] = []
  const eyes = group(head, 0, 0.048, 0)
  for (const side of [-1, 1]) {
    const x = side * (bird ? 0.245 : 0.216)
    const z = monkey ? 0.441 : 0.397
    bulb(eyes, ink, x, 0, z, 0.052, 0.078, 0.042)
    bulb(eyes, '#ffffff', x - 0.015, 0.03, z + 0.033, 0.019, 0.026, 0.011)
    if (!bird) bulb(head, '#f68170', side * 0.31, -0.072, 0.334, 0.062, 0.034, 0.024)
    const foot = group(outer, side * 0.165, 0.282, 0),
      arm = group(body, side * 0.324, 0.617, 0)
    bulb(foot, bird ? sun : coat, 0, -0.028, -0.026, 0.118, 0.172, 0.139)
    bulb(foot, bird ? sun : species === 0 ? '#955029' : coat, 0, -0.155, 0.047, 0.152, 0.126, 0.198)
    bulb(arm, bird ? '#1950af' : coat, side * 0.061, -0.149, 0.024, 0.109, 0.22, 0.147).rotation.z =
      side * 0.36
    limbs.push({ arm, foot, side })
  }
  // Lenço com a cor da pessoa, nó lateral e pingente.
  disc(body, accent, 0, 0.73, 0, 0.4, 0.185, 1.08, 24)
  bulb(body, accent, 0.31, 0.67, 0.214, 0.116, 0.113, 0.107)
  bulb(body, accent, 0.405, 0.534, 0.229, 0.08, 0.176, 0.062).rotation.z = 0.56
  bulb(body, sun, 0, 0.66, 0.395, 0.077, 0.083, 0.035)
  // Mochila de viagem com fivelas, bolso e emblema, visível na câmera de acompanhamento.
  if (!turtle) {
    for (const side of [-1, 1]) {
      k.box(body, '#562c22', side * 0.177, 0.51, -0.275, 0.052, 0.478, 0.076)
      k.box(body, sun, side * 0.177, 0.608, -0.431, 0.067, 0.076, 0.051)
    }
    bulb(body, '#623524', 0, 0.473, -0.303, 0.322, 0.282, 0.168)
    bulb(body, accent, 0, 0.456, -0.337, 0.303, 0.251, 0.158)
    k.box(body, white, 0, 0.413, -0.48, 0.303, 0.159, 0.063)
    k.box(body, '#208e68', 0, 0.417, -0.515, 0.186, 0.116, 0.022)
    k.box(body, sun, 0, 0.419, -0.527, 0.085, 0.081, 0.021).rotation.z = 0.78
    bulb(body, '#173f93', 0, 0.418, -0.541, 0.032)
    k.disc(body, '#fdda6c', 0, 0.68, -0.372, 0.067, 0.516).rotation.z = Math.PI / 2
  }
  // Olhos e membros conservam os próprios pivôs após agrupar as malhas.
  head.remove(eyes)
  k.batch(head, false)
  head.add(k.batch(eyes, false))
  const torso = group(body)
  for (const obj of [...body.children]) if (obj !== torso && obj.type === 'Mesh') torso.add(obj)
  k.batch(torso, false)
  let heading: number | undefined
  let pace = 0,
    contact = 0,
    step = 0
  function pose({ dt, time, reduced, yaw, stride, walking, held, gesture, progress = 0 }: Pose) {
    if (heading === undefined || reduced) heading = yaw
    const turn = Math.atan2(Math.sin(yaw - heading), Math.cos(yaw - heading))
    heading += MathUtils.clamp(turn * (1 - Math.exp(-dt * 13)), -10 * dt, 10 * dt)
    outer.rotation.set(0, heading, 0)
    const previous = pace
    pace = reduced ? 0 : MathUtils.damp(pace, walking ? 1 : 0, walking ? 14 : 19, dt)
    contact = reduced ? 0 : MathUtils.damp(contact, held ? 1 : 0, 15, dt)
    if (walking && stride !== undefined) step = stride
    const phase = time * 2.693 + accentColor
    const breath = reduced ? 0 : Math.sin(phase) * (1 - pace)
    const gait = Math.sin(step) * pace
    const support = Math.cos(step) * pace
    const brake = reduced ? 0 : Math.max(0, previous - pace) / Math.max(0.01, dt) / 19
    const t = reduced ? 0 : progress
    const lift = gesture === 'celebrate' ? pulse((t - 0.14) / 0.86) : 0
    const windup = gesture === 'throw' || gesture === 'celebrate' ? pulse(t / 0.28) : 0
    const cast = gesture === 'throw' ? pulse((t - 0.18) / 0.48) : 0
    const wave = gesture === 'wave' ? pulse(t) : 0
    const bow = gesture === 'loss' ? pulse(t) : 0
    const nod = gesture === 'nod' || gesture === 'wave' ? pulse(t) * Math.sin(t * Math.PI * 3) : 0
    const turnLean = MathUtils.clamp(turn, -0.8, 0.8)
    // Os pés permanecem no piso. Só o quadril transfere o peso para o pé de apoio.
    body.position.x = 0.032 * support
    body.position.y =
      0.115 +
      0.048 * Math.abs(support) +
      0.012 * breath +
      0.065 * lift -
      0.07 * windup -
      0.04 * bow -
      0.057 * brake -
      0.032 * contact * (1 - pace)
    body.rotation.set(
      0.083 * pace + 0.13 * brake + 0.13 * bow + 0.17 * windup - 0.085 * cast,
      -0.055 * gait,
      0.047 * gait + 0.019 * breath - 0.13 * turnLean * pace,
    )
    head.rotation.set(
      0.15 * nod + 0.19 * bow - 0.12 * lift - 0.05 * contact,
      turnLean * 0.37 - 0.045 * gait + (reduced ? 0 : 0.095 * Math.sin(phase * 0.74) * (1 - pace)),
      -0.09 * wave + 0.065 * bow,
    )
    head.position.y = 1.04 + 0.018 * pace + breath * 0.021
    eyes.scale.y = reduced ? 1 : 1 - 0.96 * pulse(((time + accentColor * 0.72) % 4.17) / 0.16)
    for (const { foot, arm, side } of limbs) {
      const swing = side * gait
      const raise = Math.max(0, -side * support)
      foot.rotation.x = raise * 0.38
      foot.position.y = 0.282 + raise * 0.143
      foot.position.z = -swing * 0.259
      arm.rotation.x = -swing * 1.05 + side * breath * 0.11 + 0.47 * windup - 1.36 * cast
      const hello = side === 1 ? wave * (1.91 + 0.27 * Math.sin(6 * Math.PI * t)) : 0
      arm.rotation.z = side * (0.099 + 2.18 * lift + hello + 0.15 * contact)
    }
  }
  return { outer, body, head, limbs, pose }
}

export function balloon(k: Kit, parent: Parent, x: number, y: number, z: number, scale = 1) {
  const g = group(parent, x, y, z, scale)
  const { box, bulb, line, disc } = k
  box(g, '#af5a26', 0, 0.19, 0, 0.7, 0.44, 0.56)
  box(g, '#ffb12c', 0, 0.4, 0, 0.77, 0.09, 0.62)
  for (const i of [-1, 1])
    for (const j of [-1, 1]) line(g, deep, [i * 0.31, 0.42, j * 0.25], [i * 0.265, 1.3, j * 0.21], 0.023)
  disc(g, rose, 0, 1.25, 0, 0.35, 0.38, 1.45, 12)
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12
    bulb(
      g,
      [rose, '#fff1ae', '#ff8a17'][i % 3],
      Math.sin(a) * 0.5,
      2.17,
      Math.cos(a) * 0.5,
      0.493,
      0.94,
      0.493,
    )
  }
  bulb(g, sun, 0, 2.7, 0, 0.6, 0.35, 0.6)
  disc(g, rose, 0, 3.03, 0, 0.18, 0.09)
  return g
}
export function plane(k: Kit, parent: Parent) {
  const g = group(parent)
  const { bulb, box } = k
  bulb(g, white, 0, 0.3, 0, 0.48, 0.46, 1.19)
  bulb(g, rose, 0, 0.28, 0.77, 0.464, 0.4, 0.537)
  bulb(g, sun, 0, 0.3, 1.28, 0.16, 0.158, 0.206)
  box(g, sun, 0, 0.29, 0.095, 3.35, 0.108, 0.589)
  box(g, rose, 0, 0.37, -0.89, 1.31, 0.087, 0.361)
  bulb(g, '#137795', 0, 0.568, 0.186, 0.36, 0.289, 0.475)
  bulb(g, rose, 0, 0.635, -0.984, 0.074, 0.462, 0.262).rotation.x = -0.365
  for (const i of [-1, 1]) bulb(g, rose, i * 1.65, 0.31, 0.086, 0.11, 0.11, 0.336)
  return g
}
export function boat(k: Kit, parent: Parent, x = 0, y = 0, z = 0, scale = 1) {
  const g = group(parent, x, y, z, scale)
  const { box, bulb, line, disc } = k
  bulb(g, '#9e4024', 0, 0, 0, 0.46, 0.26, 1.17)
  bulb(g, white, 0, 0.13, 0, 0.48, 0.21, 1.19)
  box(g, '#f49e41', 0, 0.27, 0, 0.73, 0.14, 1.52)
  line(g, deep, [0, 0.27, -0.5], [0, 1.94, -0.5], 0.026)
  const sail = disc(g, white, 0, 1.13, -0.091, 0.44, 1.29, 0, 3)
  sail.scale.x = 0.16
  sail.rotation.x = -0.32
  disc(g, rose, 0, 1.02, -0.714, 0.269, 1.074, 0, 3).scale.x = 0.096
  box(g, rose, 0, 1.92, -0.74, 0.043, 0.213, 0.445)
  return g
}
