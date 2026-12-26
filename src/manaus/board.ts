import { cityEvent } from '../../shared/manaus/business'
import { travelOptions } from '../../shared/manaus/economy'
import type { Room } from '../../shared/game'
import { controls } from './controls'
import { Framing, type CameraOp } from './framing'
import { cityScene } from './scene'
import { signs } from './signs'
import type { Visit } from './visits'

type State = { room: Room; selected: number | null; routeIndex: number; visit?: Visit; paused: boolean }

export function mountBoard(root: HTMLElement, initial: Room, id: string, select: (tile: number | null) => void) {
  const canvas = root.querySelector('canvas')!
  const host = root.parentElement!
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const frame = new Framing()
  const scene = cityScene(canvas, initial, id, frame)
  const markers = signs(root, frame, scene, select)
  const pawn = document.createElement('span')
  pawn.dataset.avatar = ''
  root.appendChild(pawn)
  const events = new AbortController()
  const { signal } = events
  let state: State = { room: initial, selected: null, routeIndex: 0, paused: false }
  let me = initial.players.find((player) => player.id === id)!
  let animation = 0, previous = 0, forced = true, snap = true, lost = false
  let recenter: CameraOp | undefined
  frame.focus(me.pos, false)
  function request() {
    if (!animation && !lost && !document.hidden && !signal.aborted)
      animation = requestAnimationFrame(draw)
  }
  function invalidate() {
    forced = true
    request()
  }
  function draw(time: number) {
    animation = 0
    if (document.hidden || lost || signal.aborted) return
    if (state.paused && !forced) return
    const dt = previous ? Math.min(0.095, (time - previous) / 1000) : 0
    previous = time
    const redraw = scene.draw(dt, motion.matches, snap)
    if ((redraw || forced) && !state.visit) markers.layout()
    const p = scene.position()
    const transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`
    if (pawn.style.transform !== transform) pawn.style.transform = transform
    if (!canvas.hasAttribute('data-ready')) canvas.dataset.ready = 'true'
    forced = snap = false
    if (!motion.matches && !state.paused) request()
  }
  function resize() {
    const width = root.clientWidth, height = root.clientHeight
    if (!width || !height) return
    const box = (name: string) => host.querySelector('[data-manaus-' + name + ']')?.getBoundingClientRect()
    const changed = width !== frame.view.width || height !== frame.view.height
    frame.resize({
      width, height, header: box('header')?.bottom ?? 90, panel: box('panel'), zoom: box('zoom'),
      obstacles: [...host.querySelectorAll('[data-manaus-header] button')].map(el => el.getBoundingClientRect()),
    })
    if (changed) {
      scene.resize()
      snap = true
    }
    invalidate()
  }
  const observer = new ResizeObserver(resize)
  const observed = new Set<Element>()
  function watch() {
    for (const el of observed) if (!el.isConnected) {
      observer.unobserve(el)
      observed.delete(el)
    }
    for (const el of [root, ...host.querySelectorAll('[data-manaus-panel],[data-manaus-header],[data-manaus-zoom]')]) {
      if (observed.has(el)) continue
      observed.add(el)
      observer.observe(el)
    }
  }
  watch()
  resize()
  const disconnect = controls(root, frame, {
    active: () => !state.visit && !state.paused,
    pawn: () => state.room.players[state.room.turn].id === id && state.room.stage === 'explore'
      ? scene.position() : undefined,
    pick: markers.pick, select, preview: (tile, point) => { markers.preview(tile, point); invalidate() },
    draw: invalidate,
  })
  function sync(next: State) {
    const { room, visit, routeIndex, selected } = next
    const city = room.manaus!
    me = room.players.find((p) => p.id === id)!
    const mine = room.status === 'playing' && room.players[room.turn].id === id
    const available = mine ? travelOptions(me.pos, city.remaining, cityEvent(room.round).flood) : []
    scene.sync(room, visit)
    const route = markers.sync(room, me.pos, selected, available, routeIndex)
    markers.hide(!!visit)
    if (visit !== state.visit) snap = true
    if (!recenter && (selected !== state.selected || routeIndex !== state.routeIndex ||
        (selected !== null && (state.room.stage !== room.stage || me.pos !== state.room.players.find(p => p.id === id)?.pos))))
      frame.focus(selected ?? me.pos, selected !== null, route)
    recenter = undefined
    if (state.paused !== next.paused) previous = 0
    state = next
    watch()
    resize()
  }
  function camera(op: CameraOp) {
    if (state.selected !== null && (op === 'center' || op === 'all')) recenter = op
    if (op === 'center') frame.focus(me.pos, false)
    else if (op === 'all') frame.all()
    else frame.zoom(op === 'in' ? 0.74 : 1.35)
    invalidate()
  }
  document.addEventListener('visibilitychange', () => {
    previous = 0
    if (document.hidden) {
      cancelAnimationFrame(animation)
      animation = 0
    } else invalidate()
  }, { signal })
  motion.addEventListener('change', invalidate, { signal })
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    lost = true
    canvas.removeAttribute('data-ready')
  }, { signal })
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false
    resize()
  }, { signal })
  return {
    sync, camera,
    dispose() {
      events.abort()
      observer.disconnect()
      cancelAnimationFrame(animation)
      disconnect()
      markers.dispose()
      scene.dispose()
      pawn.remove()
    },
  }
}
