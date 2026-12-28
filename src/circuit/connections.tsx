import { circuitTiles, type CircuitMove } from '../../shared/circuit'
import { events, type Table } from '../../shared/circuit-events'
import { dependencies, ridesOf } from '../../shared/special-links'
import { position, type Layout } from './board-layout'

type Link = { from: number; to: number; shortcut: boolean; label: string }

// A sala preserva a última jogada depois de Continuar. Só a animação e a
// história podem mostrá-la, enquanto os vínculos vigentes sobrevivem à leitura.
export function connections(g: Table, journey?: CircuitMove) {
  const links = new Map<string, Link>()
  const pair = (a: number, b: number) => [Math.min(a, b), Math.max(a, b)].join('-')
  for (const { from, to, detail } of dependencies(g)) {
    const key = pair(from, to)
    const previous = links.get(key)
    links.set(key, { from, to, shortcut: false, label: previous ? previous.label + '. ' + detail : detail })
  }
  if (journey) for (const { from, to } of ridesOf(journey)) {
    const key = pair(from, to)
    const event = g.circuit?.specials?.event
    const label = circuitTiles[from].name + ' → ' + circuitTiles[to].name + (event ? ' · ' + events[event] : '')
    links.set(key, { from, to, shortcut: true, label })
  }
  return [...links.values()]
}

export function Connections({ table, layout, inspected, journey }: {
  table: Table; layout?: Layout; inspected?: number; journey?: CircuitMove
}) {
  const unit = layout?.row ?? 130
  const center = position(0, layout)
  const right = position(12, layout)
  const cx = (center.x + right.x) / 2, cy = (center.y + right.y) / 2
  const thickness = Math.max(1.45, unit * .039)
  return <g pointerEvents="none" fill="none" strokeLinecap="round">
    {connections(table, journey).map(({ from, to, shortcut, label }) => {
      const start = position(from, layout), end = position(to, layout)
      const close = Math.hypot(start.x-end.x, start.y-end.y) < unit*2.3
      const light = shortcut || inspected === undefined || inspected === from || inspected === to
      const color = light ? '#fff793' : '#ffd487'
      function anchor(p: typeof start) {
        const dx = Math.sign(cx-p.x)*Number(Math.abs(cx-p.x) > 2.8*unit)
        const dy = Math.sign(cy-p.y)*Number(Math.abs(cy-p.y) > 2.8*unit)
        const reach = (close ? 1.15 : 1.58)*unit
        return { x: p.x + dx*unit*.59, y: p.y + dy*unit*.59,
          u: p.x + dx*reach, v: p.y + dy*reach, angle: Math.atan2(-dy,-dx)*180/Math.PI }
      }
      const a = anchor(start), b = anchor(end)
      const path = 'M'+a.x+' '+a.y+'C'+a.u+' '+a.v+' '+b.u+' '+b.v+' '+b.x+' '+b.y
      const w = thickness*(light ? 1.34 : 1)
      return <g key={from+'-'+to} data-connection={from+'-'+to} data-route={shortcut || undefined} data-lit={light || undefined}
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
