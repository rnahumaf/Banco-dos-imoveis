import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { icons } from './place-art'
import { circuitSteps, landmarks, type CircuitMove, type CircuitRoute } from '../../shared/circuit'
import { specialStops } from '../../shared/specials'
import { Connections } from './connections'
import type { City, Table } from '../../shared/circuit-events'
import { colors, type Player } from '../../shared/game'
import { position, squareLayout, verticalLayout, type Layout } from './board-layout'
import { isPortrait } from './compact'
import art from './manaus.svg'
import './board.css'

export type Destination = { to: number; steps: number; other?: number }

type Props = {
  players: Player[]
  route: CircuitRoute
  previous: Player[]
  city?: City
  links?: Table
  journey?: CircuitMove
  specials?: boolean
  blackout?: boolean
  focus?: Destination
  options?: Destination[]
  full?: boolean
  current?: Player
  selected?: number
  choose?: (steps: number) => void
  inspect?: (index: number) => void
  inspected?: number
  moving?: CircuitMove
  onArrive: () => void
}

const palettes = {
  paper: ['#fffef4', '#fff4d8', '#dbbd80', '#164c50'],
  chance: ['#e9defc', '#d0b6fc', '#9775c6', '#523980'],
  theater: ['#ff9675', '#ff7457', '#bd4232', '#812b20'],
  beach: ['#ffe9a1', '#ffc35a', '#dc8830', '#864020'],
  garden: ['#a8ee85', '#6fd29b', '#299067', '#075442'],
  river: ['#81eef3', '#45c8e8', '#1984af', '#064e70'],
  option: ['#ddfff0', '#9be6ce', '#3da288', '#074d47'],
  step: ['#ffe66c', '#ffb61f', '#d47a0e', '#61350d'],
  active: ['#167174', '#06434d', '#032f36', '#fff'],
}
const corners: Partial<Record<number, keyof typeof palettes>> = {
  0: 'theater', 6: 'beach', 12: 'garden', 18: 'river',
}

function Lights() {
  return <svg className="city-lights" width="600" height="600" viewBox="0 0 600 600"
    preserveAspectRatio="none" pointerEvents="none">
    <defs>
      <radialGradient id="lamp"><stop stopColor="#fffddd"/><stop offset=".23" stopColor="#ffdb60" stopOpacity=".86"/>
        <stop offset="1" stopColor="#ffba22" stopOpacity="0"/></radialGradient>
    </defs>
    <g fill="#ffe590" stroke="#fff0b5" strokeLinecap="round">
      <g transform="translate(297 204) skewY(13)" strokeWidth="8">
        {[-94,-76,-59,4,21,38].map((x) => <path key={x} d={`M${x} 103v15m0 29v11`}/>)}
        {[-64,-36,-8].map((x) => <path key={x} d={`M${x} 104v11m0 37v16`}/>)}
      </g>
      <path transform="translate(297 204) skewY(-32)" strokeWidth="7"
        d="M62 167v-14M81 167v-14M100 167v-14M62 198v-11M81 198v-11M100 198v-11" />
      <path strokeDasharray="4 12" strokeWidth="4" d="M0 485L152 376M0 509L152 400M5 87L159 4"/>
      <path strokeDasharray="10 9" strokeWidth="11" transform="translate(251 531) rotate(9)" d="M-48 -18H44M-43 -47H35"/>
    </g>
    {[[297,104],[57,349],[148,379],[478,58],[224,444],[311,506],[249,343],[517,364]].map(([x,y]) =>
      <circle key={x} cx={x} cy={y} r="19" fill="url(#lamp)"/>)}
    {Array.from({ length: 24 }, (_, i) => <circle key={i} cx={264 + i * 83 % 324} cy={16 + i * 73 % 184}
      r={2 + i % 3} fill="#fff98b" style={{ animationDelay: -(i % 6) / 2 + 's' }}/>)}
    <path d="M20 510l43 -19m6 7 20 -10M290 554h34m-20 8h17m82 -104h33m-9 6h21"
      fill="none" stroke="#fff494" strokeLinecap="round" strokeWidth="4" opacity=".75"/>
  </svg>
}

