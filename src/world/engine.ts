import * as T from 'three'
import { board, colors, ranking, type Room } from '../../shared/game'
import { journeys, options, type Trip, type Way } from '../../shared/routes'
import { chime } from '../client'
import { character, balloon, boat, plane } from './characters'
import { center, group, kit, pos, white, deep, sun, tau } from './model'
import { radius } from './layout'
import { landscape, ocean } from './scenery'
import { Navigation, clamp } from './navigation'
import { diceOverlay } from './dice'

export type Cue = 'dice' | 'walk' | 'travel' | 'event' | null
type Animation = { trip: Trip; start: number; dice: number; walk: number; flight: number; pause: number }
const at = board.map((_, i) => center(i))
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const ease = (t: number) => t * t * (3 - 2 * t)
const offset = (i: number, ix: number, n: number) => {
  const point = center(i)
  if (n === 1) {
    point.z += 0.366
    return point
  }
  if (n <= 3) {
    point.x += (ix - (n - 1) * 0.5) * (i === 0 ? 1.133 : 0.864)
    point.z += ix % 2 ? 0.433 : 0.092
  } else {
    point.x += ((ix % 3) - 1) * 0.896
    point.z += ix >= 3 ? 0.596 : -0.453
  }
  return point
}
export function createMap(
  canvas: HTMLCanvasElement,
  stage: HTMLElement,
  room: Room,
  onCue: (cue: Cue) => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const k = kit(),
    scene = new T.Scene(),
    nav = new Navigation(stage)
  renderer.autoClear = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const light = new T.DirectionalLight('#fff2d6', 2.19)
  light.position.set(-13, 23, 11)
  light.castShadow = true
  const shadow = light.shadow
  Object.assign(shadow.camera, { left: -23, right: 23, top: 22, bottom: -22, near: 0.5, far: 70 })
  shadow.camera.updateProjectionMatrix()
  shadow.mapSize.setScalar(2048)
  shadow.normalBias = 0.026
  shadow.bias = -0.00022
  shadow.radius = 2
  shadow.intensity = 0.86
  const sky = new T.HemisphereLight('#fffcf5', '#acc8e8', 1.795)
  const rim = new T.DirectionalLight('#ffecbf', 0.585)
  rim.position.set(8, 12, -9)
  scene.add(light, sky, rim)
  const sea = ocean()
  scene.add(sea)
  const cruises: Record<number, T.CatmullRomCurve3> = {
    25: new T.CatmullRomCurve3([pos(-1.72, 0, 12.6), pos(-5.2, 0, 13.7), pos(-8.55, 0, 12.52)]),
    21: new T.CatmullRomCurve3([
      pos(10.54, 0, 12.15),
      pos(5.37, 0, 13.5),
      pos(-2, 0, 14.47),
      pos(-11.26, 0, 12.78),
      pos(-15.51, 0, 9.44),
    ]),
  }
  const animateTown = landscape(k, scene)
  const dice = diceOverlay(k)
  const vehicles = {
    balloon: k.batch(balloon(k, scene, 0, 0, 0, 0.882), false),
    boat: k.batch(boat(k, scene, 0, 0, 0, 1.247), false),
    plane: k.batch(plane(k, scene), false),
  }
  const icons = Array.from(stage.querySelectorAll<HTMLElement>('[data-stop]'))
  const label = stage.querySelector<HTMLElement>('[data-marker]')!
  const glow = group(scene)
  k.ring(glow, '#fff7b3', 0, 0, 0, 0.892, 0.071)
  k.ring(glow, sun, 0, -0.024, 0, 0.966, 0.066)
  const pieces = colors.map((color, index) => {
    const actor = character(k, scene, index)
    const token = group(scene)
    k.disc(token, deep, 0, 0.056, 0, 0.546, 0.118)
    k.disc(token, color, 0, 0.13, 0, 0.539, 0.129)
    k.ring(token, white, 0, 0.204, 0, 0.473, 0.056)
    return { ...actor, token }
  })
  // Os retratos são desenhados com os próprios modelos, uma vez por partida.
  const portraitScene = new T.Scene()
  const portraitCamera = new T.OrthographicCamera(-0.696, 0.696, 0.696, -0.696, 0.1, 12)
  portraitCamera.position.set(-0.66, 1.264, 4)
  portraitCamera.lookAt(0, 0.937, 0)
  const key = new T.DirectionalLight('#ffefdf', 2.07)
  key.position.set(-3, 5, 4)
  portraitScene.add(key, new T.HemisphereLight('#ffffff', '#eddef0', 2.43))
  renderer.setSize(96, 96, false)
  pieces.forEach(({ outer }, i) => {
    portraitScene.add(outer)
    portraitScene.background = new T.Color(colors[i])
    renderer.clear()
    renderer.render(portraitScene, portraitCamera)
    stage
      .closest('main')
      ?.style.setProperty('--portrait-' + i, 'url(' + canvas.toDataURL('image/webp', 0.92) + ')')
    scene.add(outer)
  })
  const ownership = at.map((loc, i) => {
    const flag = group(scene, loc.x - 0.63, loc.y + 0.06, loc.z - 0.3)
    k.disc(flag, deep, 0, 0.635, 0, 0.047, 1.415)
    k.bulb(flag, sun, 0, 1.376, 0, 0.086)
    const cloth = k.box(flag, white, 0.327, 1.104, 0, 0.655, 0.4, 0.059)
    const levels = [0, 1].map((n) => k.bulb(flag, sun, 0.2 + n * 0.271, 1.121, 0.047, 0.089))
    const edge = k.ring(flag, white, 0.63, 0.047, 0.3, radius(i) * 0.989, 0.081)
    return { flag, cloth, levels, edge }
  })
  const tracks = [0, 1].map((n) => {
    const tint = n ? '#db46a1' : '#005ccd'
    const track = group(scene)
    const segments = Array.from({ length: 12 }, () => {
      const leg = group(track)
      k.box(leg, white, 0, 0, 0, 0.34, 0.066, 1)
      k.box(leg, tint, 0, 0.064, 0, 0.206, 0.08, 1)
      return leg
    })
    const target = group(track)
    k.ring(target, white, 0, 0, 0, 1.124, 0.126)
    k.ring(target, tint, 0, 0.099, 0, 1.127, 0.096)
    return { track, segments, target }
  })
  let hover: Way | undefined,
    preview: ReturnType<typeof options> = []
  function drawRoutes() {
    tracks.forEach(({ track, segments, target }, n) => {
      const route = preview[n]
      track.visible = !!route && (hover === undefined || hover === n)
      if (!track.visible) return
      let prev = at[room.last!.from]
      segments.forEach((leg, i) => {
        leg.visible = i < route.path.length
        if (!leg.visible) return
        const next = at[route.path[i]]
        leg.position.lerpVectors(prev, next, 0.5)
        leg.position.y += 0.184 + n * 0.026
        leg.lookAt(next.x, next.y + 0.184 + n * 0.026, next.z)
        leg.scale.z = prev.distanceTo(next)
        prev = next
      })
      target.position.copy(prev).y += 0.241
    })
  }
  let width = 1,
    height = 1,
    dx = 0,
    dy = 0,
    w = 1,
    h = 1
  function resize() {
    width = Math.round(canvas.clientWidth)
    height = Math.round(canvas.clientHeight)
    if (!width || !height) return
    const cr = canvas.getBoundingClientRect(),
      sr = stage.getBoundingClientRect()
    dx = sr.x - cr.x
    dy = cr.bottom - sr.bottom
    w = sr.width
    h = sr.height
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.85, Math.sqrt(2380000 / (width * height))))
    renderer.setSize(width, height, false)
    nav.resize(canvas)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(stage)
  observer.observe(canvas)
  resize()
  let animation: Animation | null = null,
    cue: Cue = null
  let time = 0,
    prevTime = performance.now(),
    frame = 0,
    celebrate = -10
  const confetti = Array.from({ length: 44 }, (_, i) => {
    const piece = k.box(scene, colors[i % 6], 0, 0, 0, 0.137, 0.069, 0.228)
    piece.visible = false
    return piece
  })
  let partyAt = 0
  function cheer(i: number) {
    celebrate = time
    partyAt = i
  }
  function setCue(value: Cue) {
    if (cue === value) return
    stage.classList.toggle('moving', !!value)
    cue = value
    if (value === 'travel') chime('travel')
    if (value === 'event') {
      const bad = (room.last?.event?.amount ?? 0) < 0
      chime(bad ? 'loss' : 'bonus')
      if (!bad) cheer(room.players.find((p) => p.id === room.last?.id)?.pos ?? 0)
    }
    onCue(value)
  }
  function update(next: Room) {
    const old = room
    room = next
    const last = next.last
    const isNew = last && last.n !== old.last?.n
    const moved = last && last.path && (isNew || !old.last?.path)
    if (last && (isNew || moved)) {
      nav.reset()
      if (!reduced.matches) {
        animation = {
          trip: last,
          start: performance.now(),
          dice: isNew ? 1130 : 0,
          walk: moved ? last.path!.length * 208 : 0,
          flight: last.travel !== undefined ? 2150 : 0,
          pause: last.event ? 1250 : 0,
        }
        setCue(isNew ? 'dice' : 'walk')
      }
    }
    if (next.status === 'finished' && old.status !== 'finished') cheer(ranking(next)[0].pos)
    if (old.stage === 'buy' && next.stage === 'roll' && !moved) nav.reset()
    preview = next.stage === 'route' && last ? options(last) : []
    hover = undefined
    drawRoutes()
    k.occupied(new Set(next.players.filter((p) => !p.out).map((p) => p.pos)))
    renderer.shadowMap.needsUpdate = true
    ownership.forEach(({ flag, edge, cloth, levels }, i) => {
      const lot = next.lots[i],
        person = lot && next.players.find((p) => p.id === lot.owner)
      flag.visible = !!person
      if (!person) return
      const color = colors[person.color]
      for (const item of [edge, cloth]) {
        if (!item.userData.personal) {
          item.material = item.material.clone()
          item.userData.personal = true
        }
        item.material.color.set(color)
      }
      levels.forEach((level, j) => (level.visible = j < lot.level))
      if (lot.level !== old.lots[i]?.level && !reduced.matches) cheer(i)
    })
  }
  update(room)
  let step = -1,
    wasDetailed = false,
    lastView = ''
  const projected = new T.Vector3()
  function align(el: HTMLElement, v: T.Vector3) {
    const point = nav.project(projected.copy(v))
    const shown = nav.contains(point)
    if (el.hidden === shown) el.hidden = !shown
    if (shown)
      el.style.transform =
        'translate3d(' + point.x.toFixed(1) + 'px,' + point.y.toFixed(1) + 'px,0) translate(-50%,-50%)'
  }
  function skip() {
    animation = null
    setCue(null)
    nav.reset()
  }
  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    const elapsed = now - prevTime
    if (!width || !height || document.hidden || elapsed < (animation ? 12 : reduced.matches ? 40 : 21)) return
    const dt = Math.min(0.14, elapsed / 1000)
    prevTime = now
    if (!reduced.matches) time += dt
    sea.material.uniforms.clock.value = time
    animateTown(time)
    for (const obj of Object.values(vehicles)) obj.visible = false
    pieces.forEach((m) => {
      m.outer.visible = false
      m.token.visible = false
    })
    const active = room.players[room.turn]
    const a = animation,
      ms = a ? now - a.start : 0
    const follow = a && room.players.find((p) => p.id === a.trip.id)
    if (a) {
      if (!follow || ms >= a.dice + a.walk + a.flight + a.pause) {
        animation = null
        step = -1
        if (nav.follow) {
          if (room.stage === 'buy') nav.focus(center(active.pos), 10.45)
          else nav.reset()
        }
        setCue(null)
      } else
        setCue(
          ms < a.dice
            ? 'dice'
            : ms < a.dice + a.walk
              ? 'walk'
              : ms < a.dice + a.walk + a.flight
                ? 'travel'
                : 'event',
        )
    }
    const markerAt = pos(0, 0, 0)
    const lastWalker = animation && cue !== 'dice' ? follow : null
    for (const p of room.players) {
      if (p.out && p !== lastWalker) continue
      const { outer, body, head, limbs, token } = pieces[p.color]
      const peers = room.players.filter((other) => !other.out && other.pos === p.pos)
      const ix = peers.findIndex((other) => other.id === p.id)
      const rest = offset(p.pos, Math.max(0, ix), peers.length)
      token.position.copy(rest).y += 0.098
      const loc = rest.clone()
      let yaw = nav.angle,
        hop = 0,
        walking = false,
        ride = false
      const phase = time * 2.693 + p.color
      const size = peers.length > 3 ? 0.778 : peers.length > 1 && p.pos !== 0 ? 0.883 : 1.03
      let scale = size
      if (a && p === follow && animation) {
        const path = a.trip.path ?? []
        if (cue === 'dice' && a.walk) {
          loc.copy(at[a.trip.from])
          token.position.copy(loc).y += 0.08
        }
        if (cue === 'walk' && path.length) {
          walking = true
          const f = clamp((ms - a.dice) / 208, 0, path.length - 0.001)
          const i = Math.floor(f),
            t = f - i
          if (step !== i) {
            step = i
            chime('step')
          }
          const before = i ? at[path[i - 1]] : at[a.trip.from]
          const next = i === path.length - 1 && !a.flight ? rest : at[path[i]]
          loc.lerpVectors(before, next, ease(t))
          hop = Math.sin(t * Math.PI) * 0.666
          yaw = Math.atan2(next.x - before.x, next.z - before.z)
          token.position.copy(loc).y += 0.08
          if (nav.follow) nav.focus(loc, 13.5)
        }
        if (cue === 'travel' && a.trip.travel !== undefined) {
          ride = true
          const t = ease(clamp((ms - a.dice - a.walk) / a.flight, 0, 1))
          const from = at[a.trip.travel]
          const kind = journeys[a.trip.travel].vehicle
          const vehicle = vehicles[kind]
          const dist = from.distanceTo(rest)
          const swing = Math.sin(t * Math.PI)
          loc.lerpVectors(from, rest, t)
          loc.x += swing * 1.9
          loc.y += swing * (kind === 'boat' ? 1.12 : Math.min(8, dist * 0.25 + 2))
          loc.z += swing * (kind === 'boat' ? 5.2 : 1.5)
          yaw = Math.atan2(rest.x - from.x, rest.z - from.z)
          if (kind === 'boat') {
            const waterway = cruises[a.trip.travel]
            loc.copy(waterway.getPointAt(t))
            const forward = waterway.getTangentAt(t)
            yaw = Math.atan2(forward.x, forward.z)
            loc.y = -0.097 + Math.sin(t * tau * 3) * 0.064
          }
          vehicle.visible = true
          vehicle.position.copy(loc).y += 0.285
          vehicle.rotation.set(-0.14 * Math.cos(Math.PI * t), yaw, swing * 0.235, 'YXZ')
          loc.y += kind === 'plane' ? 0.641 : 0.31
          if (kind === 'balloon') loc.z += 0.393
          else yaw = nav.angle
          scale = 0.67
          if (nav.follow) nav.focus(loc, kind === 'balloon' ? 14 : kind === 'boat' ? 10 : 12)
        }
        if (cue === 'event' && nav.follow) nav.focus(loc, 10.1)
      }
      token.visible = !ride
      outer.visible = true
      outer.position.copy(loc).y += 0.305 + hop
      outer.scale.setScalar(scale)
      outer.rotation.y = yaw
      body.rotation.z = Math.sin(phase) * (walking ? 0.117 : 0.039)
      head.rotation.y = 0.095 * Math.sin(phase * 0.74)
      head.position.y = 1.04 + Math.sin(phase) * 0.03
      for (const { foot, arm, side } of limbs) {
        const stride = side * Math.sin(walking ? time * 16 : phase)
        foot.rotation.x = walking ? stride * 0.849 : 0
        arm.rotation.x = walking ? -stride * 0.845 : stride * 0.137
        arm.rotation.z = side * (time - celebrate < 1 && partyAt === p.pos ? 2.27 : 0.099)
      }
      if (p === (lastWalker || active)) {
        markerAt.copy(outer.position).y += 1.905 * scale
        glow.position.copy(token.position).y += 0.079
        glow.scale.setScalar(0.84 + 0.034 * Math.sin(phase))
      }
    }
    glow.visible = room.status !== 'finished' && cue !== 'travel'
    const progress = (time - celebrate) / 1.667
    confetti.forEach((bit, i) => {
      bit.visible = progress < 1 && !reduced.matches
      if (!bit.visible) return
      const angle = i * 2.39996
      const r = progress * (1 + (i % 5) * 0.42)
      bit.position
        .copy(at[partyAt])
        .add(pos(Math.sin(angle) * r, 0.2 + progress * (1 - progress) * (12 + (i % 9)), Math.cos(angle) * r))
      bit.rotation.set(angle + time * 4, angle, time * 5)
    })
    if (!reduced.matches && !room.last && !nav.interacted && time < 3.5 && nav.follow) nav.intro(time)
    nav.tick(dt)
    const detailed = nav.detail && !!(room.last || nav.interacted)
    if (detailed !== wasDetailed) {
      stage.classList.toggle('detailed', detailed)
      wasDetailed = detailed
    }
    const view =
      nav.camera.projectionMatrix.elements.join(',') +
      nav.camera.matrixWorld.elements.map((n) => n.toFixed(4)).join(' ') +
      width +
      ' ' +
      height
    if (view !== lastView) {
      icons.forEach((icon, i) => align(icon, at[i]))
      lastView = view
    }
    if (room.status === 'finished' || cue === 'dice' || cue === 'travel') label.hidden = true
    else align(label, markerAt)
    renderer.setViewport(0, 0, width, height)
    renderer.clear()
    renderer.render(scene, nav.camera)
    if (a && cue === 'dice') dice.draw(renderer, a.trip.dice, ms / a.dice, dx, dy, w, h)
  }
  tick(prevTime + 32)
  return {
    update,
    nav,
    skip,
    preview: (way?: Way) => {
      hover = way
      drawRoutes()
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      nav.dispose()
      for (const { cloth, edge } of ownership) {
        if (cloth.userData.personal) {
          cloth.material.dispose()
          edge.material.dispose()
        }
      }
      sea.material.dispose()
      sea.geometry.dispose()
      shadow.dispose()
      k.dispose()
      renderer.dispose()
    },
  }
}
