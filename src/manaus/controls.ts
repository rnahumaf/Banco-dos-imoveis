import type { Framing, Pixel } from './framing'

type Interactions = {
  active: () => boolean
  pawn: () => Pixel | undefined
  pick: (p: Pixel, reachable: boolean) => number | null
  select: (tile: number | null) => void
  preview: (tile: number | null, point?: Pixel) => void
  draw: () => void
}
const distance = (a: Pixel, b: Pixel) => Math.hypot(a.x - b.x, a.y - b.y)

/** Soltar o personagem só seleciona. Apenas a confirmação na ficha envia uma jogada. */
export function controls(el: HTMLElement, view: Framing, action: Interactions) {
  const events = new AbortController()
  const { signal } = events
  const pointers = new Map<number, Pixel>()
  let start: Pixel | undefined
  let drag = false, moved = false
  const point = (e: MouseEvent) => {
    const box = el.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }
  const activate = (e: Event) => e.target instanceof Element && !e.target.closest('button,a')
  const stop = () => {
    pointers.clear()
    start = undefined
    drag = moved = false
    action.preview(null)
    el.removeAttribute('data-drag')
  }
  el.addEventListener('pointerdown', (e) => {
    if (!activate(e) || !action.active() || e.button !== 0) return
    const p = point(e)
    el.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, p)
    if (pointers.size === 1) {
      const pawn = action.pawn()
      start = p
      moved = false
      drag = !!pawn && distance(pawn, p) < Math.max(23, Math.min(44, 0.95 / view.u))
    } else {
      drag = false
      moved = true
      action.preview(null)
    }
  }, { signal })
  el.addEventListener('pointermove', (e) => {
    const before = pointers.get(e.pointerId)
    if (!before || !start || !action.active()) return
    const p = point(e)
    pointers.set(e.pointerId, p)
    if (!moved && distance(start, p) < 5) return
    moved = true
    el.dataset.drag = drag ? 'personagem' : 'mapa'
    if (pointers.size >= 2) {
      const second = [...pointers.entries()].find(([id]) => id !== e.pointerId)![1]
      const d = distance(second, p)
      if (d > 10) view.zoom(distance(second, before) / d, { x: (p.x + second.x) / 2, y: (p.y + second.y) / 2 })
    } else if (drag) action.preview(action.pick(p, true), p)
    else view.pan(p.x - before.x, p.y - before.y)
    action.draw()
  }, { signal })
  el.addEventListener('pointerup', (e) => {
    if (!pointers.delete(e.pointerId) || pointers.size) return
    if (action.active() && (!moved || drag)) {
      const tile = action.pick(point(e), moved && drag)
      if (!moved || tile !== null) action.select(tile)
    }
    stop()
  }, { signal })
  el.addEventListener('lostpointercapture', (e) => {
    if (pointers.has(e.pointerId)) stop()
  }, { signal })
  el.addEventListener('pointercancel', stop, { signal })
  el.addEventListener('wheel', (e) => {
    if (!action.active()) return
    e.preventDefault()
    view.zoom(Math.exp(Math.max(-0.4, Math.min(0.4, e.deltaY * 0.0016))), point(e))
    action.draw()
  }, { passive: false, signal })
  el.addEventListener('keydown', (e) => {
    if (!action.active() || !activate(e) || e.ctrlKey || e.metaKey) return
    switch (e.key) {
      case '+': case '=': view.zoom(0.8); break
      case '-': view.zoom(1.25); break
      case 'ArrowLeft': view.pan(58, 0); break
      case 'ArrowRight': view.pan(-58, 0); break
      case 'ArrowUp': view.pan(0, 58); break
      case 'ArrowDown': view.pan(0, -58); break
      default: return
    }
    e.preventDefault()
    action.draw()
  }, { signal })
  return () => events.abort()
}