// As margens ficam fora do quadrado original. No celular ele cabe entre as duas colunas.
function Manaus({ layout, lit }: { layout?: Layout; lit: boolean }) {
  const side = layout && 5 * layout.column
  const center = layout?.rows === 7 ? layout.top + layout.row * 3.5 : (layout?.height ?? 0) / 2
  const frame = layout && side
    ? { x: (layout.width - side) / 2, y: center - side / 2, width: side, height: side }
    : { x: 177, y: 165, width: 706, height: 640 }
  return <svg {...frame} viewBox="0 0 600 600" preserveAspectRatio="none" overflow={layout?.rows === 13 ? 'visible' : 'hidden'}
    pointerEvents="none">
    <image href={art} y="-900" width="600" height="2400" preserveAspectRatio="none"/>
    <rect className="night-blue" width="600" height="2400" y="-900" fill="#0a205e" />
    {lit && <Lights />}
  </svg>
}

function BoardBase({ city, layout, blackout }: Pick<Props, 'city' | 'blackout'> & { layout?: Layout }) {
  const lit = !!city && !blackout && city.active?.event !== 'blackout'
  return <>
    <defs>
      <linearGradient id="bd-base" x2=".2" y2="1">
        <stop stopColor="#1c7772"/><stop offset=".64" stopColor="#0c575c"/><stop offset="1" stopColor="#08424a"/>
      </linearGradient>
      <clipPath id="bd-art"><rect x="177" y="165" width="706" height="640" rx="20"/></clipPath>
      <path id="bd-frame" d="M70 20H990Q1038 20 1038 68L1050 906Q1050 957 999 957H61Q10 957 10 906L22 68Q22 20 70 20Z"/>
      {Object.entries(palettes).map(([name, [top, bottom]]) => (
        <linearGradient key={name} id={`bd-${name}`} x2=".15" y2="1">
          <stop stopColor={top}/><stop offset="1" stopColor={bottom}/>
        </linearGradient>
      ))}
    </defs>
    {layout ? <>
      <linearGradient id="bd-margin" x2="0" y2="1">
        <stop stopColor="#075d58"/><stop offset=".25" stopColor="#1d935c"/><stop offset=".5" stopColor="#48b88a"/>
        <stop offset=".75" stopColor="#0a7887"/><stop offset="1" stopColor="#068a95"/>
      </linearGradient>
      <linearGradient id="bd-night" x2="0" y2="1">
        <stop stopColor="#071733"/><stop offset=".14" stopColor="#102044"/>
        <stop offset=".24" stopColor="#142a55" stopOpacity=".12"/>
        <stop offset=".69" stopColor="#212c61" stopOpacity="0"/>
        <stop offset=".86" stopColor="#102044"/><stop offset="1" stopColor="#06132d"/>
      </linearGradient>
      <rect className="map-edge" width={layout.width} height={layout.height} fill="url(#bd-margin)"/>
      <g className="night-sky" pointerEvents="none">
        <rect width={layout.width} height={layout.height} fill="url(#bd-night)"/>
        {Array.from({ length: 60 }, (_, i) => <circle key={i} cx={i * 71 % 101 + '%'} cy={i * 57 % 103 + '%'}
          r={.45 + i % 3 * .35} fill="#c5faff" opacity={.25 + i % 5 * .12}/>)}
      </g>
      <Manaus layout={layout} lit={lit}/>
    </> : <>
      <use href="#bd-frame" y="36" fill="#0a3637" opacity=".16"/>
      <use href="#bd-frame" y="25" fill="#032b37"/>
      <use href="#bd-frame" y="17" fill="#06434a"/>
      <use href="#bd-frame" y="10" fill="#042f39"/>
      <use href="#bd-frame" stroke="#32948c" strokeWidth="5" fill="url(#bd-base)"/>
      <g clipPath="url(#bd-art)">
        <Manaus lit={lit}/>
        <rect x="177" y="165" width="706" height="640" rx="20" fill="none" stroke="#072729" strokeOpacity=".23" strokeWidth="12"/>
      </g>
      {[-457, -510, -464, -510].map((offset, i) => (
        <path key={i} transform={`translate(530 485) rotate(${i * 90}) translate(0 ${offset})`}
          d="M-12 -4l6 4 -6 4 M0 -4l6 4 -6 4 M12 -4l6 4 -6 4" fill="none"
          stroke="#eaffe7" strokeOpacity=".88" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      ))}
    </>}
  </>
}

