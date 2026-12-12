// Em modo instalado, o gesto na borda de um painel não deve chegar à página do iOS.
export function keepViewport() {
  const events = new AbortController()
  const options = { signal: events.signal, capture: true }
  let start: Touch | undefined
  document.addEventListener(
    'touchstart',
    (e) => {
      start = e.touches.length === 1 ? e.touches[0] : undefined
    },
    { ...options, passive: true },
  )
  document.addEventListener(
    'touchmove',
    (e) => {
      const prev = start
      start = e.touches.length === 1 ? e.touches[0] : undefined
      if (!e.cancelable || !prev || !start || prev.identifier !== start.identifier) return
      const dy = start.clientY - prev.clientY
      if (!dy || Math.abs(dy) < Math.abs(start.clientX - prev.clientX)) return
      for (const node of e.composedPath()) {
        if (!(node instanceof HTMLElement)) continue
        if (node.classList.contains('map-stage')) break
        const max = node.scrollHeight - node.clientHeight
        if (max > 0 && /^(auto|scroll)$/.test(getComputedStyle(node).overflowY)) {
          if (dy > 0 ? node.scrollTop > 0 : node.scrollTop < max - 0.5) return
          break
        }
      }
      e.preventDefault()
    },
    { ...options, passive: false },
  )
  return () => events.abort()
}
export function topOfApp() {
  document.getElementById('root')?.scrollTo(0, 0)
}
