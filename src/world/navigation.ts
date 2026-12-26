import * as T from 'three'
import { worldScale } from './layout'
import { center, pos } from './model'
import { addresses, nodes } from './streets'
export type MapCommand = 'in' | 'out' | 'left' | 'right' | 'fit' | 'player' | 'property'
export const clamp = T.MathUtils.clamp
export class Navigation {
  camera = new T.PerspectiveCamera(37, 1, 0.48, 625)
  private look = pos(0, 1, 0.1)
  private current = this.look.clone()
  private yaw = 0
  private bearing = 0
  private pitch = 0
  private chasePitch = 0.39
  private angleOffset = 0
  private tilt = 0
  private width = 0
  private height = 0
  private zoom = 1
  private distance = 0
  private target = 8
  private fitDistance = 46
  private home = 0
  private touches = new Map<number, { x: number; y: number }>()
  private moved = 0
  private settling = false
  private listeners = new AbortController()
  private canvasWidth = 1
  private canvasHeight = 1
  private canvasTop = 0
  private stage: HTMLElement
  follow = true
  focus?: number
  aerial = false
  private locked = false
  lock(locked: boolean) {
    this.locked = locked
    if (locked) this.touches.clear()
  }
  constructor(stage: HTMLElement) {
    this.stage = stage
    const signal = this.listeners.signal
    stage.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
    stage.addEventListener(
      'wheel',
      (e) => {
        if (this.locked) return
        e.preventDefault()
        this.magnify(Math.exp(-clamp(e.deltaY * (e.deltaMode === 1 ? 17 : 1), -220, 220) * 0.00187))
      },
      { signal, passive: false },
    )
    stage.addEventListener(
      'pointerdown',
      (e) => {
        if (this.locked || !(e.target instanceof Element)) return
        if (!this.touches.size) this.moved = 0
        this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
        e.target.setPointerCapture(e.pointerId)
      },
      { signal },
    )
    const stop = (e: PointerEvent) => this.touches.delete(e.pointerId)
    stage.addEventListener('pointerup', stop, { signal })
    stage.addEventListener('pointercancel', stop, { signal })
    stage.addEventListener('lostpointercapture', stop, { signal })
    const clear = () => this.touches.clear()
    window.addEventListener('blur', clear, { signal })
    document.addEventListener('visibilitychange', clear, { signal })
    stage.addEventListener(
      'pointermove',
      (e) => {
        const prev = this.touches.get(e.pointerId)
        if (!prev) return
        const dx = e.clientX - prev.x,
          dy = e.clientY - prev.y
        this.moved += Math.hypot(dx, dy)
        this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (this.moved < 4) return
        if (this.touches.size === 2) {
          const other = [...this.touches.entries()].find(([id]) => id !== e.pointerId)?.[1]
          if (!other) return
          const start = Math.hypot(other.x - prev.x, other.y - prev.y)
          if (start > 8) this.magnify(Math.hypot(other.x - e.clientX, other.y - e.clientY) / start)
          if (this.aerial) this.pan(dx * 0.5, dy * 0.5)
        } else if (!this.aerial || e.buttons === 2 || e.shiftKey) this.orbit(dx, dy)
        else this.pan(dx, dy)
      },
      { signal },
    )
    stage.addEventListener(
      'keydown',
      (e) => {
        if (this.locked || e.altKey || e.ctrlKey || e.metaKey) return
        const keys: Record<string, MapCommand> = {
          '+': 'in',
          '=': 'in',
          '-': 'out',
          q: 'left',
          e: 'right',
          '0': 'fit',
          Home: 'fit',
        }
        if (keys[e.key]) this.command(keys[e.key])
        else if (e.key.startsWith('Arrow')) {
          const dx = e.key === 'ArrowLeft' ? 50 : e.key === 'ArrowRight' ? -50 : 0
          const dy = e.key === 'ArrowUp' ? 50 : e.key === 'ArrowDown' ? -50 : 0
          if (this.aerial) this.pan(dx, dy)
          else this.orbit(dx, dy)
        } else return
        e.preventDefault()
      },
      { signal },
    )
  }
  resize(canvas: HTMLElement) {
    const r = this.stage.getBoundingClientRect(),
      c = canvas.getBoundingClientRect()
    const w = (this.width = r.width),
      h = (this.height = r.height)
    const immersive = !!this.stage.closest('.street-mode')
    this.camera.fov = immersive ? (w / h < 0.84 ? 67 : 59) : 37
    const landscape = w > h * 1.25 && h < 610
    const head = immersive ? (this.aerial ? (landscape ? 54 : 118) : 0) : w < 750 ? 71 : 54,
      foot = immersive ? (this.aerial ? (landscape ? 54 : 143) : 0) : w < 750 ? 65 : 66
    const viewH = Math.max(100, h - head - foot)
    this.camera.setViewOffset(w, viewH, c.x - r.x, c.y - r.y - head, c.width, c.height)
    const f = 2 * Math.tan((this.camera.fov * Math.PI) / 360)
    const tall = viewH > 1.19 * w
    this.home = tall ? Math.PI / 2 : 0
    // Reserva a orla além das casas nas duas orientações. Em retrato o eixo
    // curto do arquipélago é o que limita a largura visível da câmera.
    this.fitDistance =
      worldScale * Math.min(156, Math.max(tall ? 39 : 29.8, ((tall ? 32.5 : 40) * viewH) / w) / f)
    if (this.aerial && this.follow) this.reset()
    this.canvasWidth = c.width
    this.canvasHeight = c.height
    this.canvasTop = c.y - r.y
    this.camera.updateProjectionMatrix()
  }
  private magnify(factor: number) {
    this.zoom = clamp(this.zoom * factor, this.aerial ? 0.8 : 0.55, this.aerial ? this.fitDistance / 7 : 1.45)
  }
  private orbit(dx: number, dy: number) {
    this.angleOffset -= dx * 0.008
    this.tilt = clamp(this.tilt + dy * 0.005, this.aerial ? -0.87 : -0.12, this.aerial ? 0.13 : 0.79)
  }
  private pan(dx: number, dy: number) {
    this.follow = false
    const d = (this.distance * 0.59) / Math.max(90, this.height - 120)
    const c = Math.cos(this.bearing),
      s = Math.sin(this.bearing)
    const z = dy / Math.max(0.42, Math.sin(this.pitch))
    this.look.x = clamp(this.look.x - d * (c * dx + s * z), -16 * worldScale, 16 * worldScale)
    this.look.z = clamp(this.look.z - d * (c * z - s * dx), -12 * worldScale, 12 * worldScale)
    this.focus = nodes.reduce(
      (best, v, i) => (v.distanceToSquared(this.look) < nodes[best].distanceToSquared(this.look) ? i : best),
      0,
    )
  }
  command(type: MapCommand, i?: number) {
    if (this.locked) return
    if (type === 'player' || type === 'property') this.focus = i
    if (type === 'fit') this.reset()
    if (type === 'property' && !this.aerial && i !== undefined) {
      this.follow = false
      this.zoom = 1
      this.tilt = this.angleOffset = 0
      this.frameLot(i)
    } else if ((type === 'player' || type === 'property') && i !== undefined) {
      this.follow = false
      this.look.copy(center(i)).y += 0.72
      this.target = this.aerial ? 19 : 10.2
      this.zoom = 1
      this.tilt = 0
    }
    if (type === 'in' || type === 'out') this.magnify(type === 'in' ? 1.32 : 1 / 1.32)
    if (type === 'left' || type === 'right') this.angleOffset += ((type === 'left' ? -1 : 1) * Math.PI) / 5
  }
  roofs: number[] = []
  frameLot(i: number) {
    const site = addresses[i]
    const high = Math.max(0, (this.roofs[i] ?? 2) - 2)
    this.look.copy(center(i)).lerp(site.pos, 0.53).y += 1.46 + 0.43 * high
    this.yaw = site.yaw + 0.39
    this.chasePitch = 0.34
    this.target = (9.3 + high * 0.96) * Math.max(1, Math.min(1.75, (this.height - 120) / this.width))
  }
  mode(aerial: boolean) {
    this.aerial = aerial
    this.resize(this.stage.querySelector('canvas')!)
    this.reset()
  }
  reset() {
    this.follow = true
    this.focus = undefined
    this.zoom = 1
    this.angleOffset = 0
    this.tilt = 0
    if (this.aerial) {
      this.yaw = this.home
      this.look.set(0, 1, 0.13)
      this.target = this.fitDistance
    }
  }
  chase(loc: T.Vector3, heading: number, range = 8.6, rise = 1.07, lead = 0.82, pitch = 0.39) {
    if (!this.follow || this.aerial) return
    this.look.copy(loc).add(pos(Math.sin(heading) * lead, rise, Math.cos(heading) * lead))
    this.yaw = heading + Math.PI
    this.chasePitch = pitch
    this.target = range * Math.max(1, Math.min(1.75, (this.height - 120) / this.width))
  }
  street(loc: T.Vector3, heading: number, moving = false) {
    if (!this.follow || this.aerial) return
    const close = !!this.stage.closest('.street-mode')
    const portrait = this.width / this.height < 0.84
    const lead = moving && close ? 0.5 : 0
    // Desloca o visitante para a esquerda. À direita do morador sobra espaço
    // para a entrada da loja, sem deslocar o ponto físico da caminhada.
    const shoulder = close ? (portrait ? 0.32 : 1.15) : 0
    this.yaw = heading + Math.PI + (close ? (portrait ? -0.06 : 0.34) : 0)
    this.target = close ? (portrait ? 6.53 : 6.12) + lead : 8.5
    this.chasePitch = 0.31 + lead * 0.095
    this.look.set(
      loc.x + lead * Math.sin(heading) + shoulder * Math.cos(this.yaw + this.angleOffset),
      loc.y + (close ? 1.05 : 1.18),
      loc.z + lead * Math.cos(heading) - shoulder * Math.sin(this.yaw + this.angleOffset),
    )
  }
  cinematic(target: T.Vector3, bearing: number, distance: number, pitch: number, cut = false) {
    this.follow = true
    this.look.copy(target)
    this.yaw = bearing
    this.target = distance
    this.chasePitch = pitch
    if (cut) this.distance = 0
  }
  project(v: T.Vector3) {
    v.project(this.camera)
    v.x = (v.x + 1) * this.canvasWidth * 0.5
    v.y = (1 - v.y) * this.canvasHeight * 0.5 + this.canvasTop
    return v
  }
  contains(v: T.Vector3) {
    return v.z < 1 && v.z > 0 && v.x >= -5 && v.x <= this.width + 5 && v.y >= 0 && v.y < this.height
  }
  get detail() {
    return this.distance < 23
  }
  get nearScenery() {
    return !this.aerial && this.follow ? Math.max(0, this.distance - 1.87) : 0
  }
  get angle() {
    return this.bearing
  }
  // A área de toque acompanha o corpo e o zoom, inclusive na vista superior.
  actorBounds(point: T.Vector3) {
    const head = this.project(point.clone().setY(point.y + 1.22))
    const foot = this.project(point.clone().setY(point.y + 0.27))
    const side = this.project(
      pos(point.x + Math.cos(this.bearing) * 0.61, point.y + 1.22, point.z - Math.sin(this.bearing) * 0.61),
    )
    return {
      head,
      foot,
      radius: Math.max(23, Math.hypot(side.x - head.x, side.y - head.y)),
      aerial: this.aerial,
      depth: Math.max(0.48, Math.sin(this.pitch)),
    }
  }
  get active() {
    return this.touches.size > 0 || this.settling
  }
  tick(dt: number, reduced: boolean) {
    const fast = this.touches.size || (this.follow && !this.aerial)
    const snap = reduced || !this.distance
    const amount = snap ? 1 : 1 - Math.exp(-dt * (fast ? 15 : 9))
    this.current.lerp(this.look, amount)
    const delta = this.yaw + this.angleOffset - this.bearing
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta))
    const rotation = turn * (1 - Math.exp(-dt * (this.touches.size ? 20 : 7)))
    const rate = this.touches.size ? 14 : 5.4
    this.bearing += snap ? turn : clamp(rotation, -rate * dt, rate * dt)
    this.distance += (this.target / this.zoom - this.distance) * amount
    const angle = (this.aerial ? 1.408 : this.follow ? this.chasePitch : 0.5) + this.tilt
    this.pitch += (angle - this.pitch) * amount
    this.settling =
      !snap &&
      (this.current.distanceToSquared(this.look) > 1e-6 ||
        Math.abs(turn) > 0.0005 ||
        Math.abs(this.distance - this.target / this.zoom) > 0.001 ||
        Math.abs(angle - this.pitch) > 0.0005)
    // Mantém precisão de profundidade no panorama sem recortar a câmera próxima.
    const near = Math.max(0.48, Math.floor(this.distance * 0.06))
    if (near !== this.camera.near) {
      this.camera.near = near
      this.camera.updateProjectionMatrix()
    }
    const planar = this.distance * Math.cos(this.pitch)
    this.camera.position
      .set(
        Math.sin(this.bearing) * planar,
        this.distance * Math.sin(this.pitch),
        Math.cos(this.bearing) * planar,
      )
      .add(this.current)
    this.camera.lookAt(this.current)
    this.camera.updateMatrixWorld()
  }
  dispose() {
    this.listeners.abort()
  }
}