function Tile({ index, id, layout, count, steps, choose, selected, full, inspect, inspected, specials, blackout }:
  Pick<Props, 'choose' | 'selected' | 'full' | 'inspect' | 'inspected' | 'specials' | 'blackout'> & {
  index: number
  id: number
  layout?: Layout
  count: number
  steps?: number
}) {
  const tile = landmarks[id]
  const { x, y } = position(index, layout)
  const marked = steps !== undefined
  const active = marked && steps === selected
  const special = specials && specialStops.includes(id)
  const chance = specials ? special : tile.kind === 'luck'
  const highlight = specials ? (active ? 'step' : 'option') : (active ? 'active' : 'step')
  const theme = marked ? highlight : corners[id] ?? (chance ? 'chance' : 'paper')
  const Icon = icons[id]
  const size = marked ? 49 : count ? 45 : corners[id] ? 86 : 73
  const iconX = marked ? 29 : count ? -33 : 0
  const label = marked ? `${steps} ${Math.abs(steps) === 1 ? 'casa' : 'casas'}, ${tile.name}` : tile.name
  const select = marked && !full && choose && inspected === undefined
  const pick = select ? () => choose(steps) : inspect ? () => inspect(index) : undefined
  const open = inspected === index
  return <g transform={`translate(${x} ${y}) scale(${layout?.scale ?? 1})`} color={open ? '#07584f' : palettes[theme][3]}
    data-board-step={steps} data-space={index} data-special={special || undefined} data-blackout={(special && blackout) || undefined} data-inspected={open || undefined}
    role={pick || (marked && !full) ? 'button' : 'img'} tabIndex={pick ? 0 : undefined}
    aria-label={inspect && !select ? 'Consultar ' + label + (special ? blackout ? ', sem energia' : ', dado especial' : '') : label}
    aria-pressed={select ? active : undefined} aria-expanded={pick && !select ? open : undefined}
    aria-disabled={marked && !full && !pick ? true : undefined}
    onClick={pick} onKeyDown={event => {
      if (pick && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault()
        if (!event.repeat) pick()
      }
    }}>
    <title>{tile.name}</title>
    {layout && <g transform={'scale(' + 1 / layout.scale + ')'}>
      <rect x={-layout.column / 2} y={-layout.row / 2} width={layout.column} height={layout.row} fill="transparent" />
    </g>}
    <rect x="-65" y="-48" width="130" height="116" rx="19" fill="#082d32" opacity=".65"/>
    <rect x="-65" y="-51" width="130" height="115" rx="18" fill={palettes[theme][2]}/>
    <rect x="-65" y="-58" width="130" height="115" rx="18" fill={`url(#bd-${theme})`}/>
    <path d="M-62 -31v-8q0 -16 16 -16h92q13 0 15 13" stroke="white" strokeOpacity=".62" fill="none" strokeWidth="4" strokeLinecap="round"/>
    {active && <rect x="-65" y="-58" width="130" height="116" rx="18" fill="none" stroke="#ffdd46" strokeWidth="6"/>}
    {open && <rect x="-65" y="-58" width="130" height="116" rx="18" fill="#c6fff2" stroke="#23a67b" strokeWidth="9"/>}
    {marked && <text x={count ? -37 : -28} y="27" textAnchor="middle" fill="currentColor"
      fontFamily="var(--display)" fontSize={steps < 0 ? 54 : count > 2 ? 68 : 81} stroke="currentColor" strokeWidth="2">{steps}</text>}
    {(!count || (!marked && count === 1)) && <Icon x={iconX - size / 2} y={(count ? -17 : 0) - size / 2}
      size={size} style={{ width: size, height: size, strokeWidth: 2.2 }}/>}
    {special && <g transform="translate(44 -39)" pointerEvents="none">
      <rect x="-21" y="-20" width="41" height="41" rx="10" fill="#62369f" stroke="#ffefbc" strokeWidth="4" />
      <path d="M0 -16L4 -5L15 0L4 4L0 15L-4 4L-15 0L-4 -5Z" fill="#fff291" />
    </g>}
  </g>
}

