import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowUp, CircleOff, CirclePlus, Copy, MinusCircle, Smartphone, Undo2 } from 'lucide-react'
import { grip, normalize, turn, type Gesture, type Quaternion, type Vec } from '../../shared/die'
import { instructions, sides, symbols, type Roll } from '../../shared/specials'
import { dieTheme, drawDie, initialPose } from './die-model'
import { useTable } from './dice-table'

const marks = [Copy, Undo2, ArrowUp, CirclePlus, MinusCircle, CircleOff]
export function Die({ kind, face }: { kind: Roll; face: number }) {
  const Mark = marks[face-1]
  const special = kind === 'special'
  return <span className="rolled-face" data-theme={dieTheme(kind)} data-four={sides(kind) === 4 || undefined} data-symbol={special || undefined}
    aria-label={instructions[kind] + ' · ' + (special ? instructions[symbols[face-1]] : face)} role="img">
    {special ? <Mark /> : face}
  </span>
}

type MotionApi = typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> }
const sensor = window.DeviceMotionEvent as MotionApi | undefined
let enabled = false
const clamp = (x: number, limit: number) => Math.max(-limit, Math.min(limit, x))
const aspectRatio = () => Math.min(1800, Math.max(550, Math.round(innerWidth / innerHeight * 1000)))

type Hold = {
  id: number; x: number; y: number; time: number; angle?: number
  dx: number; dz: number; length: number; turns: number; speed: number
  twist: number; q: Quaternion; aspect: number; noise: number
}
function begin(id: number, x: number, y: number, time: number, kind: Roll): Hold {
  return { id, x, y, time, dx: 0, dz: 0, length: 0, turns: 0, speed: 0, twist: 0, noise: 1,
    q: initialPose(sides(kind)), aspect: aspectRatio() }
}
function record(h: Hold, x: number, y: number, time: number, pressure: number, tilt = 0) {
  const dx = x - h.x, dz = y - h.y
  const distance = Math.hypot(dx, dz)
  if (distance < 1) return
  const ms = Math.max(4, Math.min(90, time - h.time))
  const angle = Math.atan2(dz, dx)
  const change = angle - (h.angle ?? angle)
  const bend = Math.atan2(Math.sin(change), Math.cos(change))
  h.turns += Math.abs(bend)
  h.twist = h.twist * .72 + Math.sin(bend/2)*.28
  h.speed = .66*h.speed + .34*Math.min(3, distance/ms)
  h.dx = .38*h.dx + .62*dx/ms
  h.dz = .38*h.dz + .62*dz/ms
  h.length += distance
  for (const n of [time, dx, dz, pressure, tilt]) h.noise = Math.imul(h.noise ^ Math.round(n*100), 16777619)
  const jitter = h.noise / 2147483648
  h.q = turn(h.q, [dz / 41, -bend * .6 + tilt + jitter * .025, -dx / 41])
  h.angle = angle
  h.time = time
  h.x = x
  h.y = y
}
function position(h: Hold) {
  const width = Math.min(innerWidth - 30, (innerHeight - 42) * h.aspect/1000, 920)
  const height = width * 1000 / h.aspect
  const margin = Math.min(width, height) * .145
  return {
    x: Math.round(clamp((h.x - innerWidth/2) * 1000 / (width/2 - margin), 1000)),
    z: Math.round(clamp((h.y - innerHeight/2 - 30) * 1000 / (height/2 - margin), 1000)),
  }
}
function release(h: Hold, time: number): Gesture {
  const { x, z } = position(h)
  const elapsed = Math.max(0, time - h.time)
  const energy = Math.min(1, h.speed * .48 + h.length / 940)
  const speed = (610 + 710*energy) * (.38 + .62*Math.exp(-elapsed / 140))
  const dir = Math.atan2(h.dz, h.dx)
  const vx = Math.cos(dir), vz = Math.sin(dir)
  const spin = 1320 + 1820*energy
  const variation = (Math.imul(h.noise ^ Math.round(time*100), 16777619) / 2147483648)
  // Só enviamos a pose e o impulso no instante da soltura. A amostragem bruta fica no aparelho.
  return {
    aspect: h.aspect, x, z,
    rotation: normalize(h.q).map(n => Math.round(n*10000)) as Quaternion,
    velocity: [Math.round(vx*speed - x*.29), Math.round(240 + 430*energy + variation*36), Math.round(vz*speed - z*.37)],
    spin: [vz*spin + h.twist*300, h.twist*2600 + variation*400, -vx*spin + variation*170].map(Math.round) as Vec,
  }
}

