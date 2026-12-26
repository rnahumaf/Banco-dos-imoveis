import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Bird, Sparkles, Waves } from 'lucide-react'
import { events, powers, type EventKey, type Power } from '../../shared/circuit-events'
import type { CircuitMove } from '../../shared/circuit'
import type { Room } from '../../shared/game'
import { chime } from '../audio'
import { detailOf, eventIcon, powerIcon, signed } from './city'
import './effects.css'

type Props = { room: Room; last: CircuitMove; id: string }
type Flight = { from: string; to: string; coins?: number; power?: Power; delay: number }

function flights({ room, last, id }: Props) {
  const items: Flight[] = []
  const tile = '[data-space="' + last.to + '"]'
  const score = (id: string) => '[data-seat="' + room.players.findIndex((q) => q.id === id) + '"]'
  function payment(id: string, coins: number, delay: number) {
    if (!coins) return
    const counter = score(id) + ' .circuit-coin'
    const [from, to] = coins > 0 ? [tile, counter] : [counter, tile]
    items.push({ from, to, coins, delay })
  }
  payment(last.id, last.result.coins, 0)
  payment(last.id, last.bonus, last.result.coins ? 350 : 0)
  for (const effect of last.effects ?? []) payment(effect.id, effect.coins, 100)
  if (last.power || last.target) items.push({
    from: score(last.id), to: last.target ? score(last.target) : tile, power: last.power ?? 'jam', delay: 50,
  })
  if (last.granted) items.push({
    from: tile, to: last.id === id ? '[data-power="' + last.granted + '"]' : score(last.id),
    power: last.granted, delay: 310,
  })
  return items
}

function FlightPath({ item, fallback }: { item: Flight; fallback: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const { from, to, delay, power, coins } = item
  useLayoutEffect(() => {
    const host = ref.current!
    const play = host.closest('.circuit-game')!
    const center = (query: string) => {
      const element = play.querySelector(query) ?? play.querySelector(fallback)!
      const { left, top, width, height } = element.getBoundingClientRect()
      return [left + width / 2, top + height / 2]
    }
    const [x, y] = center(from)
    const [u, v] = center(to)
    const transform = (a: number, b: number, scale: number) =>
      'translate(' + a + 'px,' + b + 'px) translate(-50%,-50%) scale(' + scale + ')'
    const anims = Array.from(host.children, (el, i) => el.animate([
      { transform: transform(x, y, 0.6), opacity: 0 },
      { opacity: 1, offset: 0.15 },
      { transform: transform((x + u) / 2 + (i - 1) * 18, Math.max(32, (y + v) / 2 - 52), 1.2), opacity: 1 },
      { transform: transform(u, v, 1), opacity: 1, offset: 0.9 },
      { transform: transform(u, v, 0.5), opacity: 0 },
    ], { duration: 820, easing: 'ease-in-out', fill: 'both', delay: delay + i * 75 }))
    const score = play.querySelector(coins && coins < 0 ? from : to)?.closest('[data-seat], [data-power]')
    if (score) anims.push(score.animate([{ scale: '1' }, { scale: '1.06', filter: 'brightness(1.18)' }, { scale: '1' }],
      { duration: 420, delay: delay + (coins && coins < 0 ? 0 : 670) }))
    return () => anims.forEach((a) => a.cancel())
  }, [from, to, delay, fallback, coins])
  const Icon = power && powerIcon[power]
  return <span ref={ref} className="city-flight" data-flying={power ?? 'coins'}>
    {Icon ? <i className="city-token"><Icon /></i> : <>
      <i className="circuit-coin" /><i className="circuit-coin" /><i className="circuit-coin" />
      <strong className={coins! < 0 ? 'circuit-loss' : 'circuit-gain'}>{signed(coins!)}</strong>
    </>}
  </span>
}

function family(event: EventKey | undefined) {
  switch (event) {
    case 'storm': case 'warning': return 'rain'
    case 'dark': case 'blackout': return 'blackout'
    case 'beast': case 'curupira': case 'rush': case 'monkeys': return 'shake'
    case 'flock': case 'song': case 'owl': case 'urutau': case 'matinta': case 'taxi': return 'birds'
    case 'swim': case 'submerged': case 'ship': case 'flood': case 'dolphin': case 'pink': case 'spawn':
    case 'snake': case 'mother': case 'low': case 'echo': case 'lily': return 'water'
    case 'tropical': case 'ghost': return 'ghost'
    default: return 'spark'
  }
}

export function Celebration({ room, last, id }: Props) {
  const [done, end] = useState(false)
  const [quiet] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const event = last.result.event
  const type = family(event)
  const power = last.target ? 'jam' : last.power ?? last.granted
  const Icon = event ? eventIcon[event] : power ? powerIcon[power] : undefined
  const Particle = type === 'birds' ? Bird : type === 'water' ? Waves : Sparkles
  const fallback = '[data-seat="' + room.players.findIndex((q) => q.id === last.id) + '"]'
  useEffect(() => {
    if (event === 'urutau' || event === 'owl' || event === 'matinta' || event === 'song') chime(event)
    else if (type === 'rain') chime('rain')
    const timeout = setTimeout(() => end(true), 2200)
    return () => clearTimeout(timeout)
  }, [event, type])
  if (done || quiet) return null
  const count = type === 'rain' ? 26 : type === 'birds' ? 5 : 10
  return <>
    {Icon && <div className="city-overlay city-show" data-effect={event ?? power} data-scene={type} aria-hidden="true">
      <div className="city-stage">
        {Array.from({ length: count }, (_, i) => <i key={i} style={{
          '--i': i, '--x': (i * 39 + 3) % 100 + '%', '--y': (i * 31 + 4) % 92 + '%',
        } as CSSProperties}>{type !== 'rain' && <Particle />}</i>)}
        <div className="city-story"><Icon />
          <b>{event ? events[event] : power ? powers[power].name : ''}</b>
          <span>{event ? last.result.text : detailOf(last)}</span>
        </div>
      </div>
    </div>}
    <div className="city-flights" aria-hidden="true">
      {flights({ room, last, id }).map((item, i) => <FlightPath key={i} item={item} fallback={fallback} />)}
    </div>
  </>
}