// O número do destino ocupa a esquerda. Os peões compartilham o espaço restante.
function placement(index: number, count: number, slot: number, option: boolean, layout?: Layout) {
  const { x, y } = position(index, layout)
  const unit = layout?.scale ?? 1
  if (count === 1) return { x: x + (option ? 26 : 17) * unit, y: y + 39 * unit, scale: (option ? 0.83 : 1) * unit }
  const columns = count > 4 && !option ? 3 : 2
  const rows = Math.ceil(count / columns)
  const width = (option ? 77 : 126) / columns
  const height = 118 / rows
  const scale = Math.min(width / 82, height / 133)
  const row = Math.floor(slot / columns)
  const inRow = Math.min(columns, count - row * columns)
  return {
    x: x + ((option ? 24 : 0) + (slot % columns - (inRow - 1) / 2) * width) * unit,
    y: y + (-59 + height * (row + 0.5) + 49 * scale) * unit,
    scale: scale * unit,
  }
}

function transformFor({ x, y, scale }: ReturnType<typeof placement>) {
  return `translate(${x}px, ${y}px) scale(${scale})`
}

const shades = [
  ['#ff9783', '#ae1e20', '#750e19'], ['#81ceff', '#104faf', '#112f71'],
  ['#ffeb88', '#c67600', '#854000'], ['#73efac', '#056341', '#08432f'],
  ['#d5acff', '#60318f', '#40215e'], ['#ffa0d2', '#ab2164', '#821145'],
]

