import * as T from 'three'
import { places } from '../../../shared/manaus/map'
import { group, tau, type Point } from '../../world/model'
import { triangles } from '../art/geometry'
import type { Models } from './models'

// Seções transversais do pedúnculo até o rostro, com a testa arredondada.
function dolphin() {
  const body = triangles()
  const sections = [
    [-0.86, 0.03, 0.045, -0.035],
    [-0.66, 0.08, 0.09, -0.038],
    [-0.34, 0.16, 0.16, 0],
    [0.015, 0.225, 0.224, 0.025],
    [0.31, 0.205, 0.207, 0.016],
    [0.48, 0.174, 0.17, 0.034],
    [0.576, 0.092, 0.108, 0.02],
    [0.608, 0.053, 0.048, -0.042],
    [0.9, 0.029, 0.035, -0.025],
    [0.93, 0, 0, -0.016],
  ]
  const p = (j: number, i: number): Point => {
    const [z, w, h, y] = sections[j]
    const a = i * tau / 12
    return [Math.cos(a) * w, y + Math.sin(a) * h, z]
  }
  for (let j = 0; j < sections.length - 1; j++) {
    for (let i = 0; i < 12; i++) {
      const pink = i > 6 && i < 11 ? '#ffd2c5' : i === 2 || i === 3 ? '#ef8595' : '#ffabb3'
      body.face(pink, p(j, i), p(j, i + 1), p(j + 1, i))
      if (j < sections.length - 2) body.face(pink, p(j, i + 1), p(j + 1, i + 1), p(j + 1, i))
    }
  }
  return body.finish()
}

function pod({ k, piece }: Models, root: T.Group, x: number, z: number) {
  const center = group(root, x, -0.35, z)
  const animals = [0, 1, 2].map((i) => {
    const actor = group(center, 0, 0, 0, [1.14, 0.87, 1.01][i])
    actor.add(piece('boto', (g) => {
      k.part(g, k.geometry('boto-corpo', dolphin), '#ffffff', 0, 0, 0)
      k.rock(g, '#d7788c', 0, 0.191, -0.16, 0.057, 0.095, 0.215).rotation.x = -0.23
      for (const s of [-1, 1]) {
        k.rock(g, '#f695a3', s * 0.224, -0.093, 0.022, 0.095, 0.046, 0.218).rotation.y = -s * 0.58
        k.rock(g, '#402a3a', s * 0.164, 0.04, 0.479, 0.029)
        k.rock(g, '#ffffff', s * 0.18, 0.052, 0.494, 0.01)
      }
    }))
    const fluke = piece('cauda', (g) => {
      for (const s of [-1, 1])
        k.rock(g, '#ef8ea2', s * 0.142, 0, -0.032, 0.212, 0.034, 0.094).rotation.y = s * 0.375
    })
    fluke.position.set(0, -0.035, -0.831)
    actor.add(fluke)
    const ripple = piece('ondulação', (g) => {
      const arc = k.geometry('reflexo', () => new T.RingGeometry(0.966, 1, 20, 1, 0.36, 2.36))
      for (const yaw of [0, Math.PI]) {
        const side = group(g, 0, 0, 0, 1, yaw)
        k.part(side, arc, '#a9e4da', 0, 0, 0).rotation.x = -Math.PI / 2
        for (let j = 0; j < 3; j++)
          k.rock(side, '#cef8e9', -0.72 + j * 0.183, 0.01, -0.481 - 0.105 * j, 0.027, 0.015, 0.064)
      }
    })
    ripple.position.y = 0.022
    center.add(ripple)
    return (t: number) => {
      const angle = 0.48 * t + i * tau / 3
      const breath = 1.44 * t + (i - 1) * 1.23
      const surface = Math.cos(breath)
      actor.position.set(2.14 * Math.sin(angle), 0.344 * surface - 0.075, 1.26 * Math.cos(angle))
      const dx = 2.14 * Math.cos(angle)
      const dz = -1.26 * Math.sin(angle)
      const pitch = Math.atan2(0.68 * Math.sin(breath), Math.hypot(dx, dz))
      actor.rotation.set(pitch, Math.atan2(dx, dz), 0.071 * Math.sin(angle), 'YXZ')
      fluke.rotation.x = 0.6 * Math.sin(4.8 * t + i)
      ripple.visible = surface > -0.33
      ripple.position.x = actor.position.x
      ripple.position.z = actor.position.z
      ripple.rotation.y = actor.rotation.y + Math.PI / 2
      const radius = 0.79 + Math.sin(breath) * 0.17
      ripple.scale.set(radius * 1.04, radius, radius * 0.74)
    }
  })
  return (t: number) => animals.forEach((swim) => swim(t))
}

function macaw({ k, piece }: Models, parent: T.Group, x: number, z: number, radius: number) {
  const bird = group(parent, x, 0, z)
  bird.add(piece('arara', (body) => {
    k.rock(body, '#ed3d29', 0, 0, 0, 0.14, 0.125, 0.27)
    k.rock(body, '#f54b27', 0, 0.088, 0.216, 0.129)
    k.rock(body, '#fff2c7', 0, 0.082, 0.258, 0.132, 0.094, 0.08)
    k.rock(body, '#24374a', 0, 0.082, 0.351, 0.071, 0.081, 0.065)
    for (const s of [-1, 1]) {
      k.rock(body, '#20203c', s * 0.118, 0.11, 0.28, 0.026)
      k.rock(body, '#2978af', 0.042 * s, 0, -0.399, 0.062, 0.043, 0.32).rotation.y = s * 0.054
    }
    k.rock(body, '#de4530', 0, 0.032, -0.376, 0.064, 0.038, 0.346)
  }))
  const wings = [-1, 1].map((s) => {
    const wing = piece('asa' + s, (g) => {
      k.rock(g, '#ed3d29', s * 0.17, 0, 0.005, 0.24, 0.049, 0.184)
      k.rock(g, '#ffb72a', s * 0.344, 0, -0.053, 0.193, 0.045, 0.164).rotation.y = 0.34 * s
      k.rock(g, '#1977bc', s * 0.528, -0.003, -0.132, 0.245, 0.035, 0.136).rotation.y = 0.46 * s
    })
    bird.add(wing)
    return wing
  })
  return (time: number) => {
    const a = time * 0.29 + x
    bird.position.set(x + radius * Math.sin(a), 5.3 + 0.5 * Math.sin(2 * a), z + radius * Math.cos(a))
    bird.rotation.set(-0.08 * Math.cos(2 * a), a + Math.PI / 2, -0.28, 'YXZ')
    const beat = Math.sin(time * 11 + x) * (0.31 + 0.23 * Math.sin(7 * a))
    wings[0].rotation.z = -beat
    wings[1].rotation.z = beat
  }
}

export function podCenter(place: number) {
  const { x, z } = places[place]
  return place === 41 ? { x: x - 0.2, z: z - 5.37 } : { x: x - 1.6, z: z - 1.15 }
}

export function wildlife(set: Models, root: T.Group) {
  const musa = places[9], ducke = places[10]
  const botos = podCenter(13), catalao = podCenter(41)
  const move = [
    pod(set, root, botos.x, botos.z),
    pod(set, root, catalao.x, catalao.z),
    macaw(set, root, musa.x, musa.z, 5.4),
    macaw(set, root, ducke.x, ducke.z, 7.2),
    macaw(set, root, -14, 33, 8.1),
  ]
  return (time: number) => move.forEach((animate) => animate(time))
}
