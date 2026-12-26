import * as T from 'three'
import { avatarOf, colors, type Room } from '../../shared/game'
import { places } from '../../shared/manaus/map'
import { character, type Gesture } from '../world/characters'
import { kit, pos } from '../world/model'
import { buildCity } from './art'
import { buildLegacy } from './art/legacy'
import { vehicle } from './art/traffic'
import { buildVisits, type Visit } from './visits'
import type { Framing } from './framing'
import { travel } from './trajectory'
import { flatMap } from './simple'

type Movement = { actor: string; start: number; route: ReturnType<typeof travel>; express?: boolean }
type Response = { actor: string; start: number; gesture: Gesture }
const offshore = (i: number) => ['encontro', 'botos'].includes(places[i].key)

export function cityScene(canvas: HTMLCanvasElement, initial: Room, id: string, frame: Framing) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' })
  if (!context) return flatMap(canvas, initial, id, frame)
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true })
  const stage = new T.Scene()
  stage.background = new T.Color('#a5dcdb')
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const city = buildCity(stage, 1.15)
  const legacy = buildLegacy(stage)
  const visits = buildVisits(stage)
  const actors = kit()
  const express = new T.Mesh(vehicle(actors, true), new T.MeshLambertMaterial({ vertexColors: true }))
  express.scale.setScalar(2.1)
  express.visible = false
  stage.add(express)
  const base = new T.RingGeometry(0.77, 0.91, 40)
  const disc = new T.CircleGeometry(0.8, 40)
  const materials: T.Material[] = []
  const pool = new Map<string, ReturnType<typeof pawn>>()
  const anchor = pos(0, 0, 0)
  function pawn(player: Room['players'][number]) {
    const body = character(actors, stage, avatarOf(player), player.color)
    const tint = colors[player.color]
    const boat = visits.makeBoat(tint)
    const highlight = new T.MeshBasicMaterial({ color: player.id === id ? '#ffcf33' : tint })
    const shade = new T.MeshBasicMaterial({ color: '#093633', transparent: true, opacity: 0.31, depthWrite: false })
    const ring = new T.Mesh(base, highlight), shadow = new T.Mesh(disc, shade)
    materials.push(highlight, shade)
    ring.rotation.x = shadow.rotation.x = -Math.PI / 2
    stage.add(boat, ring, shadow)
    return { ...body, boat, ring, shadow }
  }
  let game = initial
  let journey: Movement | undefined
  let response: Response | undefined
  let visit: Visit | undefined
  let first = true
  let elapsed = 0
  let scale = 1
  let slowTime = 0
  let fastTime = 0
  let changed = true
  let measured = 0
  function sync(room: Room, activity?: Visit) {
    const now = room.manaus!, before = game.manaus!
    if (room !== game) {
      const trip = now.journey
      if (trip && before.journey?.sequence !== trip.sequence)
        journey = { actor: trip.actor, route: travel(trip.path), express: trip.express, start: elapsed }
      const actor = room.players[room.turn].id
      if (now.actions < before.actions)
        response = { actor, gesture: 'celebrate', start: elapsed }
      else if (room.proposals?.length !== game.proposals?.length)
        response = { actor: id, gesture: 'wave', start: elapsed }
      if (room.status === 'finished' || !trip) journey = undefined
    }
    if (activity) journey = undefined
    visit = activity
    if (room !== game || first) legacy.sync(room, id)
    game = room
    changed = true
    for (const p of pool.values()) {
      p.outer.visible = p.ring.visible = p.shadow.visible = p.boat.visible = false
    }
    for (const p of game.players) {
      const key = p.id + '/' + p.color + '/' + avatarOf(p)
      if (!pool.has(key)) pool.set(key, pawn(p))
    }
  }
  sync(initial)
  function resize() {
    const { width, height } = frame.view
    scale = Math.min(devicePixelRatio, width < 760 ? 1.55 : 1.4, Math.sqrt(2_400_000 / (width * height)))
    renderer.setPixelRatio(scale)
    renderer.setSize(width, height, false)
    changed = true
  }
  function adapt(dt: number) {
    // O relógio da cena já limita pausas. Conte também quadros acima de 90 ms.
    if (dt < 0.001 || measured < 0.35) return
    slowTime = dt > 0.032 ? slowTime + dt : Math.max(0, slowTime - dt * 2)
    fastTime = dt < 0.019 ? fastTime + dt : 0
    if (slowTime < 0.5 && fastTime < 4) return
    const ratio = renderer.getPixelRatio()
    const next = slowTime >= 0.5 ? Math.max(Math.min(0.7, scale), ratio * (dt > 0.05 ? 0.66 : 0.8))
      : Math.min(scale, ratio * 1.1)
    if (Math.abs(next - ratio) > 0.04) renderer.setPixelRatio(next)
    slowTime = fastTime = 0
    measured = 0
  }
  function draw(dt: number, reduced: boolean, snap: boolean) {
    elapsed += dt
    measured += dt
    if (!reduced) adapt(dt)
    const me = game.players.find(p => p.id === id)!
    const time = reduced ? 0 : elapsed
    if (journey && (reduced || elapsed - journey.start >= journey.route.duration)) journey = undefined
    if (response && (reduced || elapsed - response.start >= 1.1)) response = undefined
    const moving = journey?.route.at(elapsed - journey.start)
    express.visible = !!moving && !!journey?.express
    if (express.visible && moving) {
      express.position.set(moving.x, 0.04 + Math.sin(time * 17) * 0.015, moving.z)
      express.rotation.y = moving.yaw
    }
    visits.update(elapsed, visit, me.pos, reduced)
    const focus = visit ? visits.focus(visit, me.pos) : undefined
    const shifted = frame.frame(dt, first || reduced || snap, focus, journey?.actor === id ? moving : undefined)
    for (const player of game.players) {
      const key = player.id + '/' + player.color + '/' + avatarOf(player)
      const p = pool.get(key)!
      const mine = player.id === id
      const location = places[player.pos]
      const walk = journey?.actor === player.id ? moving : undefined
      const guest = mine && focus?.avatar
      const onBoat = !guest && (walk ? walk.water : offshore(player.pos))
      p.outer.visible = !visit || mine
      p.boat.visible = onBoat && p.outer.visible
      p.shadow.visible = p.ring.visible = !visit && !onBoat
      if (!p.outer.visible) continue
      const partners = game.players.filter((q) => q.id !== id && q.pos === player.pos)
      const seat = partners.indexOf(player)
      const angle = Math.PI * 2 * seat / Math.max(2, partners.length)
      const offset = !mine && !walk && (partners.length > 1 || player.pos === me.pos) ? (onBoat ? 2.7 : 2.02) : 0
      const x = (walk ?? location).x + offset * Math.cos(angle)
      const z = (walk ?? location).z + offset * Math.sin(angle)
      const yaw = guest ? (focus.yaw ?? 0.22) : (walk?.yaw ?? 0.25)
      const size = guest ? 0.86 : Math.min(mine ? 1.55 : 1.04, Math.max(mine ? 1 : 0.76, frame.u * 14))
      if (guest) p.outer.position.copy(guest)
      else if (onBoat) {
        p.boat.position.set(x, -0.35 + Math.sin(time * 2.3) * 0.028, z)
        p.boat.rotation.set(0, yaw, Math.sin(time * 1.6) * 0.026, 'YXZ')
        p.outer.position.copy(p.boat.position)
        p.outer.position.y += 0.28
      } else p.outer.position.set(x, 0.055, z)
      p.outer.scale.setScalar(onBoat ? 0.8 : size)
      p.ring.position.set(x, 0.045, z)
      p.shadow.position.set(x, 0.037, z)
      p.ring.scale.setScalar(size * (1.01 + (mine && !reduced ? 0.048 * Math.sin(time * 3) : 0)))
      p.shadow.scale.setScalar(size)
      if (mine) anchor.copy(p.outer.position).setY(p.outer.position.y + size * 0.86)
      if (walk && express.visible) {
        p.outer.visible = false
        p.ring.visible = false
        continue
      }
      const motion = response?.actor === player.id ? response : undefined
      p.pose({
        dt, time, reduced, yaw,
        walking: !!(walk && !onBoat) || !!(guest && focus.walking),
        stride: time * 15, gesture: motion?.gesture, progress: motion ? (elapsed - motion.start) / 1.1 : 0,
      })
    }
    city.update(elapsed, game.round, reduced, first ? undefined : frame.camera, !!focus?.avatar && !focus.water)
    legacy.update(time, reduced, !!visit)
    const dirty = changed || shifted || first
    if (dirty || !reduced) renderer.render(stage, frame.camera)
    first = changed = false
    return dirty
  }
  function dispose() {
    visits.dispose()
    legacy.dispose()
    city.dispose()
    actors.dispose()
    express.geometry.dispose()
    express.material.dispose()
    materials.forEach((m) => m.dispose())
    base.dispose()
    disc.dispose()
    renderer.dispose()
  }
  return { ...city, draw, resize, dispose, sync, position: () => frame.screen(anchor, anchor.y) }
}