function Pawn({ player, seat, spot, moving, onArrive, previous, route, layout }: Pick<Props, 'moving' | 'onArrive' | 'previous' | 'route'> & {
  layout?: Layout
  player: Player
  seat: number
  spot: ReturnType<typeof placement>
}) {
  const ref = useRef<SVGGElement>(null)
  const [light, dark, shadow] = shades[player.color]
  const base = colors[player.color]
  const body = `url(#bd-body-${seat})`
  const arrive = useRef(onArrive)
  useLayoutEffect(() => { arrive.current = onArrive }, [onArrive])
  const actor = moving?.id === player.id
  const side = moving?.effects?.find((e) => e.id === player.id)
  const start = actor ? moving?.from : side?.from
  const landing = moving?.steps ?? 0
  const shift = moving?.target === player.id ? moving.shift ?? 0 : 0
  const extra = actor ? moving?.result.extra ?? 0 : (side?.steps ?? 0) - shift
  const span = moving && Math.max(moving.result.extra ?? 0, ...(moving.effects ?? []).map((e) =>
    Math.abs(e.steps - (moving.target === e.id ? moving.shift ?? 0 : 0)))) + Math.abs(moving.shift ?? 0)
  const sequence = moving?.n
  const { x, y, scale } = spot
  const origin = previous.filter(p => p.pos === start)
  const slot = origin.findIndex((p) => p.id === player.id)
  const count = origin.length
  useLayoutEffect(() => {
    if (start === undefined || !ref.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (!actor) return
      const timer = window.setTimeout(() => arrive.current(), 0)
      return () => clearTimeout(timer)
    }
    let from = placement(start, count, slot, false, layout)
    const frames: Keyframe[] = [{ transform: transformFor(from) }]
    if (!actor) for (let k = 0; k < Math.abs(landing) * 8 + 8; k++) frames.push(frames[0])
    const path: number[] = []
    let index = start
    for (const segment of [actor ? landing : 0, shift, extra]) {
      if (!segment) continue
      if (path.length) path.push(index)
      for (let step = 0; step < Math.abs(segment); step++) {
        index = (index + Math.sign(segment) + route.length) % route.length
        path.push(index)
      }
    }
    for (const [i, at] of path.entries()) {
      if (i && path[i - 1] === at) {
        for (let k = 0; k < 8; k++) frames.push(frames.at(-1)!)
        continue
      }
      const to = i === path.length - 1 ? { x, y, scale } : placement(at, 1, 0, false, layout)
      const jump = (from.y < 155 && to.y < 155 ? 15 : 35) * (layout?.scale ?? 1)
      for (let part = 1; part <= 8; part++) {
        const t = part / 8
        frames.push({ transform: transformFor({
          x: from.x + t * (to.x - from.x),
          y: from.y + t * (to.y - from.y) - Math.sin(t * Math.PI) * jump,
          scale: from.scale + t * (to.scale - from.scale),
        }) })
      }
      from = to
    }
    const animation = ref.current.animate(frames, Math.min(2100, Math.abs(landing) * 170 + (span ? 210 + span * 150 : 0)))
    if (actor) animation.onfinish = () => arrive.current()
    return () => animation.cancel()
  }, [start, shift, extra, sequence, slot, count, x, y, scale, actor, landing, span])

  return <g ref={ref} data-pawn={seat} data-position={player.pos} style={{ transform: transformFor(spot) }}
    role="img" aria-label={`Peão ${seat + 1}, ${player.name}, ${route.tiles[player.pos].name}`}>
    <defs>
      <radialGradient id={`bd-ball-${seat}`} cx=".31" cy=".24" r=".8">
        <stop stopColor={light}/><stop offset=".49" stopColor={base}/>
        <stop offset=".84" stopColor={dark}/><stop offset="1" stopColor={shadow}/>
      </radialGradient>
      <linearGradient id={`bd-body-${seat}`}>
        <stop stopColor={dark}/><stop offset=".24" stopColor={light}/><stop offset=".43" stopColor={base}/>
        <stop offset=".86" stopColor={dark}/><stop offset="1" stopColor={base}/>
      </linearGradient>
    </defs>
    <ellipse cx="7" cy="2" rx="45" ry="18" fill="#041b27" opacity=".28"/>
    <path d="M-39 -10v10a39 15 0 0 0 78 0v-10Z" fill={shadow}/>
    <ellipse cy="-10" rx="39" ry="16" fill={base}/>
    <ellipse cy="-11" rx="37" ry="14" fill={light}/>
    <path d="M-16 -65Q-15 -41 -33 -16C-41 4 41 4 33 -16Q15 -41 16 -65Z" fill={body}/>
    <path d="M-14 -56Q-10 -38 -26 -15Q-20 -10 -11 -10L-6 -54Z" fill="white" opacity=".2"/>
    <ellipse cy="-58" rx="20" ry="9" fill={shadow}/>
    <ellipse cy="-62" rx="21" ry="8" fill={body}/>
    <g transform={scale < 0.6 * (layout?.scale ?? 1) ? 'translate(0 -77) scale(1.25)' : 'translate(0 -85)'}>
      <circle r="31" fill={`url(#bd-ball-${seat})`} stroke={dark} strokeWidth="2"/>
      <ellipse cx="-12" cy="-15" rx="10" ry="6" transform="rotate(-36 -12 -15)" fill="white" opacity=".82"/>
      <text y="17" textAnchor="middle" fontFamily="var(--display)" fontSize="48" fill="#fff"
        paintOrder="stroke" stroke={shadow} strokeWidth="6">{seat + 1}</text>
    </g>
  </g>
}

type Point = { x: number, y: number }
const home = { x: 0, y: 0, scale: 1 }

