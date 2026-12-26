import * as T from 'three'
import { places } from '../../../shared/manaus/map'
import { glass, gold, ivory, opening, planter, timber } from '../../world/architecture'
import { group, pos, type Kit, type Parent } from '../../world/model'
import { decorate, type Venue } from './venues'
import type { Visit, VisitFocus } from './index'
import type { Models } from './models'

function styleFor(activity: Visit, place: number): Venue | undefined {
  if (activity === 'interior') return places[place].sector
  if (activity === 'teatro' || activity === 'arena' || activity === 'feira' || activity === 'pesquisa')
    return activity
}

const level = 12

function shell(k: Kit, g: Parent, style: Venue) {
  const { box, disc } = k
  const show = style === 'teatro'
  const border = show ? '#753241' : '#14525a'
  const wall = show ? '#ffc585' : '#ffdfa0'
  // O piso alto permite entrar sem desmontar a cidade. A base sombreada cobre o entorno.
  box(g, '#1e5263', 0, -0.73, 0, 134, 0.12, 134)
  box(g, '#173546', 0.153, -0.647, -0.26, 8.741, 0.07, 6.762)
  box(g, border, 0, -0.331, 0, 8.413, 0.606, 6.425)
  box(g, '#ce823c', 0, -0.217, 0, 8.448, 0.048, 6.451)
  box(g, timber, 0, -0.087, 0, 8.164, 0.115, 6.204)
  for (let j = -7; j <= 7; j++) {
    box(g, j % 2 ? '#d89a5f' : '#cd8854', 0, -0.04, 0.4 * j, 7.94, 0.079, 0.392)
    for (let i = -1; i <= 1; i++)
      box(g, '#a86038', i * 2.5 + (j % 2) * 0.86, 0, 0.4 * j, 0.015, 0.01, 0.395)
  }
  if (style !== 'arena') {
    box(g, border, 0, 0.011, 1.17, 1.764, 0.026, 3.641)
    box(g, show ? '#ac2c3a' : '#228a86', 0, 0.027, 1.17, 1.591, 0.014, 3.623)
    for (const s of [-1, 1]) box(g, gold, s * 0.757, 0.038, 1.17, 0.038, 0.01, 3.632)
  }
  box(g, wall, 0, 1.493, -2.847, 8, 3, 0.351)
  for (const y of [0.214, 2.889])
    box(g, border, 0, y, -2.819, 8.133, 0.2, 0.473)
  box(g, ivory, 0, 3.034, -2.82, 8.255, 0.142, 0.491)

  const side = group(g, -3.912, 0, 0, 1, Math.PI / 2)
  box(side, wall, 1.283, 1.5, 0, 2.928, 3, 0.271)
  box(side, wall, -2.475, 1.5, 0, 1.04, 3, 0.271)
  box(side, wall, -1.044, 2.599, 0, 2.021, 0.802, 0.271)
  box(side, border, -0.1, 2.863, 0, 5.872, 0.203, 0.393)
  box(side, ivory, -0.1, 3.036, 0, 5.914, 0.141, 0.433)
  opening(k, side, 1.08, 0.619, 0.117, 1.541, 1.768)
  planter(k, side, 1.08, 0.491, 0.42, 1.35, '#cd2f40')
  box(side, '#143642', -1.06, 1.11, -0.107, 1.91, 2.227, 0.074)
  box(side, border, -1.06, 2.294, 0.069, 2.1, 0.196, 0.292)
  for (const x of [-1.97, -0.146]) {
    box(side, border, x, 1.119, 0.067, 0.16, 2.22, 0.268)
    box(side, gold, x, 2.116, 0.077, 0.185, 0.095, 0.292)
  }
  for (const x of [-3.943, 3.943]) {
    disc(g, border, x, 1.513, -2.678, 0.179, 3.053, 1, 8)
    disc(g, gold, x, 3.051, -2.678, 0.213, 0.147, 1, 8)
  }
  decorate(k, g, style)
}

