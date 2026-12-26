import { MathUtils, OrthographicCamera, Vector3 } from 'three'
import { places } from '../../shared/manaus/map'
import type { Point } from '../../shared/manaus/model'
import type { VisitFocus } from './visits'

export type CameraOp = 'center' | 'all' | 'in' | 'out'
export type Pixel = { x: number; y: number }
export type Viewport = {
  width: number
  height: number
  header: number
  obstacles?: DOMRect[]
  panel: DOMRect | undefined
  zoom: DOMRect | undefined
}
const direction = new Vector3(6, 49, 75)
const yaw = Math.atan2(direction.x, direction.z)
const sin = Math.sin(yaw)
const cos = Math.cos(yaw)
const slope = direction.y / direction.length()

export class Framing {
  camera = new OrthographicCamera(-1, 1, 1, -1, 0.05, 420)
  view: Viewport = { width: 1, height: 1, header: 0, panel: undefined, zoom: undefined }
  private projected = new Vector3()
  private center = new Vector3()
  private goal = new Vector3()
  private span = 1
  private desired = 1
  private cx = 0
  private cy = 0
  private framing: 'city' | 'near' | 'all' | 'free' = 'city'
  private anchor = 0
  private route?: Point[]
  private previous = ''
  private get compact() {
    return this.view.width < 720 && this.view.height > this.view.width
  }
  get u() {
    return this.span / this.view.width
  }
  private get area() {
    const { width, height, panel, header } = this.view
    const side = panel && panel.width < width * 0.68 && panel.left > 0.25 * width
    const right = side ? Math.max(width * 0.44, panel.left - 8) : width
    const bottom = panel && !side ? Math.max(header + 65, panel.top) : height
    return { right, bottom, top: Math.min(header, bottom * 0.35) }
  }
  resize(view: Viewport) {
    this.view = view
    this.previous = ''
    if (this.framing === 'all') this.all()
    else if (this.framing !== 'free') this.focus(this.anchor, this.framing === 'near', this.route)
  }
  focus(tile: number, near: boolean, route?: Point[]) {
    this.anchor = tile
    this.route = route
    this.framing = near ? 'near' : 'city'
    const { x, z } = places[tile]
    const { width, height } = this.view
    const center = places[tile].district === 'Centro'
    this.goal.set(x, 0, z)
    if (near) {
      this.desired = this.compact ? 19 : MathUtils.clamp(width / height * 29, 32, 62)
      if (tile === 2) this.goal.set(-1.2, 0, 20.1)
      else this.goal.z -= 2.1
      if (route?.length) this.fit(route)
    } else {
      this.desired = this.compact ? 34 : MathUtils.clamp(width / height * 67, width >= 900 ? 107 : 52, 115)
      if (center) {
        // O Centro e a torre do MUSA ficam entre as duas extremidades do cabeçalho.
        if (this.compact) this.goal.set(-5.4, 0, 13.5)
        else this.goal.set(-2.6, 0, 4.9)
      } else if (!this.compact) {
        // Nas margens, preserve a conexão com a cidade ao sair de uma visita.
        // A névoa do horizonte termina em x=±92 e z=±84.
        const edge = Math.max(Math.abs(x), Math.abs(z))
        this.desired = Math.min(this.desired, Math.max(60, (92 - edge) * 2))
        this.goal.x = MathUtils.clamp(x, -45, 45)
        this.goal.z = MathUtils.clamp(z, -46, 46)
      }
    }
  }
  private fit(points: Point[]) {
    // Mede a polilinha nos eixos da câmera, inclusive as curvas fora do eixo entre as paradas.
    const { right, bottom, top } = this.area
    const { width } = this.view
    const xs = points.map(p => cos * (p.x - this.goal.x) - sin * (p.z - this.goal.z))
    const ys = points.map(p => (sin * (p.x - this.goal.x) + cos * (p.z - this.goal.z)) * slope)
    const left = Math.min(-4, ...xs), edge = Math.max(4, ...xs)
    const high = Math.min(-6, ...ys), low = Math.max(3, ...ys)
    const spaceX = Math.max(135, right - 100), spaceY = Math.max(90, bottom - top - 78)
    const scale = Math.max(this.desired / width, (edge - left) / spaceX, (low - high) / spaceY)
    this.desired = width * scale
    const offset = (a: number, b: number, space: number) =>
      MathUtils.clamp(0, b - space * scale / 2, a + space * scale / 2)
    this.translate(offset(left, edge, spaceX), offset(high, low, spaceY))
  }
  all() {
    this.framing = 'all'
    this.route = undefined
    this.goal.set(2, 0, -2)
    const { width, height } = this.view
    const { bottom, top } = this.area
    this.desired = Math.max(126, width * 79 / (bottom === height ? height * 0.91 : bottom - top))
  }
  private translate(dx: number, dy: number) {
    this.goal.x = MathUtils.clamp(this.goal.x + cos * dx + sin * dy / slope, -68, 67)
    this.goal.z = MathUtils.clamp(this.goal.z - sin * dx + cos * dy / slope, -67, 66)
  }
  pan(dx: number, dy: number) {
    this.framing = 'free'
    this.translate(-dx * this.u, -dy * this.u)
    this.center.copy(this.goal)
  }
  zoom(factor: number, pixel?: Pixel) {
    this.framing = 'free'
    const before = this.desired
    this.desired = MathUtils.clamp(before * factor, 10, Math.max(159, this.view.width * 0.23))
    if (pixel) {
      const shift = (before - this.desired) / this.view.width
      this.translate((pixel.x - this.cx) * shift, (pixel.y - this.cy) * shift)
    }
  }
  frame(dt: number, snap: boolean, visit?: VisitFocus, moving?: Point) {
    const { width, height } = this.view
    const { right, bottom, top } = this.area
    const overview = this.framing === 'all'
    const shift = visit || this.route ? 1 : overview ? 0 : this.framing === 'near' ? 0.58 : 0.22
    const x = (width - (width - right) * shift) / 2
    const y = overview && bottom === height ? height * 0.53 : (top + bottom) / 2
    const span = visit
      ? Math.max(visit.width / right, (visit.avatar ? 10 : 7.4) / (bottom - top)) * width
      : this.desired
    const t = snap || visit ? 1 : 1 - Math.exp(-dt * 10)
    const approach = (from: number, to: number) =>
      Math.abs(from - to) < 0.001 ? to : MathUtils.lerp(from, to, t)
    this.cx = approach(this.cx, x)
    this.cy = approach(this.cy, y)
    this.span = approach(this.span, span)
    const target = visit?.target ?? this.goal
    this.center.x = approach(this.center.x, moving?.x ?? target.x)
    this.center.z = approach(this.center.z, moving?.z ?? target.z)
    this.center.y = approach(this.center.y, target.y)
    const key = [this.center.x, this.center.y, this.center.z, this.span, this.cx, this.cy, !!visit].join('/')
    if (this.previous === key) return false
    this.previous = key
    const camera = this.camera
    camera.left = -this.cx * this.u
    camera.right = (width - this.cx) * this.u
    camera.top = this.cy * this.u
    camera.bottom = (this.cy - height) * this.u
    if (visit) camera.position.copy(visit.eye)
    else camera.position.copy(this.center).add(direction)
    camera.lookAt(this.center)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return true
  }
  screen(point: Point, height = 0): Pixel {
    const v = this.projected.set(point.x, height, point.z).project(this.camera)
    return { x: (1 + v.x) * this.view.width / 2, y: (1 - v.y) * this.view.height / 2 }
  }
}