function useCamera(vertical: boolean, square: boolean, move?: number) {
  const host = useRef<HTMLDivElement>(null)
  const board = useRef<SVGSVGElement>(null)
  const [layout, setLayout] = useState<Layout | undefined>(vertical ? square ? squareLayout(390, 844, 116, 759) : verticalLayout(390, 844, 116, 85, 759) : undefined)
  const view = useRef(home)
  const touches = useRef(new Map<number, Point>())
  const dragged = useRef(false)

  function apply({ x, y, scale }: typeof home) {
    if (!host.current || !board.current) return
    const { clientWidth: width, clientHeight: height } = board.current
    const unit = Math.min(width / 1060, height / 1000) * scale
    const bound = (value: number, extra: number) => {
      const limit = Math.max(0, extra / 2)
      return Math.min(limit, Math.max(-limit, value))
    }
    x = bound(x, vertical ? width * (scale - 1) : 1060 * unit - width)
    y = bound(y, vertical ? height * (scale - 1) : 1000 * unit - height)
    view.current = { x, y, scale }
    board.current.style.transform = transformFor(view.current)
    host.current.dataset.zoomed = String(scale > 1)
  }

  useLayoutEffect(() => {
    const anchor = host.current!.parentElement?.querySelector<HTMLElement>('.play-window')
    const scores = host.current!.parentElement?.querySelector<HTMLElement>('.circuit-scores')
    function resize() {
      if (anchor && board.current && host.current) {
        const parent = host.current.getBoundingClientRect()
        const rect = anchor.getBoundingClientRect()
        const portrait = vertical && isPortrait()
        const area = portrait ? parent : rect
        const w = portrait ? area.width : Math.min(area.width, area.height * (square ? 1 : .61))
        const h = portrait || !square ? area.height : w
        const root = board.current
        root.style.width = w + 'px'
        root.style.height = h + 'px'
        root.style.left = area.left - parent.left + (area.width - w) / 2 + 'px'
        root.style.top = area.top - parent.top + (area.height - h) / 2 + 'px'
        if (vertical) {
          const top = portrait && scores ? scores.getBoundingClientRect().bottom - parent.top + 10 : 7
          const clearance = portrait ? rect.bottom - parent.top : h
          // O aviso de um evento pode acrescentar uma linha antes do lançamento.
          const game = host.current.parentElement!
          const ready = game.querySelector('.die-panel[data-ready]:not([inert])')
          const safe = portrait ? parseFloat(getComputedStyle(game).paddingBottom) : 0
          const bottom = portrait ? Math.max(85 + safe, ready ? h - clearance : 0) : 8
          setLayout(square ? squareLayout(w, h, top, clearance) : verticalLayout(w, h, top, bottom, clearance))
        }
      }
      apply(view.current)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host.current!)
    if (anchor) observer.observe(anchor)
    if (vertical && scores) observer.observe(scores)
    resize()
    return () => observer.disconnect()
  }, [vertical, square])
  useLayoutEffect(() => {
    touches.current.clear()
    apply(home)
  }, [move])

  function down(event: PointerEvent<HTMLDivElement>) {
    const points = touches.current
    if (event.button !== 0 || points.size >= 2) return
    dragged.current = points.size > 0
    points.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const target = (event.target as Element).closest('[data-space]') ?? event.currentTarget
    target.setPointerCapture(event.pointerId)
  }

  function pan(event: PointerEvent<HTMLDivElement>) {
    const points = touches.current
    const previous = points.get(event.pointerId)
    if (!previous) return
    const x = event.clientX, y = event.clientY
    const dx = x - previous.x, dy = y - previous.y
    if (!dragged.current && Math.hypot(dx, dy) < 6) return
    dragged.current = true
    const other = Array.from(points.values()).find(p => p !== previous)
    const viewNow = view.current
    if (other) {
      const before = Math.max(1, Math.hypot(previous.x - other.x, previous.y - other.y))
      const after = Math.hypot(x - other.x, y - other.y)
      const scale = Math.max(1, Math.min(4, viewNow.scale * after / before))
      const rect = board.current!.getBoundingClientRect()
      const ratio = scale / viewNow.scale
      // Mantém o ponto sob o dedo imóvel durante a pinça.
      const ax = other.x - rect.left - rect.width / 2 + viewNow.x
      const ay = other.y - rect.top - rect.height / 2 + viewNow.y
      apply({ x: ax + (viewNow.x - ax) * ratio, y: ay + (viewNow.y - ay) * ratio, scale })
    } else {
      apply({ x: viewNow.x + dx, y: viewNow.y + dy, scale: viewNow.scale })
    }
    points.set(event.pointerId, { x, y })
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    touches.current.delete(event.pointerId)
  }

  return {
    board, layout,
    gestures: {
      ref: host, onPointerDown: down, onPointerMove: pan, onPointerUp: end, onPointerCancel: end,
      onLostPointerCapture: end,
      onClickCapture(event: React.MouseEvent) {
        if (dragged.current && event.detail) event.stopPropagation()
      },
    },
  }
}

