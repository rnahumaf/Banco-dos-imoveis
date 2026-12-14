import * as T from 'three'
import { board, colors, ranking, regionOf, type Room } from '../../shared/game'
import { shoreline, hazards, lantern } from './ambience'
import { journeys, exits, type Trip, type Way } from '../../shared/routes'
import { chime, footstep, soundtrack } from '../audio'
import { character, balloon, boat, plane } from './characters'
import { signsFor } from './deeds'
import { changeInProperty } from '../ownership'
import type { Special } from '../../shared/attractions'
import { group, kit, pos, tau } from './model'
import { worldScale } from './layout'
import { Roam, viewpoint } from './roam'
import { controls } from './controls'
import { addresses, doorsteps, nodes as at, link, facing, waiting, plaza } from './streets'
import { padHeight } from './seals'
import { floorArrow } from './paving'
import { landscape, ocean } from './scenery'
import { Navigation, clamp, type MapCommand } from './navigation'
import { diceOverlay } from './dice'

export type Cue =
  | 'dice'
  | 'walk'
  | 'travel'
  | 'event'
  | { tile: number; title: string; special?: Special; fire?: boolean }
  | null
type Animation = { trip: Trip; start: number; dice: number; walk: number; flight: number; pause: number }
const stepTime = 910
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const ease = (t: number) => t * t * (3 - 2 * t)
export function createMap(
  canvas: HTMLCanvasElement,
  stage: HTMLElement,
  room: Room,
  onCue: (cue: Cue) => void,
  session: { id: string; arrive: (index: number) => boolean; proximity: (near: boolean) => void },
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const k = kit(),
    actors = kit(),
    scene = new T.Scene(),
    nav = new Navigation(stage)
  const walk = new Roam()
  const input = controls(
    stage,
    () => !cue && room.stage === 'explore' && room.players[room.turn].id === session.id,
  )
  let near = true
  const aim = pos(0, 0, 0)
  const setNear = (ready: boolean) => {
    if (ready === near) return
    near = ready
    session.proximity(ready)
  }
  renderer.autoClear = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const light = new T.DirectionalLight('#fff2d6', 2.19)
  light.position.set(-32, 58, 27)
  light.castShadow = true
  const shadow = light.shadow
  Object.assign(shadow.camera, { left: -56, right: 56, top: 56, bottom: -56, near: 0.5, far: 153 })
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
  const sea = ocean(k)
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
  for (const route of Object.values(cruises)) for (const p of route.points) p.multiplyScalar(worldScale)
  const city = landscape(k, scene)
  const coast = shoreline(k, scene),
    weather = hazards(k, scene),
    fire = lantern(k, scene)
  const dice = diceOverlay(k)
  const vehicles = {
    balloon: k.batch(balloon(k, scene, 0, 0, 0, 0.882), false),
    boat: k.batch(boat(k, scene, 0, 0, 0, 1.247), false),
    plane: k.batch(plane(k, scene), false),
  }
  const icons = Array.from(stage.querySelectorAll<HTMLElement>('[data-stop]'))
  const label = stage.querySelector<HTMLElement>('[data-marker]')!
  const glow = group(scene)
  k.ring(glow, '#fff9db', 0, 0, 0, 0.768, 0.047).scale.z = 0.043
  const contact = new T.MeshBasicMaterial({
    color: '#342628',
    opacity: 0.235,
    transparent: true,
    depthWrite: false,
  })
  const pieces = colors.map((_, index) => {
    const actor = character(actors, scene, index)
    const token = group(scene)
    const shadow = new T.Mesh(
      k.geometry('contact', () => new T.CircleGeometry(0.48, 24)),
      contact,
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.scale.y = 0.8
    token.add(shadow)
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
  const ownership = signsFor(k, scene)
  // Um toque na própria placa abre a mesma ficha do selo no piso.
  function selectSign(event: MouseEvent) {
    if (event.target !== stage || event.defaultPrevented || cue || nav.aerial || room.stage === 'route')
      return
    const bounds = canvas.getBoundingClientRect()
    const i = ownership.pick(
      nav.camera,
      (2 * (event.clientX - bounds.x)) / bounds.width - 1,
      1 - (2 * (event.clientY - bounds.y)) / bounds.height,
    )
    if (i !== undefined) icons[i]?.click()
  }
  stage.addEventListener('click', selectSign)
  let revealUntil = 0,
    revealStarted = 0
  const noteGroup = group(scene)
  const notes = Array.from({ length: 7 }, (_, i) => {
    const note = group(noteGroup)
    const paint = i % 2 ? '#ffbb22' : '#fff5ba'
    k.bulb(note, paint, -0.114, 0, 0, 0.15, 0.115, 0.09)
    k.box(note, paint, 0, 0.24, 0, 0.064, 0.53, 0.064)
    k.box(note, paint, 0.098, 0.42, 0, 0.25, 0.095, 0.074).rotation.z = -0.46
    return note
  })
  const signs = Array.from(stage.querySelectorAll<HTMLElement>('[data-fork]'))
  const markers = [floorArrow(k, scene, 0), floorArrow(k, scene, 1)]
  let hover: Way | undefined
  function drawRoutes() {
    const i = room.players[room.turn].pos
    markers.forEach((marker, n) => {
      marker.root.visible = room.stage === 'route' && !nav.aerial
      if (room.stage === 'route') marker.place(link(i, exits(i)[n]), hover === n)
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
    if (value === 'walk') step = -1
    if (value === 'travel' && room.last?.travel !== undefined) chime(journeys[room.last.travel].vehicle)
    if (value === 'event') {
      const bad = !!room.last?.event?.disaster || (room.last?.event?.amount ?? 0) < 0
      chime(bad ? 'loss' : 'bonus')
      if (!bad) cheer(room.players.find((p) => p.id === room.last?.id)?.pos ?? 0)
    }
    onCue(value)
  }
  function update(next: Room) {
    const old = room
    room = next
    walk.reset(next)
    const last = next.last
    const isNew = !!last && last.n !== old.last?.n
    const previous = isNew ? 0 : (old.last?.path?.length ?? 0)
    const confirmed = !!old.walk && last?.free && !next.walk && last.n === old.last?.n
    // O percurso livre já aconteceu no mundo. Não o reproduza depois da interação.
    const entering = !!next.walk && (isNew || !old.walk || next.walk.tiles.length > old.walk.tiles.length)
    const steps = entering
      ? next.walk!.tiles.slice(isNew ? 0 : (old.walk?.tiles.length ?? 0), next.walk!.index + 1)
      : confirmed
        ? []
        : (last?.path?.slice(previous) ?? [])
    const disaster = last?.event?.disaster && (isNew || !old.last?.event?.disaster)
    if (last && (isNew || steps.length || disaster || (confirmed && !!last.event))) {
      revealUntil = 0
      if (!nav.aerial) nav.reset()
      if (!reduced.matches) {
        const from =
          entering && !isNew && old.walk
            ? old.players[old.turn].pos
            : previous
              ? last.path![previous - 1]
              : last.from
        animation = {
          trip: { ...last, from, path: steps },
          start: performance.now(),
          dice: isNew ? 1010 : 0,
          walk: steps.length * stepTime,
          flight: (steps.length || confirmed) && last.travel !== undefined ? 2280 : 0,
          pause: disaster ? 2350 : last.event ? 1550 : 0,
        }
        setCue(isNew ? 'dice' : steps.length ? 'walk' : animation.flight ? 'travel' : 'event')
      }
    }
    if (next.status === 'finished' && old.status !== 'finished') cheer(ranking(next)[0].pos)
    if (old.turn !== next.turn && !nav.aerial) nav.reset()
    hover = undefined
    drawRoutes()

    renderer.shadowMap.needsUpdate = true
    city.update(next)
    ownership.update(next)
    const change = changeInProperty(old, next)
    const report = next.report
    if (
      report?.fire &&
      report.tile !== undefined &&
      report.turn !== old.report?.turn &&
      !reduced.matches &&
      !nav.aerial &&
      next.status === 'playing'
    ) {
      animation = null
      nav.reset()
      revealStarted = performance.now()
      revealUntil = revealStarted + 4000
      setCue({ title: report.title, tile: report.tile, fire: true })
      return
    }
    if (change && !reduced.matches && !animation && !nav.aerial && next.status === 'playing') {
      nav.reset()
      if (!next.lots[change.tile].mortgage) cheer(change.tile)
      revealStarted = performance.now()
      revealUntil = revealStarted + (change.special ? 3900 : 2200)
      setCue(change)
    }
  }
  let paletteKey = ''
  function highlight(colors: (string | null)[] | null, people = false) {
    const key = (people ? 'jogadores' : '') + (colors?.join('|') ?? '')
    if (key === paletteKey) return
    paletteKey = key
    k.highlight(colors)
    city.highlight(colors)
    actors.highlight(people ? null : colors)
    light.color.set(colors ? '#ffffff' : '#fff2d6')
    sky.color.set(colors ? '#ffffff' : '#fffcf5')
    sky.groundColor.set(colors ? '#cecece' : '#acc8e8')
    rim.color.set(colors ? '#ebebeb' : '#ffecbf')

    renderer.shadowMap.needsUpdate = true
  }
  update(room)
  let step = -1,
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
  // Projeta também o contorno da seta para que ponta e cauda aceitem toques em qualquer zoom.
  const vertex = new T.Vector3()
  function alignChoice(el: HTMLElement, marker: (typeof markers)[number]) {
    align(el, marker.anchor)
    if (el.hidden) return
    marker.root.updateMatrixWorld()
    let x = 22,
      y = 22
    for (const v of marker.outline) {
      nav.project(vertex.copy(v).applyMatrix4(marker.root.matrixWorld))
      x = Math.max(x, Math.abs(vertex.x - projected.x))
      y = Math.max(y, Math.abs(vertex.y - projected.y))
    }
    el.style.width = Math.ceil(x * 2) + 'px'
    el.style.height = Math.ceil(y * 2) + 'px'
  }
  function skip() {
    animation = null
    revealUntil = 0
    setCue(null)
    if (!nav.aerial) nav.reset()
  }
  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    const elapsed = now - prevTime
    if (!width || !height || document.hidden || elapsed < (animation ? 12 : reduced.matches ? 40 : 21)) return
    const dt = Math.min(0.14, elapsed / 1000)
    prevTime = now
    if (!reduced.matches) time += dt
    sea.material.uniforms.clock.value = time
    city.animate(time)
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
    if (cue && typeof cue === 'object' && now >= revealUntil) setCue(null)
    const exploring = room.stage === 'explore' && room.walk && !cue
    const own = active.id === session.id
    if (exploring) {
      const axis = input.read(nav.angle)
      const foot = walk.step(Math.min(0.095, dt), axis)
      if (foot && !reduced.matches) footstep(false, Math.floor(walk.stride / Math.PI) % 2 === 0)
      if (
        own &&
        walk.requested === undefined &&
        walk.index !== room.walk!.index &&
        session.arrive(walk.index)
      ) {
        walk.requested = walk.index
      }
      setNear(walk.near && walk.index === room.walk!.index && walk.requested === undefined && !walk.walking)
    } else {
      input.clear()
      setNear(true)
    }
    const reveal = cue && typeof cue === 'object' ? cue.tile : undefined
    const effect = cue && typeof cue === 'object' ? cue.special : undefined
    const showTime = now - revealStarted
    fire(
      cue && typeof cue === 'object' && cue.fire && !nav.aerial ? addresses[cue.tile].pos : undefined,
      showTime / 1000,
    )
    const spread = effect?.moves?.length ? ease(clamp((3100 - showTime) / 1100, 0, 1)) : 0
    noteGroup.visible = effect?.tile === 2 && !nav.aerial
    if (noteGroup.visible)
      notes.forEach((note, i) => {
        const u = ((showTime + 260 * i) % 1850) / 1850
        const angle = i * 2.4 + u * 1.2
        note.position.copy(at[2]).add(pos(2.3 * Math.cos(angle), 1.35 + 3.6 * u, 2.3 * Math.sin(angle)))
        note.scale.setScalar(1.15 * Math.sin(Math.PI * u))
        note.quaternion.copy(nav.camera.quaternion)
        note.rotateZ(0.25 * Math.cos(4 * u + i))
      })
    let musicTile =
      reveal ?? (animation && cue === 'dice' ? animation.trip.from : (follow?.pos ?? active.pos))
    const markerAt = pos(0, 0, 0)
    const lastWalker = animation
      ? follow
      : reveal !== undefined
        ? room.players.find((p) => p.pos === reveal && p.id === (effect?.owner ?? room.last?.id))
        : null
    for (const p of room.players) {
      if (p.out && p !== lastWalker) continue
      const { outer, body, head, limbs, token } = pieces[p.color]
      const lead = p === (lastWalker || active)
      const peers = room.players.filter(
        (other) => !other.out && other !== (lastWalker || active) && other.pos === p.pos,
      )
      const slot = Math.max(0, peers.indexOf(p))
      const rest = lead ? at[p.pos] : waiting[p.pos][slot]
      const loc = rest.clone()
      loc.y += padHeight
      let yaw = lead ? facing[p.pos] : Math.atan2(at[p.pos].x - loc.x, at[p.pos].z - loc.z)
      let stridePhase = 0,
        walking = false,
        ride = false
      const phase = time * 2.693 + p.color
      let scale = lead ? 1 : 0.73
      if (lead && exploring) {
        loc.copy(walk.point)
        yaw = walk.heading
        walking = walk.walking
        stridePhase = walk.stride
      } else if (lead && room.stage === 'roll' && !cue) yaw = viewpoint(p.pos)
      if (a && p === follow && animation) {
        const path = a.trip.path ?? []
        if (cue === 'dice' && a.walk) {
          loc.copy(at[a.trip.from])
          yaw = facing[a.trip.from]
          loc.y += padHeight
        }
        if (cue === 'walk' && path.length) {
          walking = true
          const f = clamp((ms - a.dice) / stepTime, 0, path.length - 0.0001)
          const i = Math.floor(f),
            t = f - i
          const from = i ? path[i - 1] : a.trip.from
          const road = link(from, path[i])
          const along = t * road.length
          loc.copy(road.point(along))
          const near = Math.min(along, road.length - along)
          loc.y += padHeight * clamp((3.1 - near) / 0.24, 0, 1)
          const incoming = i ? link(i === 1 ? a.trip.from : path[i - 2], from).heading : facing[from]
          const outgoing = i + 1 < path.length ? link(path[i], path[i + 1]).heading : facing[path[i]]
          const turn = (a: number, b: number, t: number) =>
            a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * ease(clamp(t, 0, 1))
          yaw =
            t < 0.5
              ? turn(incoming, road.heading, i ? 0.5 + 2.3 * t : 4 * t)
              : turn(road.heading, outgoing, (t - 0.76) * (i + 1 < path.length ? 2.08 : 4.17))
          // O pé toca o piso no ponto mais baixo do movimento vertical.
          stridePhase = f * Math.PI * 4
          const contactIndex = Math.floor(f * 4 + 0.5)
          if (step !== contactIndex) {
            step = contactIndex
            if (step > 0) footstep(road.bridge && near > plaza, step % 2 === 0)
          }
          musicTile = t < 0.5 ? from : path[i]
        }
        if (cue === 'travel' && a.trip.travel !== undefined) {
          ride = true
          const t = ease(clamp((ms - a.dice - a.walk) / a.flight, 0, 1))
          const from = at[a.trip.travel]
          if (t < 0.5) musicTile = a.trip.travel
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
          else yaw = vehicle.rotation.y
          scale = 0.67
          nav.chase(loc, yaw, kind === 'balloon' ? 13 : 10.5, kind === 'balloon' ? 1.55 : 1, 0.65)
        }
      }
      // O concerto e o bondinho usam as ruas nos dois sentidos. Ao chegar, cada um ocupa a sua vaga.
      const march = effect?.moves?.find((m) => m.id === p.id)
      if (march) {
        const f = Math.max(0, (showTime - 65 * p.color) / 380)
        const index = Math.floor(f)
        if (index < march.path.length) {
          const from = index ? march.path[index - 1] : march.from
          const to = march.path[index]
          const road = link(from, to) ?? link(to, from)
          const t = f - index
          const s = (road.i === from ? t : 1 - t) * road.length
          const point = road.point(s)
          point.y += padHeight * clamp((3.1 - Math.min(s, road.length - s)) / 0.24, 0, 1)
          const settle = index + 1 === march.path.length ? ease(clamp((t - 0.62) / 0.38, 0, 1)) : 0
          loc.lerp(point, 1 - settle)
          yaw = road.heading + (road.i === from ? 0 : Math.PI)
          walking = true
          stridePhase = f * Math.PI * 4
        }
      }
      if (lead && !ride) {
        const fork = room.stage === 'route' && !animation
        // Abre o enquadramento na decisão e quando há muita gente na praça.
        const crowded = peers.length >= 3
        const tile = reveal ?? p.pos
        if (exploring) nav.street(loc, walk.bearing)
        else if (!cue && room.stage === 'roll' && room.status === 'playing') {
          yaw = viewpoint(tile)
          nav.street(loc, yaw)
        } else if (nav.follow && !nav.aerial && !animation && board[tile].price && !fork) {
          nav.frameLot(tile, spread)
          if (!walking && p.pos === tile) yaw = addresses[tile].yaw + Math.PI
        } else if (walking) nav.chase(loc, yaw, 9.6, 0.95, 1.7)
        else if (fork)
          nav.chase(loc, yaw, crowded ? 11.46 : 10.35, 0.65, crowded ? 1.35 : 1.81, crowded ? 0.595 : 0.525)
        else if (crowded) nav.chase(loc, yaw, 10.25, 0.76, 0.83, 0.51)
        else nav.chase(loc, yaw, 8.6, 0.96, 1.08)
      }
      const gait = Math.sin(stridePhase)
      const bounce = walking ? 0.047 * Math.abs(Math.cos(stridePhase)) : 0
      token.visible = !ride
      token.position.copy(loc).y += 0.022
      token.scale.setScalar(scale)
      outer.visible = true
      outer.position.copy(loc)
      body.position.y = 0.115 + bounce
      outer.scale.setScalar(scale)
      outer.rotation.y = yaw
      body.rotation.z = walking ? gait * 0.066 : 0.023 * Math.sin(phase)
      body.rotation.x = walking ? 0.085 : 0
      head.rotation.y = walking ? -0.04 * gait : 0.105 * Math.sin(phase * 0.74)
      head.position.y = 1.04 + (walking ? 0.02 : Math.sin(phase) * 0.027)
      for (const { foot, arm, side } of limbs) {
        const stride = side * gait
        const lift = walking ? Math.max(0, -side * Math.cos(stridePhase)) : 0
        foot.rotation.x = lift * 0.38
        foot.position.y = 0.282 + lift * 0.143
        foot.position.z = walking ? -stride * 0.259 : 0
        arm.rotation.x = walking ? -stride * 1.05 : side * Math.sin(phase) * 0.137
        arm.rotation.z = side * (time - celebrate < 1 && partyAt === p.pos ? 2.27 : 0.099)
      }
      if (lead) {
        markerAt.copy(outer.position).y += 1.98 * scale
        glow.position.copy(token.position).y += 0.007
      }
    }
    glow.visible = room.status !== 'finished' && !nav.aerial && !cue
    const progress = (time - celebrate) / 1.667
    confetti.forEach((bit, i) => {
      bit.visible = progress < 1 && !reduced.matches && !nav.aerial
      if (!bit.visible) return
      const angle = i * 2.39996
      const r = progress * (1 + (i % 5) * 0.42)
      bit.position
        .copy(at[partyAt])
        .add(pos(Math.sin(angle) * r, 0.2 + progress * (1 - progress) * (12 + (i % 9)), Math.cos(angle) * r))
      bit.rotation.set(angle + time * 4, angle, time * 5)
    })
    soundtrack(room.status === 'playing' ? regionOf(nav.focus ?? musicTile) : null)
    nav.tick(dt)
    k.clearDistance.value = nav.nearScenery
    const focus = nav.focus !== undefined ? at[nav.focus] : reveal !== undefined ? at[reveal] : markerAt
    k.cull(nav.camera.position, focus, nav.aerial || nav.camera.position.y > 18)
    const tag = stage.closest('main')?.querySelector<HTMLElement>('[data-npc]')
    if (tag) {
      aim.copy(doorsteps[active.pos]).y += 2.14
      nav.project(aim)
      tag.hidden = nav.aerial || !nav.contains(aim) || !near
      if (!tag.hidden) {
        const half = tag.offsetWidth / 2 + 5
        const x = clamp(aim.x, half, w - half)
        const y = clamp(aim.y - 5, 149, h - 135)
        tag.style.transform =
          'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) translate(-50%,-100%)'
        tag.style.setProperty('--point', clamp(aim.x - x, -half + 22, half - 22) + 'px')
      }
    }
    ownership.draw(nav.camera, nav.nearScenery, nav.aerial)
    coast.update(time, nav.aerial, nav.camera)
    weather(
      cue === 'event' ? a?.trip.event : undefined,
      follow?.pos ?? 0,
      a && a.pause ? clamp((ms - a.dice - a.walk - a.flight) / a.pause, 0, 1) : 0,
    )
    // A troca de "launch" por "3d" no React pode substituir as classes após o primeiro quadro.
    stage.classList.toggle('detailed', nav.detail)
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
    signs.forEach((sign, i) => {
      if (room.stage !== 'route' || cue || nav.aerial) sign.hidden = true
      else alignChoice(sign, markers[i])
      markers[i].root.visible = room.stage === 'route' && !cue && !nav.aerial
    })
    if (nav.aerial && stage.closest('.street-mode .aerial:not(.xray)')) align(label, markerAt)
    else if (room.status === 'finished' || nav.aerial || nav.follow || cue === 'dice' || cue === 'travel')
      label.hidden = true
    else align(label, markerAt)
    renderer.setViewport(0, 0, width, height)
    renderer.clear()
    renderer.render(scene, nav.camera)
    if (a && cue === 'dice') dice.draw(renderer, a.trip.dice, ms / a.dice, dx, dy, w, h)
  }
  tick(prevTime + 32)
  return {
    update,
    highlight,
    nav,
    resize,
    command(key: MapCommand, i?: number) {
      if (key === 'fit' && room.walk && !nav.aerial) walk.bearing = viewpoint(walk.tile)
      nav.command(key, i)
    },
    go(index: number) {
      if (!room.walk || cue || room.players[room.turn].id !== session.id) return
      if (!nav.aerial) nav.reset()
      walk.go(index)
      setNear(false)
    },
    reconcile() {
      if (walk.requested !== undefined && room.walk && room.walk.index !== walk.requested) {
        walk.requested = undefined
        walk.index = room.walk.index
        walk.point.copy(at[walk.tile]).y += padHeight
        walk.go(walk.index)
      }
    },
    skip,
    preview: (way?: Way) => {
      hover = way
      drawRoutes()
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      input.dispose()
      nav.dispose()
      stage.removeEventListener('click', selectSign)
      ownership.dispose()
      contact.dispose()
      for (const arrow of markers) arrow.dispose()
      city.dispose()
      coast.dispose()
      sea.material.dispose()
      sea.geometry.dispose()
      shadow.dispose()
      actors.dispose()
      k.dispose()
      renderer.dispose()
    },
  }
}
