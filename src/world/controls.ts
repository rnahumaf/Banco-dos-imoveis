import { direction } from './roam'

export function controls(stage: HTMLElement, enabled: () => boolean) {
  const events = new AbortController()
  const signal = events.signal
  const pad = stage.querySelector<HTMLElement>('[data-stick]')!
  const handle = pad.firstElementChild as HTMLElement
  const keys = new Set<string>()
  let id: number | undefined,
    x = 0,
    y = 0,
    clientX = 0,
    clientY = 0
  const canWalk = () =>
    enabled() && !document.querySelector('dialog[open]') && !!stage.closest('.street-mode')
  function release() {
    const last = id
    id = undefined
    if (last !== undefined && stage.hasPointerCapture(last)) stage.releasePointerCapture(last)
    x = y = 0
    pad.hidden = true
  }
  function clear() {
    release()
    keys.clear()
  }
  window.addEventListener('blur', clear, { signal })
  document.addEventListener('visibilitychange', clear, { signal })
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
      keys.add(e.code)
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
      if (e.clientX - r.left > r.width * 0.5 || (e.target as Element).closest('button')) return
      e.stopImmediatePropagation()
      id = e.pointerId
      clientX = e.clientX
      clientY = e.clientY
      stage.setPointerCapture(id)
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
      const scale = 1 / Math.max(39, Math.hypot(dx, dy))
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
    dispose() {
      clear()
      events.abort()
    },
    read(angle: number) {
      if (!canWalk()) clear()
      return direction(
        x + held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
        y + held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp'),
        angle,
      )
    },
  }
}