function fixtures({ k, piece }: Models, room: T.Group, style: Venue) {
  const doors = [-1, 1].map((side) => {
    const door = piece('porta' + side, (g) => {
      const x = side * 0.41
      k.box(g, timber, x, 1.091, 0, 0.823, 2.165, 0.082)
      k.box(g, ivory, x, 1.545, 0.045, 0.64, 0.923, 0.041)
      k.box(g, glass, x, 1.545, 0.074, 0.549, 0.843, 0.022)
      k.box(g, ivory, x, 1.545, 0.101, 0.043, 0.874, 0.032)
      k.box(g, ivory, x, 1.545, 0.101, 0.557, 0.044, 0.032)
      k.box(g, '#aa552d', x, 0.497, 0.061, 0.591, 0.675, 0.028)
      k.rock(g, gold, side * 0.709, 0.993, 0.095, 0.064)
    })
    door.position.set(-3.747, 0, 1.058 + side * 0.822)
    room.add(door)
    return door
  })
  const curtains: T.Mesh[] = []
  if (style === 'teatro') {
    for (const s of [-1, 1]) {
      const drape = piece('cortina' + s, (g) => {
        for (let i = 0; i < 9; i++) {
          const x = -s * (i + 0.5) * 0.301
          k.disc(g, i % 2 ? '#ae1c32' : '#d82d34', x, 1.609, 0, 0.201, 2.46, 0.99, 10)
          k.disc(g, '#e2a42e', x, 0.499, 0, 0.21, 0.08, 0.99, 10)
        }
      })
      drape.position.set(s * 2.691, 0, -0.931)
      room.add(drape)
      curtains.push(drape)
    }
  }
  const ball = style === 'arena' ? piece('bola', (g) => {
    k.rock(g, '#fffbee', 0, 0, 0, 0.178, 0.178, 0.178, 1)
    for (const s of [-1, 1]) {
      k.rock(g, glass, 0.148 * s, 0, 0, 0.061)
      k.rock(g, glass, 0, 0.148 * s, 0, 0.061)
      k.rock(g, glass, 0, 0, 0.148 * s, 0.061)
    }
  }) : undefined
  if (ball) room.add(ball)
  return (elapsed: number) => {
    const opening = T.MathUtils.smoothstep(elapsed, 0, 0.42) - T.MathUtils.smoothstep(elapsed, 0.92, 1.42)
    doors[0].rotation.y = Math.PI / 2 + opening * 1.36
    doors[1].rotation.y = Math.PI / 2 - opening * 1.36
    for (const curtain of curtains) curtain.scale.x = 1 - 0.73 * T.MathUtils.smoothstep(elapsed, 0.25, 1.69)
    if (ball) {
      const x = 2.68 * Math.sin(elapsed * 1.344)
      ball.position.set(x, 0.236 + 0.149 * Math.abs(Math.sin(elapsed * 4.032)), 0.347)
      ball.rotation.z = -x / 0.189
    }
  }
}

export function rooms(set: Models, root: Parent) {
  const room = group(root)
  let active: Venue | undefined
  let enterTime = 0
  let elapsed = 0
  let animate: ReturnType<typeof fixtures> | undefined
  room.visible = false
  return {
    focus(activity: Visit, place: number): VisitFocus | undefined {
      if (!styleFor(activity, place)) return
      const { x, z } = places[place]
      const target = pos(x, level + 1.15, z)
      const progress = T.MathUtils.smoothstep(elapsed, 0.25, 1.45)
      const avatar = pos(x - 4.42 + progress * 4.42, level + 0.05, z + 1.07)
      const yaw = Math.PI / 2 - 0.74 * T.MathUtils.smoothstep(progress, 0.72, 1)
      const walking = progress > 0 && progress < 1
      return { target, eye: target.clone().add(pos(34, 64, 55)), width: 11.8, avatar, yaw, walking }
    },
    update(time: number, activity: Visit | undefined, place: number | undefined, reduced: boolean) {
      const style = activity && place !== undefined ? styleFor(activity, place) : undefined
      if (!style || place === undefined) {
        room.visible = false
        active = undefined
        elapsed = 0
        return
      }
      const { x, z } = places[place]
      if (style !== active || room.position.x !== x || room.position.z !== z) {
        room.clear()
        room.position.set(x, level, z)
        room.add(set.piece('interior-' + style, (g) => shell(set.k, g, style)))
        animate = fixtures(set, room, style)
        room.visible = true
        active = style
        enterTime = time
      }
      elapsed = reduced ? 2 : Math.max(0, time - enterTime)
      animate!(elapsed)
    },
  }
}
