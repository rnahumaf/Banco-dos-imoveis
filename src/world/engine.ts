import * as T from 'three'
import { board, colors, ranking, regionOf, type Room } from '../../shared/game'
import { pendingTurn } from '../../shared/neighborhood'
import { shoreline, hazards, lantern } from './ambience'
import { journeys, exits, type Way } from '../../shared/routes'
import { footstep, soundtrack } from '../audio'
import { character, balloon, boat, plane, type Gesture } from './characters'
import { daylight } from './lighting'
import { visit } from './visit'
import { signsFor } from './deeds'
import { stepTime, type Cue } from '../story'
import { frameScene } from './camera'
import { frameCadence, journeyPose, parade, pathProgress, roadPoint } from './motion'
import { group, kit, pos } from './model'
import { Roam, viewpoint } from './roam'
import { controls } from './controls'
import { addresses, doorsteps, nodes as at, link, facing, waiting, plaza } from './streets'
import { padHeight } from './seals'
import { floorArrow } from './paving'
import { landscape, ocean } from './scenery'
import { Navigation, clamp, type MapCommand } from './navigation'
import { diceOverlay } from './dice'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const ease = (t: number) => t * t * (3 - 2 * t)
const heading = (i: number, j: number) => Math.atan2(at[j].x - at[i].x, at[j].z - at[i].z)
const loss = (room: Room) => !!room.last?.event?.disaster || (room.last?.event?.amount ?? 0) < 0
export function createMap(
  canvas: HTMLCanvasElement,
  stage: HTMLElement,
  room: Room,
  initialCue: Cue | null,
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
  const drawFrame = frameCadence()
  let inside: ReturnType<typeof visit> | undefined
  const input = controls(
    stage,
    () =>
      !cue &&
      !inside &&
      room.status === 'playing' &&
      room.stage === 'explore' &&
      room.players[room.turn].id === session.id,
    () => nav.actorBounds(walk.point),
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
  const sunlight = daylight(k, light, sky, rim)
  const sea = ocean(k)
  scene.add(sea)
  const city = landscape(k, scene)
  nav.roofs = city.roofs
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
  const ownership = signsFor(k, scene, city.roofs)
  // Um toque na própria placa abre a mesma ficha do selo no piso.
  function selectSign(event: MouseEvent) {
    if (
      event.target !== stage ||
      event.defaultPrevented ||
      cue ||
      inside ||
      nav.aerial ||
      room.stage === 'route'
    )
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
  function junction() {
    return (
      room.stage === 'route' ||
      !!(
        room.stage === 'explore' &&
        room.walk &&
        room.last &&
        !room.walk.inside &&
        pendingTurn(room.walk, room.last)
      )
    )
  }
  function drawRoutes() {
    const i = room.players[room.turn].pos
    const fork = junction()
    markers.forEach((marker, n) => {
      marker.root.visible = fork && !nav.aerial && near
      if (fork) marker.place(link(i, exits(i)[n]), hover === n)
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
  let cue: Cue | null = null
  let crowd: ReturnType<typeof parade> | undefined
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
  function update(next: Room, current: Cue | null, initial = false) {
    const changed = next !== room
    const fresh = current?.shot !== cue?.shot
    const old = room
    room = next
    cue = current
    const active = next.players[next.turn]
    const venue =
      !cue && next.stage === 'explore' && active.id === session.id && stage.closest('.street-mode.inside')
        ? next.walk?.inside
        : undefined
    if (inside && (!venue || inside.tile !== venue.tile || inside.color !== active.color)) {
      inside.dispose()
      inside = undefined
      lastView = ''
      renderer.shadowMap.needsUpdate = true
    }
    if (venue) {
      if (!inside) {
        inside = visit(canvas, venue.tile, active.color)
        input.clear()
        for (const sign of signs) sign.hidden = true
        label.hidden = true
      }
      inside.update(venue)
    }
    nav.lock(!!inside || !!cue)
    if (changed || initial) {
      walk.reset(next)
      if (old.turn !== next.turn || old.last?.n !== next.last?.n || old.stage !== next.stage) input.clear()
      if (next.status === 'finished' && old.status !== 'finished') cheer(ranking(next)[0].pos)
      if (old.turn !== next.turn && !nav.aerial) nav.reset()
      if (initial || !inside) {
        if (
          initial ||
          old.players[old.turn].pos !== active.pos ||
          JSON.stringify(old.lots) !== JSON.stringify(next.lots)
        )
          renderer.shadowMap.needsUpdate = true
        city.update(next)
        ownership.update(next)
      }
    }
    if (fresh) {
      input.clear()
      stage.classList.toggle('moving', !!cue)
      if (!nav.aerial) nav.reset()
      step = -1
      const shot = cue?.shot
      const special = shot?.special
      crowd = special?.moves?.length ? parade(special, next.players) : undefined
      if (shot && !cue?.reduced && (shot.kind === 'attraction' || (shot.kind === 'event' && !loss(next))))
        cheer(shot.tile)
    }
    hover = undefined
    drawRoutes()
  }
  let paletteKey = ''
  function highlight(colors: (string | null)[] | null, people = false) {
    const key = (people ? 'jogadores' : '') + (colors?.join('|') ?? '')
    if (key === paletteKey) return
    paletteKey = key
    k.highlight(colors)
    city.highlight(colors)
    actors.highlight(people ? null : colors)

    renderer.shadowMap.needsUpdate = true
  }
  let step = -1,
    lastView = ''
  update(room, initialCue, true)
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
  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    if (!width || !height || document.hidden) return
    const activeMotion = inside
      ? inside.active
      : input.active ||
        walk.walking ||
        walk.travelling ||
        nav.active ||
        !!(cue && !cue.ready) ||
        (!reduced.matches && time - celebrate < 1.667)
    if (!drawFrame(now, activeMotion, reduced.matches)) return
    const elapsed = now - prevTime
    const dt = Math.min(0.14, elapsed / 1000)
    prevTime = now
    if (!reduced.matches) time += dt
    else celebrate = -10
    if (inside) {
      stage.classList.add('detailed')
      soundtrack(regionOf(inside.tile))
      renderer.setViewport(0, 0, width, height)
      inside.draw(renderer, dt, time, reduced.matches)
      return
    }
    k.clock.value = time
    city.animate(time)
    for (const obj of Object.values(vehicles)) obj.visible = false
    pieces.forEach((m) => {
      m.outer.visible = false
      m.token.visible = false
    })
    const active = room.players[room.turn]
    const shot = cue?.shot
    const ms = cue?.clock.ms ?? 0
    const fraction = shot ? ms / shot.duration : 0
    const follow = shot && room.players.find((p) => p.id === shot.actor)
    const exploring = room.status === 'playing' && room.stage === 'explore' && room.walk && !cue
    const own = active.id === session.id
    if (exploring) {
      const axis = input.read(nav.angle)
      const paused =
        own &&
        !walk.following &&
        (!!document.querySelector('dialog[open]') ||
          !stage.closest('.street-mode') ||
          !!stage.closest('.xray'))
      const foot = walk.step(paused ? 0 : Math.min(0.095, dt), axis)
      if (foot && !reduced.matches) footstep(walk.onBridge, walk.rightFoot)
      if (own && !paused) walk.submit(session.arrive)
      setNear(walk.near && walk.index === room.walk!.index && walk.requested === undefined && !walk.walking)
    } else {
      input.clear()
      setNear(true)
    }
    const reveal = shot?.tile
    const fork =
      !cue && near && junction() && (room.stage === 'route' || (own && !!stage.closest('.street-mode')))
    const effect = shot?.kind === 'attraction' ? shot.special : undefined
    const progressOnRoad =
      shot?.kind === 'deed' ? 0 : clamp((ms - 360) / Math.max(1, (shot?.duration ?? 0) - 1160), 0, 1)
    // O plano de acompanhamento mostra quem vem de longe antes do corte para a praça.
    const guest = effect?.moves?.find((m) => m.path.length >= 3)
    const crossing = guest && fraction < 0.57 ? crowd?.(guest.id, progressOnRoad) : undefined
    const showTime = ms
    fire(
      shot?.fire && !cue?.reduced && !nav.aerial ? addresses[shot.tile].pos : undefined,
      ms / 1000,
      shot ? city.roofs[shot.tile] : 0,
    )
    noteGroup.visible = effect?.tile === 2 && !nav.aerial && !cue?.reduced && !cue?.ready
    if (noteGroup.visible)
      notes.forEach((note, i) => {
        const u = ((showTime + 260 * i) % 1850) / 1850
        const angle = i * 2.4 + u * 1.2
        note.position.copy(at[2]).add(pos(1.48 * Math.cos(angle), 2.16 + 2.8 * u, 1.48 * Math.sin(angle)))
        note.scale.setScalar(1.15 * Math.sin(Math.PI * u))
        note.quaternion.copy(nav.camera.quaternion)
        note.rotateZ(0.25 * Math.cos(4 * u + i))
      })
    let musicTile = reveal ?? active.pos
    const markerAt = pos(0, 0, 0)
    const lastWalker = follow
    for (const p of room.players) {
      if (p.out && p !== lastWalker) continue
      const { outer, pose, token } = pieces[p.color]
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
      let scale = lead ? 1 : 0.73
      if (lead && exploring) {
        loc.copy(walk.point)
        yaw = walk.heading
        walking = walk.walking
        stridePhase = walk.stride
      } else if (lead && room.stage === 'roll' && !cue) yaw = viewpoint(p.pos)
      if (shot && lead) {
        const path = shot.path ?? []
        if (shot.kind === 'dice' || shot.kind === 'departure') {
          loc.copy(at[shot.tile]).y += padHeight
          yaw = viewpoint(shot.tile)
        }
        if (shot.kind === 'talk') {
          loc.copy(walk.point)
          yaw = Math.atan2(doorsteps[shot.tile].x - loc.x, doorsteps[shot.tile].z - loc.z)
        }
        if (shot.kind === 'walk' && path.length) {
          walking = ms < path.length * stepTime
          const f = Math.min(path.length - 0.0001, pathProgress(ms / stepTime, path.length))
          const i = Math.floor(f),
            t = f - i
          const from = i ? path[i - 1] : shot.tile
          const road = link(from, path[i]) ?? link(path[i], from)
          const direction = heading(from, path[i])
          const along = t * road.length
          loc.copy(roadPoint(from, path[i], t))
          const near = Math.min(along, road.length - along)
          const incoming = i ? heading(i === 1 ? shot.tile : path[i - 2], from) : facing[from]
          const outgoing = i + 1 < path.length ? heading(path[i], path[i + 1]) : facing[path[i]]
          const turn = (a: number, b: number, t: number) =>
            a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * ease(clamp(t, 0, 1))
          yaw =
            t < 0.5
              ? turn(incoming, direction, i ? 0.5 + 2.3 * t : 4 * t)
              : turn(direction, outgoing, (t - 0.76) * (i + 1 < path.length ? 2.08 : 4.17))
          // O pé toca o piso no ponto mais baixo do movimento vertical.
          stridePhase = f * Math.PI * 4
          const contactIndex = Math.floor(f * 4 + 0.5)
          if (step !== contactIndex) {
            step = contactIndex
            if (step > 0) footstep(road.bridge && near > plaza, step % 2 === 0)
          }
          musicTile = t < 0.5 ? from : path[i]
        }
        if (shot.kind === 'travel' && room.last?.travel !== undefined && fraction < 0.79) {
          ride = true
          const origin = room.last.travel
          if (fraction < 0.43) musicTile = origin
          const kind = journeys[origin].vehicle
          const vehicle = vehicles[kind]
          const pose = journeyPose(origin, clamp(fraction / 0.79, 0, 1))
          yaw = pose.yaw
          vehicle.visible = true
          vehicle.position.copy(pose.point)
          vehicle.rotation.set(pose.pitch, pose.yaw, pose.roll, 'YXZ')
          // O passageiro acompanha a inclinação do veículo. No avião ele fica dentro da cabine.
          const seat = kind === 'boat' ? pos(0, 0.34, 0.64) : pos(0, 0.445, 0)
          loc.copy(seat.multiply(vehicle.scale).applyQuaternion(vehicle.quaternion).add(vehicle.position))
          scale = kind === 'plane' ? 0 : kind === 'boat' ? 0.43 : 0.265
        }
      }
      const march = crowd?.(p.id, progressOnRoad)
      if (march) {
        loc.copy(march.point)
        walking = march.walking
        if (walking) {
          yaw = march.yaw
          stridePhase = march.stride
        } else if (!lead) {
          const origin =
            shot?.kind === 'deed' ? (shot.special?.moves?.find((m) => m.id === p.id)?.from ?? p.pos) : p.pos
          yaw = Math.atan2(at[origin].x - loc.x, at[origin].z - loc.z)
        }
      }
      if (lead && cue) {
        if (
          !ride &&
          !walking &&
          shot?.kind !== 'talk' &&
          shot?.kind !== 'walk' &&
          shot?.kind !== 'dice' &&
          shot?.kind !== 'departure'
        )
          yaw = addresses[p.pos].yaw + Math.PI
        frameScene(nav, cue, loc, yaw, w, h, room.last?.travel, guest?.from, crossing?.point)
      } else if (lead) {
        // Abre o enquadramento na decisão e quando há muita gente na praça.
        const crowded = peers.length >= 3
        const tile = reveal ?? p.pos
        if (fork) {
          yaw = facing[tile]
          nav.chase(
            at[tile],
            yaw,
            crowded ? 11.46 : 10.35,
            0.65,
            crowded ? 1.35 : 1.81,
            crowded ? 0.595 : 0.525,
          )
        } else if (exploring) nav.street(loc, walk.bearing, walking && walk.travelling && !reduced.matches)
        else if (!cue && room.stage === 'roll' && room.status === 'playing') {
          yaw = viewpoint(tile)
          nav.street(loc, yaw)
        } else if (nav.follow && !nav.aerial && board[tile].price && !fork) {
          nav.frameLot(tile)
          if (!walking && p.pos === tile) yaw = addresses[tile].yaw + Math.PI
        } else if (walking) nav.chase(loc, yaw, 9.6, 0.95, 1.7)
        else if (crowded) nav.chase(loc, yaw, 10.25, 0.76, 0.83, 0.51)
        else nav.chase(loc, yaw, 8.6, 0.96, 1.08)
      }
      token.visible = !ride
      token.position.copy(loc).y += 0.022
      token.scale.setScalar(scale)
      outer.visible = scale > 0
      outer.position.copy(loc)
      outer.scale.setScalar(scale)
      let gesture: Gesture | undefined
      let progress = fraction
      if (!walking && !ride) {
        if (lead && shot?.kind === 'dice') gesture = 'throw'
        else if (lead && shot?.kind === 'talk') gesture = 'wave'
        else if (partyAt === p.pos && time - celebrate < 1.42) {
          gesture = 'celebrate'
          progress = (time - celebrate) / 1.42
        } else if (lead && (shot?.fire || (shot?.kind === 'event' && loss(room)))) gesture = 'loss'
        else if (lead && shot?.card) gesture = 'nod'
      }
      pose({
        dt,
        time,
        reduced: reduced.matches,
        yaw,
        walking,
        stride: stridePhase,
        held: lead && input.dragging,
        gesture,
        progress,
      })
      if (ride && room.last?.travel !== undefined)
        outer.quaternion.copy(vehicles[journeys[room.last.travel].vehicle].quaternion)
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
        .add(pos(Math.sin(angle) * r, 2.12 + progress * (1 - progress) * (9 + (i % 9)), Math.cos(angle) * r))
      bit.rotation.set(angle + time * 4, angle, time * 5)
    })
    soundtrack(room.status === 'playing' ? regionOf(nav.focus ?? musicTile) : null)
    nav.tick(dt, reduced.matches)
    k.clearDistance.value = nav.nearScenery
    const focus =
      crossing?.point ??
      (nav.focus !== undefined
        ? at[nav.focus]
        : reveal !== undefined && shot?.kind !== 'walk'
          ? at[reveal]
          : markerAt)
    k.cull(nav.camera.position, focus, nav.aerial || nav.camera.position.y > 18)
    const greeting =
      shot && !cue?.reduced && (shot.kind === 'talk' || shot.kind === 'deed' || shot.kind === 'departure')
    city.greet(greeting ? shot.tile : -1, markerAt, fraction)
    const tag = stage.closest('main')?.querySelector<HTMLElement>('[data-npc]')
    if (tag) {
      aim.copy(doorsteps[active.pos]).y += fork ? 2.52 : 2.04
      nav.project(aim)
      tag.hidden = nav.aerial || !nav.contains(aim) || !near
      if (!tag.hidden) {
        const half = tag.offsetWidth / 2 + 5
        const x = clamp(aim.x - half + 25, half, w - half)
        const y = clamp(aim.y - 5, 149, h - 135)
        tag.style.transform =
          'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) translate(-50%,-100%)'
        tag.style.setProperty('--point', clamp(aim.x - x, -half + 22, half - 22) + 'px')
      }
    }
    const hidePlate =
      shot &&
      ((shot.kind === 'deed' && shot.special) ||
        (shot.fire && !cue?.ready) ||
        shot.kind === 'talk' ||
        shot.kind === 'dice')
    ownership.draw(nav.camera, nav.nearScenery, nav.aerial, hidePlate ? shot.tile : undefined)
    sunlight(room.round, dt, reduced.matches)
    coast.update(time, nav.aerial, nav.camera)
    weather(
      shot?.kind === 'event' && !cue?.reduced ? room.last?.event : undefined,
      reveal ?? 0,
      Math.min(1, fraction),
    )
    // A troca de "launch" por "3d" no React pode substituir as classes após o primeiro quadro.
    stage.classList.toggle('detailed', nav.detail)
    if (!nav.aerial && stage.closest('.street-mode')) lastView = ''
    else {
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
    }
    signs.forEach((sign, i) => {
      if (!fork || nav.aerial) sign.hidden = true
      else alignChoice(sign, markers[i])
      markers[i].root.visible = fork && !nav.aerial
    })
    if (nav.aerial && stage.closest('.street-mode .aerial:not(.xray)')) align(label, markerAt)
    else if (room.status === 'finished' || nav.aerial || nav.follow || cue) label.hidden = true
    else align(label, markerAt)
    renderer.setViewport(0, 0, width, height)
    renderer.clear()
    renderer.render(scene, nav.camera)
    if (shot?.kind === 'dice' && room.last)
      dice.draw(renderer, room.last.dice, Math.min(0.79, fraction * 0.91), dx, dy + h * 0.245, w, h * 0.97)
  }
  tick(prevTime)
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
      if (!room.walk || cue || inside || room.players[room.turn].id !== session.id) return
      if (!nav.aerial) nav.reset()
      walk.go(index)
      setNear(false)
    },
    reconcile(index: number) {
      if (walk.reconcile(index)) input.clear()
    },
    preview: (way?: Way) => {
      hover = way
      drawRoutes()
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      inside?.dispose()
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
