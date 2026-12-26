import { direction } from './roam'
import type { Navigation } from './navigation'

type Bounds = ReturnType<Navigation['actorBounds']>
export function onActor({ head, foot, radius, aerial }: Bounds, x: number, y: number) {
  if (head.z <= 0 || head.z >= 1) return false
  const dx = head.x - foot.x,
    dy = head.y - foot.y
  const t = ((x - foot.x) * dx + (y - foot.y) * dy) / Math.max(1, dx * dx + dy * dy)
  const along = Math.max(0, Math.min(1, t))
  return (
    Math.hypot(x - foot.x - along * dx, y - foot.y - along * dy) <=
    radius * (aerial ? 1 : 0.72 + 0.28 * along)
  )
}

// O joystick captura o ponteiro antes da câmera. Observe os dois aqui, inclusive
// se o navegador só informar a posição final no pointerup.
export function guardClicks(stage: HTMLElement, signal: AbortSignal) {
  const pointers = new Map<number, { x: number; y: number }>()
  const options = { signal, capture: true }
  let dragged = false
  stage.addEventListener(
    'pointerdown',
    (e) => {
      dragged = pointers.size > 0
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    },
    options,
  )
  function track(e: PointerEvent) {
    const start = pointers.get(e.pointerId)
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) dragged = true
  }
  stage.addEventListener('pointermove', track, options)
  stage.addEventListener(
    'pointerup',
    (e) => {
      track(e)
      pointers.delete(e.pointerId)
    },
    options,
  )
  for (const type of ['pointercancel', 'lostpointercapture'] as const)
    stage.addEventListener(
      type,
      (e) => {
        if (pointers.delete(e.pointerId)) dragged = true
      },
      options,
    )
  stage.addEventListener(
    'click',
    (e) => {
      if (dragged && e.detail > 0) {
        e.preventDefault()
        e.stopImmediatePropagation()
      }
    },
    options,
  )
  return () => {
    if (pointers.size) dragged = true
    pointers.clear()
  }
}

export function controls(stage: HTMLElement, enabled: () => boolean, bounds: () => Bounds) {
  const events = new AbortController()
  const signal = events.signal
  const cancelGestures = guardClicks(stage, signal)
  const pad = stage.querySelector<HTMLElement>('[data-stick]')!
  const handle = pad.firstElementChild as HTMLElement
  const keys = new Set<string>()
  let grabbed: Bounds | undefined
  let capture: Element | undefined
  let id: number | undefined,
    x = 0,
    y = 0,
    clientX = 0,
    clientY = 0
  const canWalk = () =>
    enabled() &&
    !stage.closest('.xray') &&
    !document.querySelector('dialog[open]') &&
    !!stage.closest('.street-mode')
  function release() {
    const last = id
    id = undefined
    if (last !== undefined && capture?.hasPointerCapture(last)) capture.releasePointerCapture(last)
    capture = grabbed = undefined
    x = y = 0
    pad.hidden = true
  }
  function clear() {
    release()
    keys.clear()
  }
  function interrupt() {
    cancelGestures()
    clear()
  }
  window.addEventListener('blur', interrupt, { signal })
  document.addEventListener('visibilitychange', interrupt, { signal })
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || !canWalk()) return
      if (
        !['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'ArrowDown'].includes(e.code)
      )
        return
      e.stopPropagation()
      e.preventDefault()
      if (!e.repeat) keys.add(e.code)
    },
    { signal, capture: true },
  )
  window.addEventListener('keyup', (e) => keys.delete(e.code), { signal })
  // A captura é individual para que o outro dedo ainda controle a câmera.
  stage.addEventListener(
    'pointerdown',
    (e) => {
      if (id !== undefined || e.button !== 0 || !canWalk()) return
      const r = stage.getBoundingClientRect()
      const button = (e.target as Element).closest('button')
      if (button && !button.hasAttribute('data-stop')) return
      const actor = bounds()
      const direct = onActor(actor, e.clientX - r.left, e.clientY - r.top)
      if (!direct && (button || e.clientX - r.left > r.width * 0.5)) return
      e.stopImmediatePropagation()
      id = e.pointerId
      clientX = e.clientX
      clientY = e.clientY
      capture = button ?? stage
      capture.setPointerCapture(id)
      if (direct) {
        grabbed = actor
        return
      }
      pad.style.left = clientX - r.left + 'px'
      pad.style.top = clientY - r.top + 'px'
      handle.style.transform = ''
      pad.hidden = false
    },
    { signal, capture: true },
  )
  stage.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId !== id) return
      e.stopImmediatePropagation()
      const dx = e.clientX - clientX,
        dy = e.clientY - clientY
      if (grabbed) {
        x = dx
        y = dy
        return
      }
      const length = Math.hypot(dx, dy)
      const scale = length < 6 ? 0 : 1 / Math.max(39, length)
      x = dx * scale
      y = dy * scale
      handle.style.transform = 'translate(' + x * 39 + 'px,' + y * 39 + 'px)'
    },
    { signal, capture: true },
  )
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    stage.addEventListener(
      type,
      (e) => {
        if (e.pointerId === id) release()
      },
      { signal, capture: true },
    )
  const held = (a: string, b: string) => Number(keys.has(a) || keys.has(b))
  return {
    clear,
    get active() {
      return id !== undefined || keys.size > 0
    },
    get dragging() {
      return !!grabbed
    },
    dispose() {
      clear()
      events.abort()
    },
    read(angle: number) {
      if (!canWalk()) clear()
      if (grabbed) {
        const actor = bounds()
        if (grabbed.aerial !== actor.aerial) clear()
        else {
          // Na rua a câmera acompanha o corpo. Vista de cima, a peça pode
          // alcançar o dedo. Preserve o ponto em que a pessoa a segurou.
          const dx = x - (actor.aerial ? actor.head.x - grabbed.head.x : 0)
          const dy = y - (actor.aerial ? actor.head.y - grabbed.head.y : 0)
          const length = Math.hypot(dx, dy)
          const speed = Math.min(1, Math.max(0, length - 6) / (actor.aerial ? 16 : 39))
          const scale = speed / Math.max(1, Math.hypot(dx, dy / actor.depth))
          return direction(dx * scale, (dy * scale) / actor.depth, angle)
        }
      }
      return direction(
        x + held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
        y + held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp'),
        angle,
      )
    },
  }
}
