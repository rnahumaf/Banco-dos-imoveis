import type { Vector3 } from 'three'
import type { Cue } from '../story'
import { clamp, type Navigation } from './navigation'
import { addresses, nodes, doorsteps, streetYaw } from './streets'
import { journeys } from '../../shared/routes'

const ease = (x: number) => {
  const n = clamp(x, 0, 1)
  return n * n * (3 - 2 * n)
}

// A aproximação termina antes da fala. A posição final continua estável durante toda a leitura.
export function frameScene(
  nav: Navigation,
  cue: Cue,
  loc: Vector3,
  yaw: number,
  width: number,
  height: number,
  route?: number,
  origin?: number,
  guestOnRoad?: Vector3,
) {
  const { shot, clock } = cue
  const { kind, tile } = shot
  const t = clock.ms / shot.duration
  const portrait = width / height < 0.84
  const low = height < 490
  const small = height < 650
  const a = addresses[tile].yaw
  const at = nodes[tile],
    lot = addresses[tile].pos
  const look = at.clone()
  const slide = ease(t / 0.88)
  const focus = (angle: number, range: number, pitch: number, cut = false) =>
    nav.cinematic(look, angle, range, pitch, cut || cue.reduced)
  if (kind === 'walk') {
    look.copy(loc)
    look.x += Math.sin(yaw) * 0.91
    look.z += Math.cos(yaw) * 0.91
    look.y += 0.92
    return focus(yaw + Math.PI + 0.09 * Math.sin(t * Math.PI), portrait ? 6.65 : 7.16, 0.38)
  }
  if (kind === 'travel' && route !== undefined && t < 0.79) {
    const type = journeys[route].vehicle
    look.copy(loc)
    look.y += type === 'balloon' ? 1.1 : 0.58
    const distance = (type === 'boat' ? 7.8 : type === 'plane' ? 9.65 : 8.6) + 1.4 * Math.sin(Math.PI * t)
    return focus(
      yaw + Math.PI + (type === 'boat' ? 1.12 : 0.82) - 1.48 * ease(t / 0.79),
      distance,
      type === 'boat' ? 0.21 + 0.24 * t : 0.39 + 0.23 * Math.sin(t * Math.PI),
      true,
    )
  }
  if (kind === 'dice') {
    look.y += 0.79
    return focus(streetYaw(tile) + 0.12 * slide, 6 + slide, 0.36)
  }
  if (guestOnRoad && origin !== undefined) {
    const angle = Math.atan2(nodes[origin].x - at.x, nodes[origin].z - at.z)
    look.copy(guestOnRoad).y += 0.81
    return focus(angle + 0.54 + 0.45 * slide, 7.35 + 3.5 * slide, 0.42 + 0.32 * slide, true)
  }
  if (kind === 'event' || shot.fire || kind === 'attraction') {
    const crowd = !!shot.special?.moves?.length || shot.special?.tile === 2
    const mid = Math.sin(Math.PI * ease(t / 0.89))
    const end = ease((t - 0.65) / 0.32)
    look.lerp(lot, shot.fire ? 0.88 : crowd ? 0.32 - 0.26 * Math.max(mid, end) : 0.32)
    const high = Math.max(0, (nav.roofs[tile] ?? 2) - 2)
    // Acomoda a plateia acima do rodapé. Ao final, a placa e as pessoas da
    // primeira fila precisam caber juntas mesmo com a tela na horizontal.
    const rise = (shot.fire ? 1.94 : 1.1) + high * 0.34
    const rest = crowd ? (small ? -0.26 : portrait ? 0.68 : 0.32) : small ? 0.04 : 0.69
    look.y += rise + (rest - rise) * end
    const distance = (portrait ? 8.45 : 8) + high * 0.65 + mid * (crowd ? 6.6 : 2.1)
    return focus(
      a + 0.24 + 0.26 * slide,
      distance + end * (crowd ? (small ? 3.85 : 2.47) : 0.7),
      0.36 + mid * (crowd ? 0.44 : 0.16),
      origin !== undefined && t < 0.63,
    )
  }
  // A conversa fica no eixo entre o visitante e a calçada.
  const guest = kind === 'talk' ? loc : at
  look.copy(guest).lerp(doorsteps[tile], kind === 'talk' ? 0.4 : 0.3)
  look.y += low ? 0.22 : small ? 0.38 : portrait ? 0.87 : 0.64
  const direction = kind === 'talk' ? Math.atan2(guest.x - doorsteps[tile].x, guest.z - doorsteps[tile].z) : a
  // De perto, abre de lado para que o visitante não esconda o rosto de quem fala.
  const side = kind === 'talk' ? ease((2.75 - guest.distanceTo(doorsteps[tile])) / 1.52) : 0
  const arrive = kind === 'travel'
  const u = arrive ? ease((t - 0.79) / 0.19) : slide
  const distance = kind === 'talk' ? (portrait ? 5.85 : 5.36) : portrait ? 6.76 : 6.31
  focus(
    direction + 0.4 + 0.2 * u + 0.69 * side,
    distance + 0.78 * (1 - u) - 0.87 * side,
    0.325 - 0.076 * u,
    arrive && t < 0.835,
  )
}
