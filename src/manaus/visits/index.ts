import * as T from 'three'
import { places } from '../../../shared/manaus/map'
import type { Experience } from '../../../shared/manaus/model'
import { group, pos } from '../../world/model'
import { fleet } from './boats'
import { igapo } from './igapo'
import { models } from './models'
import { rooms } from './rooms'
import { podCenter, wildlife } from './wildlife'

export type Visit = Experience | 'interior'
export type VisitFocus = {
  target: T.Vector3
  eye: T.Vector3
  width: number
  avatar?: T.Vector3
  yaw?: number
  walking?: boolean
  water?: boolean
}

// A visita percorre a divisa dos rios. Para observar botos o motor fica parado
// e a canoa se mantém afastada do grupo, inclusive quando os animais mergulham.
function tour(t: number, place: number, watching: boolean): VisitFocus {
  const center = watching ? podCenter(place) : places[11]
  const phase = t * 0.237
  const a = Math.sin(phase), b = Math.cos(phase)
  const x = watching ? -0.48 : 3.1 * a - 1.14 * b - 0.45
  const z = watching ? -3.83 : 2.6 - 5.35 * a - 0.81 * b
  const yaw = watching ? 1.23 : Math.atan2(3.1 * b + 1.14 * a, -5.35 * b + 0.81 * a)
  const avatar = pos(center.x + x, -0.07 + Math.sin(t * 1.9) * 0.026, center.z + z)
  const target = pos(center.x + x * 0.76, 0.19, center.z + z * (watching ? 0.39 : 0.76))
  const eye = target.clone().add(pos(34, 64, 55))
  return { target, eye, width: watching ? 10.5 : 12, avatar, yaw, water: true }
}

export function buildVisits(scene: T.Scene) {
  const set = models()
  const root = group(scene)
  const boats = fleet(set, root)
  const animateWildlife = wildlife(set, root)
  const animateLeaves = igapo(set, root)
  const interiors = rooms(set, root)
  const vessel = boats.makeBoat('#d2432a')
  root.add(vessel)
  vessel.visible = false
  let trip: VisitFocus | undefined
  let departure = 0
  boats.update(0)
  animateWildlife(0)
  animateLeaves(0)
  return {
    makeBoat: boats.makeBoat,
    focus(activity: Visit, place: number): VisitFocus {
      const room = interiors.focus(activity, place)
      if (room) return room
      if (activity === 'encontro' || activity === 'botos') return trip ?? tour(0, place, activity === 'botos')
      const { x, z, key } = places[place]
      const target = pos(x, 0.6, z)
      if (activity === 'igapó') target.add(pos(0.54, 0, 0.45))
      if (key === 'porto') target.add(pos(-0.35, 0, 1.24))
      if (key === 'ponte') target.add(pos(-1.92, 0, 1.92))
      if (key === 'ponta-negra') target.x -= 1.2
      // Na Praia da Lua, olhe a partir da água para não esconder o cais atrás da copa.
      const eye = target.clone().add(pos(key === 'lua' ? -34 : 34, 64, 55))
      const width = activity === 'igapó' ? 8.7 : key === 'porto' || key === 'ponte' ? 14 : 12
      return { target, eye, width }
    },
    update(time: number, activity?: Visit, place?: number, reducedMotion = false) {
      const t = reducedMotion ? 0 : time
      vessel.visible = false
      if ((activity === 'encontro' || activity === 'botos') && place !== undefined) {
        if (!trip) departure = t
        trip = tour(reducedMotion ? 0 : t - departure, place, activity === 'botos')
        vessel.position.copy(trip.avatar!)
        vessel.position.y -= 0.28
        vessel.rotation.set(0, trip.yaw!, Math.sin(t * 1.8) * 0.026, 'YXZ')
        vessel.visible = true
      } else trip = undefined
      boats.update(t, activity === 'encontro')
      animateWildlife(t)
      animateLeaves(t)
      interiors.update(time, activity, place, reducedMotion)
    },
    dispose() {
      root.removeFromParent()
      boats.dispose()
      set.dispose()
    },
  }
}
