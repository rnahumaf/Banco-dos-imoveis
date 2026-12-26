import type { Vector3 } from 'three'
import { places } from '../../shared/manaus/map'
import { colors, type Room } from '../../shared/game'
import type { Route } from '../../shared/manaus/model'
import { avenues } from './art'
import type { Framing, Pixel } from './framing'
import { travel } from './trajectory'

type Box = { left: number; right: number; top: number; bottom: number }
type Site = { centers: Vector3[]; heights: number[] }
const names = [
  'Largo de São Sebastião', 'Feira', 'Teatro Amazonas', 'Porto de Manaus', 'Mercado Adolpho Lisboa',
  'Ponta Negra', 'Ponte Rio Negro', 'Arena da Amazônia', 'Aeroporto Eduardo Gomes', 'MUSA',
  'Reserva Ducke', 'Encontro das Águas', 'Igapó do Janauari', 'Botos',
]
const order = [2, 7, 1, 4, 3, 6, 5, 11, 8, 9, 10, 12, 13]
const svg = 'http://www.w3.org/2000/svg'
const intersects = (a: Box, b: Box) =>
  a.left < b.right + 5 && a.right + 5 > b.left && a.top < b.bottom + 5 && a.bottom + 5 > b.top

export function signs(
  root: HTMLElement, view: Framing, sites: Site, select: (tile: number | null) => void,
) {
  const layer = root.querySelector<HTMLElement>('.manaus-signs')!
  const credit = root.querySelector<HTMLElement>('.manaus-credit')!
  const route = document.createElementNS(svg, 'svg')
  const strokes = ['border', 'path', 'steps'].map((name) => {
    const line = document.createElementNS(svg, 'path')
    line.setAttribute('class', name)
    route.appendChild(line)
    return line
  })
  route.setAttribute('aria-hidden', 'true')
  layer.appendChild(route)
  const labels = places.map((place) => {
    const button = document.createElement('button')
    button.className = 'manaus-place'
    button.dataset.place = String(place.id)
    button.type = 'button'
    const name = document.createElement('span'), cost = document.createElement('b')
    name.textContent = names[place.id] ?? place.name
    button.appendChild(name)
    button.appendChild(cost)
    button.title = place.name
    button.onclick = () => select(place.id)
    button.hidden = true
    layer.appendChild(button)
    return { button, cost }
  })
  const inks = document.createElementNS(svg, 'svg')
  inks.setAttribute('aria-hidden', 'true')
  layer.insertBefore(inks, route)
  const streets = avenues.map((avenue, i) => {
    const curve = document.createElementNS(svg, 'path')
    const label = document.createElementNS(svg, 'text')
    const text = document.createElementNS(svg, 'textPath')
    curve.id = 'mn-via-' + i
    label.setAttribute('class', 'manaus-avenue')
    text.setAttribute('href', '#' + curve.id)
    text.setAttribute('startOffset', '50%')
    text.setAttribute('text-anchor', 'middle')
    label.setAttribute('dy', '4')
    text.textContent = avenue.name
    label.appendChild(text)
    inks.appendChild(curve)
    inks.appendChild(label)
    return { label, curve }
  })
  const rivers = [
    { name: 'Rio Negro', x: -26.4, z: 31.8, angle: 19, channel: false },
    { name: 'Rio Negro', x: 50.3, z: 21.2, angle: -28, channel: true },
    { name: 'Rio Solimões', x: 58.35, z: 31.6, angle: -74, channel: true },
  ].map(site => {
    const badge = document.createElement('span')
    badge.className = 'manaus-river'
    badge.textContent = site.name
    layer.appendChild(badge)
    return { ...site, badge }
  })
  const pointer = document.createElement('span')
  pointer.className = 'manaus-pointer'
  pointer.hidden = true
  layer.appendChild(pointer)
  let reachable = new Map<number, Route>()
  let choices: number[] = []
  let path: ReturnType<typeof travel> | undefined
  let target: number | null = null, origin = 0
  let candidate: Route | undefined
  function preview(tile: number | null, p?: Pixel) {
    pointer.hidden = !p
    if (p) pointer.style.transform = `translate(${p.x}px,${p.y}px)`
    const track = p && tile !== null ? reachable.get(tile) : candidate
    path = track ? travel(track.path) : undefined
    route.classList.toggle('water', !!path?.parts.some((part) => part.mode === 'barco'))
    route.style.display = path ? '' : 'none'
  }
  function sync(room: Room, pos: number, selected: number | null, options: Route[], routeIndex: number) {
    origin = pos
    target = selected
    reachable = new Map()
    for (const path of options) {
      const dest = path.path.at(-1)!
      if (!reachable.has(dest)) reachable.set(dest, path)
    }
    const alternatives = options.filter((path) => path.path.at(-1) === selected)
    candidate = alternatives[routeIndex] ?? alternatives[0]
    preview(null)
    choices = [...new Set([...(target === null ? [] : [target]), ...order, ...reachable.keys(), ...places.map(p => p.id)])]
    for (const p of places) {
      const { button, cost } = labels[p.id]
      const fee = (p.id === target ? candidate : reachable.get(p.id))?.cost
      cost.textContent = fee ? String(fee) : ''
      const owner = room.players.find((q) => q.id === room.lots[p.id]?.owner)
      button.style.setProperty('--owner', owner ? colors[owner.color] : 'transparent')
      button.classList.toggle('active', p.id === target)
      button.classList.toggle('owned', !!owner)
      button.setAttribute('aria-label', p.name)
      button.setAttribute('aria-pressed', String(p.id === target))
    }
    return path?.parts.flatMap(part => part.points)
  }
  function pick(point: Pixel, reachableOnly: boolean) {
    let id: number | null = null
    let best = Infinity
    for (const p of places) {
      if (reachableOnly && !reachable.has(p.id)) continue
      const center = sites.centers[p.id]
      const icon = view.screen(center, center.y)
      const gate = view.screen(p)
      const height = sites.heights[p.id]
      const radius = Math.max(20, Math.min(108, (height > 4 ? 3.5 : 1.9) / view.u))
      const dist = Math.min(
        Math.hypot(point.x - gate.x, point.y - gate.y) / Math.max(21, 1.12 / view.u),
        Math.hypot(point.x - icon.x, point.y - icon.y) / radius,
      )
      if (dist < best && dist <= (reachableOnly ? 1.45 : 1)) {
        best = dist
        id = p.id
      }
    }
    return id
  }
  function layout() {
    const { width, height, panel, zoom } = view.view
    const base = panel && panel.width > width * 0.68 ? height - panel.top : 0
    credit.style.bottom = (base + 5) + 'px'
    const compact = width < 720
    const wide = view.u * width > (compact ? 45 : 116)
    const blocked: Box[] = []
    const header = width >= 900 ? 6 : view.view.header
    if (width >= 900) blocked.push(...view.view.obstacles ?? [])
    if (panel) blocked.push(panel)
    if (zoom) blocked.push(zoom)
    const here = view.screen(places[origin], 0.8)
    blocked.push({ left: here.x - 18, right: here.x + 18, top: here.y - 22, bottom: here.y + 18 })
    const shown = new Set<number>()
    const maxLabels = Math.min(11, Math.max(5, Math.floor(width * (height - base) / 87000)))
    // Deixa as fachadas e a cúpula livres, mesmo quando os bairros ao norte estão ao alcance.
    for (const id of [2, 4, 7, 8]) {
      const site = sites.centers[id]
      const head = view.screen(site, sites.heights[id]), door = view.screen(site)
      const half = (id === 7 ? 4.9 : 3.75) / view.u
      blocked.push({ left: head.x - half, right: head.x + half, top: head.y + 3, bottom: door.y + 0.65 / view.u })
    }
    // No Encontro, identifique os dois canais antes de posicionar os negócios da margem.
    let waterNames = false
    for (const id of choices) {
      if (id !== target && (origin === 11 || target === 11) && !waterNames) {
        labelRivers(blocked, header, height - base, width)
        waterNames = true
      }
      if (shown.size >= maxLabels) break
      const place = places[id]
      if (id !== target && (id === origin || (wide && !order.includes(id)))) continue
      if (id !== target && !order.includes(id) && shown.size >= 3 && view.u * width > (compact ? 22 : 53)) continue
      const center = sites.centers[id]
      const head = view.screen(center, sites.heights[id])
      const mid = view.screen(center, center.y)
      if (mid.x < -12 || mid.x > width + 12 || mid.y < header - 10 || mid.y >= height - base) continue
      const button = labels[id].button
      const title = names[id] ?? place.name
      const scale = compact ? 1 : 1.12
      const w = scale * Math.min((id === 4 || id === 3) ? 125 : 158, 18 + title.length * 9 + (reachable.has(id) ? 18 : 0))
      const h = scale * (id === 4 ? 62 : title.length > 12 ? 51 : 44)
      const side = Math.min(95, Math.max(32, center.y * 0.8 / view.u))
      // A Djalma passa entre a Arena e o Teatro. Afaste os nomes conforme a escala.
      const arenaOffset = view.u > 0.09 ? -77 : -54
      const offsetX = compact ? 0 : id === 7 ? arenaOffset : id === 2 ? 40 : 0
      const positions = [
        [head.x + offsetX, head.y - h / 2 - (id === 7 ? 9 : 4)],
        [mid.x - side - w / 2, mid.y], [mid.x + side + w / 2, mid.y],
      ]
      if (id === 1) positions.unshift([mid.x - 43, mid.y - 31], [mid.x - w / 2 - 20, mid.y - 27])
      if (id === 4) positions.unshift([mid.x - w / 2 - 4 / view.u - 7, mid.y + 9])
      if (id === 3) positions.unshift([mid.x - w / 2 - 33, mid.y + 8], [mid.x, mid.y + 56])
      if (id === 8) positions.push([mid.x, mid.y + 69], [mid.x + 170, mid.y + 64])
      if (id === 9) positions.push([mid.x - 82, mid.y + 36], [mid.x - 74, mid.y + 86])
      for (const [cx, cy] of positions) {
        const x = Math.max(8, Math.min(width - w - 8, cx - w / 2)), y = cy - h / 2
        if (Math.abs(x + w / 2 - mid.x) > w / 2 + Math.max(side, 4.2 / view.u) + 12 ||
            y < header + 4 || y + h > height - base - 20) continue
        const box = { top: y, bottom: y + h, left: x, right: x + w }
        if (blocked.some((area) => intersects(area, box))) continue
        // Preserve o alvo de toque de 44 px. A tinta dos letreiros não ocupa
        // todo o botão e a avenida pode passar pelo espaço livre nas bordas.
        blocked.push({ ...box, top: y + 7, bottom: y + h - 7 })
        shown.add(id)
        button.hidden = false
        button.style.width = w + 'px'
        button.style.height = h + 'px'
        button.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`
        break
      }
    }
    for (const [id, { button }] of labels.entries()) if (!shown.has(id)) button.hidden = true
    for (const [i, { path, name }] of avenues.entries()) {
      const { curve, label } = streets[i]
      label.style.display = 'none'
      if (wide || name === 'Orla') continue
      const screen = path.map(p => view.screen(p))
      const size = compact ? 12 : Math.max(12, Math.min(14, 1.13 / view.u))
      label.style.fontSize = size + 'px'
      const radius = name.length * size * 0.268
      for (const offset of [0.26, 0.61, 0.45, 0.35, 0.5, 0.7, 0.14, 0.85, 0.55, 0.59, 0.63, 0.4, 0.31, 0.66, 0.67, 0.68, 0.69]) {
        const middle = Math.round(offset * (path.length - 1))
        const edge = (delta: number) => {
          let j = middle, length = 0
          while (length < radius && screen[j + delta]) {
            const a = screen[j]
            j += delta
            const b = screen[j]
            length += Math.hypot(b.x - a.x, b.y - a.y)
          }
          return length < radius ? -1 : j
        }
        const start = edge(-1), end = edge(1)
        if (start < 0 || end < 0) continue
        const span = screen.slice(start, end + 1)
        const a = span[0], b = span.at(-1)!
        if (Math.hypot(b.x - a.x, b.y - a.y) < 1.65 * radius) continue
        const samples = span.map(({ x, y }) => ({ left: x - 9, right: x + 9, top: y - 9, bottom: y + 9 }))
        if (samples.some(box => box.left < 8 || box.right > width - 8 || box.top < header + 4 ||
            box.bottom > height - base - 14 || blocked.some(area =>
              box.left < area.right && box.right > area.left && box.top < area.bottom && box.bottom > area.top))) continue
        if (a.x > b.x) span.reverse()
        curve.setAttribute('d', 'M' + span.map(p => p.x.toFixed(1) + ',' + p.y.toFixed(1)).join('L'))
        label.style.display = ''
        blocked.push(...samples)
        break
      }
    }
    if (!waterNames) labelRivers(blocked, header, height - base, width)
    if (path) {
      const d = path.parts.map((part) => part.points.map((p, i) => {
        const q = view.screen(p, part.mode === 'barco' ? -0.2 : 0.1)
        return (i === 0 ? 'M' : 'L') + q.x.toFixed(1) + ',' + q.y.toFixed(1)
      }).join('')).join('')
      for (const stroke of strokes) stroke.setAttribute('d', d)
    }
  }
  function labelRivers(blocked: Box[], header: number, bottom: number, width: number) {
    const marked = new Set<string>()
    for (const river of rivers) {
      const { x, y } = view.screen(river)
      // Os dois canais são estreitos no Encontro. A inscrição segue a margem.
      const scale = river.channel ? Math.min(1, 0.063 / view.u) : 1
      const angle = river.angle * Math.PI / 180
      const w = river.name.length * 6 * scale
      const dx = Math.abs(w * Math.cos(angle)) + 10, dy = Math.abs(w * Math.sin(angle)) + 11
      const box = { left: x - dx, right: x + dx, top: y - dy, bottom: y + dy }
      river.badge.hidden = scale < 0.72 || marked.has(river.name) || view.u > 0.135 ||
        box.left < 8 || box.right > width - 8 || box.top < header || box.bottom > bottom ||
        blocked.some(area => intersects(area, box))
      if (!river.badge.hidden) {
        marked.add(river.name)
        blocked.push(box)
        river.badge.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${river.angle}deg) scale(${scale})`
      }
    }
  }
  return { layout, sync, preview, pick, hide: (hidden: boolean) => { layer.hidden = hidden }, dispose: () => layer.replaceChildren() }
}
