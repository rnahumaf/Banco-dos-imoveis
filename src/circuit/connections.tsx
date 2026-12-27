import { circuitTiles } from '../../shared/circuit'
import { copiedPrize, events, inCenter, isForest, riverRide, statusOf, trailing, type EventKey, type Table } from '../../shared/circuit-events'
import { stops } from '../../shared/special-journey'
import { position, type Layout } from './board-layout'

type Link = { from: number; to: number; event: EventKey; shortcut: boolean; active: boolean }

// Atalhos conhecidos continuam no mapa mesmo fora do horário. Os destinos variáveis
// aparecem assim que o evento define os dois extremos e duram enquanto houver relação.
export function connections(g: Table) {
  const links = new Map<string, Link>()
  const active = g.circuit?.city?.active
  function add(from: number, to: number, event: EventKey, shortcut = false, live = false) {
    to %= circuitTiles.length
    if (from === to || !circuitTiles[to]) return
    const key = [Math.min(from, to), Math.max(from, to)].join('-')
    const old = links.get(key)
    const lit = live || active?.event === event || g.circuit?.specials?.event === event
    if (!old || lit || (!old.active && shortcut)) links.set(key, { from, to, event, shortcut, active: lit })
  }
  add(2, 3, 'snake', true)
  add(3, 6, 'mother', true)
  add(6, 8, 'tropical', true)
  add(17, 18, 'ship', true)
  add(17, 21, 'flood', true, active?.event === 'warning')
  add(11, 12, 'cuts', false, active?.event === 'research')
  add(9, 12, 'flock')
  add(3, 20, 'low')
  if (active?.event === 'flock' && active.at !== undefined) {
    add(9, active.at, 'flock')
    add(active.at, 12, 'taxi', true, true)
  }
  if (active?.event === 'submerged') {
    for (const at of [3,15,17,18,20]) add(at, copiedPrize('echo', at)!, 'submerged')
  }
  if (active?.event === 'spawn') {
    for (const at of [3,15,18]) add(at, at+2, 'spawn', true)
  }
  if (active?.event === 'song') {
    for (const at of [9,11,14]) add(12, at, 'song')
  }
  for (const p of g.players) {
    const cafe = statusOf(g, p.id).coffee
    if (cafe !== undefined) {
      add(3, cafe, 'matinta', false, true)
      add(cafe, cafe+3, 'coffee', true, true)
    }
    if (inCenter(p.pos)) add(0, p.pos, 'festival')
    if (isForest(p.pos)) add(p.pos, p.pos+2, 'beast', true)
  }
  const actor = g.players[g.turn]
  const face = g.circuit?.specials?.deciding && g.circuit.specials.roll?.face
  if (face && actor.pos + face === circuitTiles.length && stops(g, 0).some(o => o.event === 'ghost'))
    add(0, face, 'ghost', true, true)
  for (const o of stops(g, 15)) {
    if (o.event === 'pink' && o.extra) add(15, 15 + o.extra, 'pink', true)
    if (o.event === 'dolphin') {
      const last = trailing(g, actor, 15)
      const from = last === actor ? 15 : last.pos
      add(from, from + riverRide(from), 'dolphin', true)
    }
  }
  const last = g.circuit?.last
  if (last?.result.extra && g.circuit?.specials?.event)
    add(last.to, last.to + last.result.extra, g.circuit.specials.event, true, true)
  for (const move of last?.effects ?? []) {
    if (move.steps && g.circuit?.specials?.event) add(move.from, move.from + move.steps, g.circuit.specials.event, true, true)
  }
  return [...links.values()]
}

export function Connections({ table, layout, inspected }: { table: Table; layout?: Layout; inspected?: number }) {
  const unit = layout?.row ?? 130
  const center = position(0, layout)
  const right = position(12, layout)
  const cx = (center.x + right.x) / 2, cy = (center.y + right.y) / 2
  const thickness = Math.max(1.45, unit * .039)
  return <g pointerEvents="none" fill="none" strokeLinecap="round">
    {connections(table).map(({ from, to, shortcut, active, event }) => {
      const start = position(from, layout), end = position(to, layout)
      const close = Math.hypot(start.x-end.x, start.y-end.y) < unit*2.3
      const light = active || inspected === from || inspected === to
      const color = light ? '#fff793' : shortcut ? '#92fff1' : '#ffd487'
      function anchor(p: typeof start, q: typeof end) {
        const dx = Math.sign(cx-p.x)*Number(Math.abs(cx-p.x) > 2.8*unit)
        const dy = Math.sign(cy-p.y)*Number(Math.abs(cy-p.y) > 2.8*unit)
        const corner = dx && dy
        const reach = (close ? 1.15 : 1.58)*unit
        // Na esquina, separe as pontas de acordo com o lado de chegada.
        const sideX = corner && p.x === q.x ? .3 : .52
        const sideY = corner && p.y === q.y ? .3 : .52
        return { x: p.x + dx*unit*sideX, y: p.y + dy*unit*sideY,
          u: p.x + dx*reach, v: p.y + dy*reach, angle: Math.atan2(-dy,-dx)*180/Math.PI }
      }
      const a = anchor(start, end), b = anchor(end, start)
      const path = 'M'+a.x+' '+a.y+'C'+a.u+' '+a.v+' '+b.u+' '+b.v+' '+b.x+' '+b.y
      const w = thickness*(light ? 1.34 : 1)
      const label = circuitTiles[from].name + (shortcut ? ' → ' : ' · ') + circuitTiles[to].name + ' · ' + events[event]
      return <g key={from+'-'+to} data-connection={from+'-'+to} data-lit={light || undefined}
        role="img" aria-label={label} opacity={light ? 1 : .83}>
        <path d={path} stroke="#093d46" strokeWidth={w*2.35} opacity=".72"/>
        <path d={path} stroke={color} strokeWidth={w} strokeDasharray={shortcut ? undefined : w*1.7+' '+w*2.4} />
        <circle cx={a.x} cy={a.y} r={w*1.55} fill={color} stroke="#073e4a" strokeWidth={w*.55}/>
        {shortcut ? <path d="M.6 0L-3.7 -2.3L-3 0L-3.7 2.3Z" transform={'translate('+b.x+' '+b.y+') rotate('+b.angle+') scale('+w+')'}
          fill={color} stroke="#073e4a" strokeWidth=".45" strokeLinejoin="round" /> :
          <circle cx={b.x} cy={b.y} r={w*1.55} fill={color} stroke="#073e4a" strokeWidth={w*.55}/>}
      </g>
    })}
  </g>
}
