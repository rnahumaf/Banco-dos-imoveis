import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Power } from '../../shared/circuit-events'
import type { CircuitMove } from '../../shared/circuit'
import type { Room } from '../../shared/game'
import { powerIcon, signed } from './city'
import './effects.css'

type Props = { room: Room; last: CircuitMove; id: string }
type Flight = { from: string; to: string; coins?: number; power?: Power; delay: number }

function flights({ room, last, id }: Props) {
  const items: Flight[] = []
  const tile = '[data-space="' + last.to + '"]'
  const score = (id: string) => '[data-seat="' + room.players.findIndex((q) => q.id === id) + '"]'
  function payment(id: string, coins: number, delay: number, source = tile) {
    if (!coins) return
    const counter = score(id) + ' .circuit-coin'
    const [from, to] = coins > 0 ? [source, counter] : [counter, source]
    items.push({ from, to, coins, delay })
  }
  if (room.circuit?.specials) {
    const delays = new Map<string, number>()
    for (const { id, coins, at } of room.circuit.specials.payments ?? []) {
      const delay = delays.get(id) ?? 0
      payment(id, coins, delay, '[data-space="' + at + '"]')
      delays.set(id, delay + 290)
    }
    return items
  }
  payment(last.id, last.result.coins, 0)
  payment(last.id, last.bonus, last.result.coins ? 350 : 0)
  for (const effect of last.effects ?? []) payment(effect.id, effect.coins, 100)
  if (last.power || last.target) items.push({
    from: score(last.id), to: last.target && last.target !== last.id ? score(last.target) : tile,
    power: last.power ?? 'jam', delay: 50,
  })
  if (last.granted) items.push({
    from: tile, to: last.id === id ? '[data-award="' + last.granted + '"], [data-power="' + last.granted + '"]' : score(last.id),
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
    const score = play.querySelector(coins && coins < 0 ? from : to)?.closest('[data-seat], [data-power], [data-award]')
    if (score) anims.push(score.animate([{ scale: '1' }, { scale: '1.06', filter: 'brightness(1.18)' }, { scale: '1' }],
      { duration: 420, delay: delay + (coins && coins < 0 ? 0 : 670) }))
    return () => anims.forEach((a) => a.cancel())
  }, [from, to, delay, fallback, coins])
  const Icon = power && powerIcon[power]
  return <span ref={ref} className="city-flight" data-flying={power ?? 'coins'}>
    {Icon ? <i className="city-token"><Icon /></i> : <>
      {Array.from({ length: Math.min(3, Math.abs(coins!)) }, (_, i) => <i key={i} className="circuit-coin" />)}
      <strong className={coins! < 0 ? 'circuit-loss' : 'circuit-gain'}>{signed(coins!)}</strong>
    </>}
  </span>
}

// A sala visível muda depois do dado e do peão. Entrar ou recarregar não repete pagamentos.
export function Payments({ room, id }: Pick<Props, 'room' | 'id'>) {
  const firstVersion = useRef(room.version)
  const last = room.circuit?.last
  if (!last || firstVersion.current === room.version || !room.circuit?.specials?.payments?.length) return null
  return <Celebration key={room.version} {...{ room, last, id }} />
}

export function Celebration({ room, last, id }: Props) {
  const [done, end] = useState(false)
  const [quiet] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const fallback = '[data-seat="' + room.players.findIndex((q) => q.id === last.id) + '"]'
  useEffect(() => {
    const timeout = setTimeout(() => end(true), 1800)
    return () => clearTimeout(timeout)
  }, [])
  if (done || quiet) return null
  return <div className="city-flights" aria-hidden="true">
    {flights({ room, last, id }).map((item, i) => <FlightPath key={i} item={item} fallback={fallback} />)}
  </div>
}