export function MotionDie({ kind, disabled, orientation }: { kind: Roll; disabled: boolean; orientation: number }) {
  const table = useTable()
  const live = useRef(table)
  live.current = table
  const [listening, listen] = useState(enabled)
  const [denied, deny] = useState(false)
  const [hint, setHint] = useState('')
  const model = useRef<HTMLCanvasElement>(null)
  const hold = useRef<Hold | undefined>(undefined)
  const keyboard = useRef({ last: '', count: 0 })
  const fired = useRef(false)
  const ready = (h: Hold) => h.length >= 72 && (h.turns >= 1.9 || h.length >= 130)
  const draw = (h: Hold) => {
    const { x, z } = position(h)
    live.current.hold(kind, grip(sides(kind), h.aspect, x, z, h.q), h.aspect, ready(h))
  }
  function cancel() {
    hold.current = undefined
    keyboard.current = { last: '', count: 0 }
    live.current.cancel()
  }
  function launch(h: Hold, time: number) {
    if (disabled || fired.current || document.hidden || document.querySelector('dialog[open]')) return cancel()
    fired.current = true
    hold.current = undefined
    keyboard.current = { last: '', count: 0 }
    live.current.release(kind, release(h, time))
  }
  useLayoutEffect(() => {
    if (model.current) drawDie(model.current, kind, { p: [0,0,0], q: initialPose(sides(kind)), hit: 0 }, orientation)
  }, [kind, orientation])
  useEffect(() => {
    if (!disabled) fired.current = false
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') cancel() }
    window.addEventListener('keydown', escape)
    window.addEventListener('blur', cancel)
    window.addEventListener('resize', cancel)
    return () => {
      window.removeEventListener('keydown', escape)
      window.removeEventListener('blur', cancel)
      window.removeEventListener('resize', cancel)
      if (hold.current) cancel()
    }
  }, [disabled])
  async function allow() {
    if (listening) {
      enabled = false
      listen(false)
      return
    }
    try {
      if (sensor?.requestPermission && await sensor.requestPermission() !== 'granted') throw new Error()
      enabled = true
      listen(true)
    } catch {
      deny(true)
      setHint('Movimento bloqueado. Arraste o dado.')
    }
  }
  useEffect(() => {
    if (disabled || !listening) return
    let previous: Vec | undefined
    let start = 0, energy = 0, count = 0, timer = 0
    function shake(e: DeviceMotionEvent) {
      if (fired.current || document.hidden || (hold.current && hold.current.id !== -2)) return
      const a = e.acceleration?.x != null ? e.acceleration : e.accelerationIncludingGravity
      if (!a || a.x == null || a.y == null || a.z == null) return
      const point: Vec = [a.x, a.y, a.z]
      if (!point.every(Number.isFinite)) return
      const [dx, dy, dz] = point.map((v,i) => v - (previous?.[i] ?? v))
      const impulse = Math.hypot(dx, dy, dz)
      previous = point
      if (impulse < 5) return
      if (!hold.current || e.timeStamp-start > 1100) {
        start = e.timeStamp
        count = energy = 0
        hold.current = begin(-2, innerWidth/2, innerHeight/2, start, kind)
      }
      const h = hold.current
      energy += impulse
      record(h, innerWidth/2 + clamp(dx*3.6 + dz*1.4, 115), innerHeight/2 + clamp(-dy*4 + dz*2.7, 120),
        e.timeStamp, impulse, clamp((e.rotationRate?.alpha ?? 0)/350 + dz/48, 1))
      if (++count >= 2) draw(h)
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (hold.current !== h) return
        if (count >= 4 && energy >= 60 && h.length > 48) launch(h, h.time + 32)
        else cancel()
      }, 145)
    }
    window.addEventListener('devicemotion', shake)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('devicemotion', shake)
    }
  }, [disabled, listening, kind])

  function drag(e: PointerEvent<HTMLButtonElement>) {
    const h = hold.current
    if (!h || h.id !== e.pointerId) return
    const events = e.nativeEvent.getCoalescedEvents?.()
    for (const point of events?.length ? events : [e]) record(h, point.clientX, point.clientY, point.timeStamp, point.pressure)
    if (h.length >= 6) draw(h)
  }
  return <div className="shake-control" data-theme={dieTheme(kind)} data-symbol={kind === 'special' || undefined}>
    <button className="shake-die" aria-label={instructions[kind] + ' de ' + sides(kind) + ' faces'}
      aria-describedby="shake-hint" disabled={disabled} onPointerDown={e => {
        if (disabled || hold.current || e.button !== 0 || fired.current) return
        e.currentTarget.setPointerCapture(e.pointerId)
        hold.current = begin(e.pointerId, e.clientX, e.clientY, e.timeStamp, kind)
      }} onPointerMove={drag} onPointerUp={e => {
        const h = hold.current
        if (!h || h.id !== e.pointerId) return
        record(h, e.clientX, e.clientY, e.timeStamp, e.pressure)
        if (ready(h)) launch(h, e.timeStamp)
        else {
          cancel()
          setHint('Arraste de um lado para o outro e solte')
        }
      }} onPointerCancel={cancel} onLostPointerCapture={e => { if (hold.current?.id === e.pointerId) cancel() }}
      onContextMenu={e => e.preventDefault()} onKeyDown={e => {
        if (e.repeat) return
        if (['Enter', ' '].includes(e.key)) {
          e.preventDefault()
          setHint('Alterne ← e → quatro vezes')
        }
        if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
        e.preventDefault()
        const k = keyboard.current
        if (k.last === e.key || (hold.current && hold.current.id !== -1)) return
        k.last = e.key
        const h = hold.current ??= begin(-1, innerWidth/2, innerHeight/2, e.timeStamp, kind)
        record(h, innerWidth/2 + (e.key === 'ArrowLeft' ? -70 : 70), innerHeight/2 + (k.count%3)*14, e.timeStamp, .5)
        draw(h)
        if (++k.count === 4) launch(h, e.timeStamp)
      }}><canvas ref={model} width="200" height="200" aria-hidden="true" /></button>
    <div><strong>{instructions[kind]}</strong>
      <span id="shake-hint" aria-live="polite">{hint || (listening ? 'Chacoalhe o celular ou gire o dado' : 'Chacoalhe e solte')}</span>
    </div>
    {sensor && window.isSecureContext && !denied && 'ontouchstart' in window &&
      <button className="sensor" aria-label={listening ? 'Desativar movimento do celular' : 'Ativar movimento do celular'}
        aria-pressed={listening} disabled={disabled} onClick={allow}><Smartphone />{listening ? 'Ativo' : 'Chacoalhar'}</button>}
  </div>
}