export default function CircuitBoard({ players, route, previous, city, current, selected, choose, moving, onArrive,
  full, focus, options, inspect, inspected, links, journey, specials, blackout }: Props) {
  const { gestures, board, layout } = useCamera(!!full, route.length === 24, moving?.n)
  const tiles = route.ids.map((id, index) => {
    const distance = current && (index - current.pos + route.length) % route.length
    const steps = full ? focus?.to === index ? focus.steps : options?.find(option => option.to === index)?.steps :
      distance && circuitSteps.includes(distance) ? distance : undefined
    return { index, id, steps, occupants: players.filter(p => p.pos === index) }
  })
  const pawns = players.map((player, seat) => {
    const { occupants, steps } = tiles[player.pos]
    const spot = placement(player.pos, occupants.length, occupants.indexOf(player), steps !== undefined, layout)
    const moves = moving?.id === player.id || moving?.effects?.some((e) =>
      e.id === player.id && (e.steps || (moving.target === e.id && moving.shift)))
    return { player, seat, spot, move: moves ? moving : undefined }
  })
  // O peão em movimento passa à frente dos demais.
  pawns.sort((a, b) => Number(!!a.move) - Number(!!b.move))
  const highlight = inspected ?? focus?.to
  const lift = layout && highlight !== undefined && !moving
    ? Math.min(0, layout.clearance - position(highlight, layout).y - layout.row / 2) : 0
  const other = focus?.other === undefined ? null : position(focus.other, layout)
  return <div className="circuit-board" {...gestures}>
    <svg ref={board} viewBox={layout ? '0 0 ' + layout.width + ' ' + layout.height : '0 0 1060 1000'}
      role="group" aria-label="Tabuleiro de Manaus">
      <BoardBase city={city} layout={layout} blackout={blackout}/>
      <g transform={'translate(0 ' + lift + ')'}>
        {layout && <rect x={layout.width / 2 - 3 * layout.column} y={layout.top + layout.row / 2}
          width={layout.column * 6} height={layout.row * (layout.rows - 1)} rx={layout.scale * 12}
          fill="none" stroke="#083d44" strokeWidth={layout.scale * 100} pointerEvents="none" />}
        {links && <Connections table={links} layout={layout} inspected={inspected} journey={journey} />}
        {tiles.map(({ index, id, steps, occupants }) => (
          <Tile key={index} index={index} count={occupants.length} {...{ id, layout, steps, choose, selected, full, inspect, inspected, specials, blackout }}/>
        ))}
        {other && <rect transform={`translate(${other.x} ${other.y}) scale(${layout?.scale ?? 1})`} x="-65" y="-58"
          width="130" height="116" rx="18" fill="#d6b4ff66" stroke="#7924ae" strokeWidth="9" pointerEvents="none"/>}
        <g pointerEvents="none">
          {pawns.map(({ player, seat, spot, move }) => (
            <Pawn key={player.id} player={player} seat={seat} spot={spot} route={route} layout={layout}
              previous={previous} moving={move} onArrive={onArrive}/>
          ))}
        </g>
      </g>
    </svg>
  </div>
}
