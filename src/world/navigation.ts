import * as T from 'three'
import { center, pos } from './model'
export type MapCommand = 'in' | 'out' | 'left' | 'right' | 'fit' | 'up' | 'down' | 'player'
export const clamp = T.MathUtils.clamp
export class Navigation {
  camera = new T.PerspectiveCamera(33, 1, 0.14, 270)
  private look = pos(0, 1, 0.1)
  private current = this.look.clone()
  private zoom = 1
  private scale = 1
  private yaw = 0
  private homeAngle = 0
  private bearing = 0
  private tilt = 0
  private pitch = 0
  private width = 0
  private height = 0
  private fitDistance = 0
  private touches = new Map<number, { x: number; y: number }>()
  private moved = 0
  private listeners = new AbortController()
  private stage: HTMLElement
  private limited = matchMedia('(prefers-reduced-motion: reduce)').matches
  follow = true
  interacted = false
  constructor(stage: HTMLElement) {
    this.stage = stage
    const signal = this.listeners.signal
    stage.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
    stage.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        this.magnify(Math.exp(-clamp(e.deltaY * (e.deltaMode === 1 ? 17 : 1), -220, 220) * 0.00187))
      },
      { signal, passive: false },
    )
    stage.addEventListener(
      'pointerdown',
      (e) => {
        if (!(e.target instanceof Element) || e.target.closest('[data-tools]')) return
        this.interacted = true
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
        this.follow = false
        if (this.touches.size === 2) {
          const other = [...this.touches.values()].find((p) => p.x !== e.clientX || p.y !== e.clientY)
          if (other) {
            const start = Math.hypot(other.x - prev.x, other.y - prev.y)
            if (start > 8) this.magnify(Math.hypot(other.x - e.clientX, other.y - e.clientY) / start)
            this.pan(dx * 0.5, dy * 0.5)
          }
        } else if (e.buttons === 2 || e.shiftKey) {
          this.yaw -= dx * 0.008
          this.tilt = clamp(this.tilt + dy * 0.005, -0.49, 0.37)
        } else this.pan(dx, dy)
      },
      { signal },
    )
    stage.addEventListener(
      'click',
      (e) => {
        if (this.moved > 6 && (e as MouseEvent).detail > 0) {
          e.preventDefault()
          e.stopPropagation()
        }
      },
      { capture: true, signal },
    )
    stage.addEventListener(
      'keydown',
      (e) => {
        if (e.altKey || e.ctrlKey || e.metaKey) return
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
          this.follow = false
          this.pan(
            e.key === 'ArrowLeft' ? 50 : e.key === 'ArrowRight' ? -50 : 0,
            e.key === 'ArrowUp' ? 50 : e.key === 'ArrowDown' ? -50 : 0,
          )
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
    const mobile = w < 630
    const head = mobile ? 40 : 32,
      foot = mobile ? 62 : 52
    const viewH = Math.max(100, h - head - foot)
    // O mapa ocupa toda a janela, com o centro ótico na área livre ao lado do painel.
    this.camera.setViewOffset(w, viewH, c.x - r.x, c.y - r.y - head, c.width, c.height)
    const f = 2 * Math.tan((this.camera.fov * Math.PI) / 360)
    // Em telas altas, enquadra a extensão maior do arquipélago na vertical.
    const tall = viewH > 1.18 * w
    const home = tall ? Math.PI / 2 : 0
    if (this.yaw === this.homeAngle) this.yaw = home
    this.homeAngle = home
    this.fitDistance = Math.min(145, Math.max(tall ? 32 : 24.3, ((tall ? 28.5 : 37) * viewH) / w) / f)
    this.canvasWidth = c.width
    this.canvasHeight = c.height
    this.canvasTop = c.y - r.y
    this.camera.updateProjectionMatrix()
  }
  private canvasWidth = 1
  private canvasHeight = 1
  private canvasTop = 0
  private magnify(factor: number) {
    this.interacted = true
    this.follow = false
    this.zoom = clamp(this.zoom * factor, 0.78, this.fitDistance / 7)
  }
  private pan(dx: number, dy: number) {
    const d = ((this.fitDistance / this.zoom) * 0.59) / Math.max(90, this.height - 92)
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw)
    const z = dy / Math.max(0.42, Math.sin(this.pitch))
    this.look.x = clamp(this.look.x - d * (c * dx + s * z), -16, 16)
    this.look.z = clamp(this.look.z - d * (c * z - s * dx), -12, 12)
  }
  command(type: MapCommand, i?: number) {
    this.interacted = true
    this.follow = false
    if (type === 'fit') this.reset()
    if (type === 'player' && i !== undefined) this.focus(center(i), 9)
    if (type === 'in' || type === 'out') this.magnify(type === 'in' ? 1.45 : 1 / 1.45)
    if (type === 'left' || type === 'right') this.yaw += ((type === 'left' ? -1 : 1) * Math.PI) / 5
    if (type === 'up' || type === 'down')
      this.tilt = clamp(this.tilt + (type === 'up' ? 0.18 : -0.18), -0.48, 0.36)
  }
  intro(t: number) {
    const progress = clamp((t - 1.18) / 1.71, 0, 1)
    const ease = progress * progress * (3 - 2 * progress)
    this.look
      .copy(center(0))
      .add(pos(0, 0.52, 0))
      .lerp(pos(0, 1, 0.13), ease)
    this.yaw = this.homeAngle - 0.19 * (1 - ease)
    this.zoom = this.fitDistance / T.MathUtils.lerp(this.width < 600 ? 12 : 10.5, this.fitDistance, ease)
    if (t < 0.1) {
      this.current.copy(this.look)
      this.bearing = this.yaw
      this.scale = this.zoom
    }
  }
  reset() {
    this.follow = true
    this.zoom = 1
    this.yaw = this.homeAngle
    this.tilt = 0
    this.look.set(0, 1, 0.13)
  }
  focus(point: T.Vector3, distance: number) {
    this.look.copy(point)
    this.look.y += 0.46
    this.zoom = this.fitDistance / distance
    this.tilt = 0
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
    return this.fitDistance / this.scale < 23
  }
  get angle() {
    return this.bearing
  }
  tick(dt: number) {
    const amount = this.limited ? 1 : 1 - Math.exp(-dt * (this.touches.size ? 24 : this.follow ? 12 : 7))
    this.current.lerp(this.look, amount)
    this.bearing += (this.yaw - this.bearing) * amount
    this.scale += (this.zoom - this.scale) * amount
    const distance = this.fitDistance / this.scale
    const elev = clamp(0.687 + 0.243 * clamp((distance - 8) / 26, 0, 1) + this.tilt, 0.292, 1.414)
    this.pitch += (elev - this.pitch) * (this.pitch ? amount : 1)
    const planar = distance * Math.cos(this.pitch)
    this.camera.position
      .set(Math.sin(this.bearing) * planar, distance * Math.sin(this.pitch), Math.cos(this.bearing) * planar)
      .add(this.current)
    this.camera.lookAt(this.current)
    this.camera.updateMatrixWorld()
  }
  dispose() {
    this.listeners.abort()
  }
}
