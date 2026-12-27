import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowDown, ArrowUp, CircleOff, Coins, Copy, MinusCircle, Smartphone } from 'lucide-react'
import { instructions, sides, symbols, type Roll } from '../../shared/specials'

const marks = [Copy, ArrowDown, ArrowUp, Coins, MinusCircle, CircleOff]
const pips = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]]

export function Die({ kind, face }: { kind: Roll; face?: number }) {
  const four = sides(kind) === 4
  const special = kind === 'special'
  const n = face ?? (special ? 1 : four ? 4 : 5)
  const Mark = marks[n - 1]
  const label = special ? instructions[symbols[n - 1]] : n
  return <svg className="motion-cube" data-special={special || undefined} viewBox="0 0 88 88"
    role="img" aria-label={face ? instructions[kind] + ' · ' + label : instructions[kind]}>
    <ellipse cx="44" cy="78" rx="34" ry="6" fill="#342349" opacity=".18" />
    {four ? <>
      <path d="M41 5Q44 1 47 5L84 64Q87 70 80 72L33 82Q28 83 23 80L6 69Q3 67 6 62Z" fill="#662ba1"/>
      <path d="M41 6L26 77L7 65Z" fill="#a779f4" />
      <path d="M44 6L81 67L29 78Z" fill="#eddcff" />
      <path d="M44 7L31 74L79 66" fill="none" stroke="#fff" strokeWidth="3" />
      <text x="50" y="64" fontSize="34" textAnchor="middle" fontFamily="var(--display)" fill="#592383">{n}</text>
    </> : <>
      <path d="M6 22Q6 13 14 11L47 4Q54 3 60 7L77 17Q82 20 82 28V61Q82 67 76 70L61 79Q57 82 48 81L15 76Q6 75 6 65Z"
        fill={special ? '#622da6' : '#af4d08'} />
      <path d="M59 27L79 22V60Q79 65 74 68L58 77Z" fill={special ? '#8d5be2' : '#ec8710'}/>
      <path d="M11 16L48 7Q54 6 59 10L76 19L53 26Z" fill={special ? '#bf9aff' : '#ffcd42'}/>
      <path d="M9 23Q9 15 17 17L49 23Q57 24 57 31V71Q57 80 48 78L16 73Q9 72 9 64Z"
        fill={special ? '#eadbff' : '#fff3ae'} stroke="#fffdf4" strokeWidth="2.5"/>
      <g fill={special ? '#4e218b' : '#733407'}>
        <circle cx="69" cy="47" r="4"/>
        <ellipse cx="44" cy="15" rx="5" ry="2.6" />
        {special ? <Mark x="16" y="29" size={34} stroke="#582492" strokeWidth={2.6} /> :
          pips[n - 1].map(pos => <circle key={pos} cx={19 + 14 * (pos % 3)} cy={30 + 15 * Math.floor(pos / 3) + 2 * (pos % 3)} r="4.7" />)}
      </g>
    </>}
  </svg>
}

type MotionApi = typeof DeviceMotionEvent & { requestPermission?: () => Promise<string> }
const sensor = window.DeviceMotionEvent as MotionApi | undefined
let enabled = false
function sample(value: number, ...data: number[]) {
  for (const n of data) value = Math.imul(value ^ Math.round(n * 100), 16777619)
  return (value >>> 0) || 1
}

// Um giro tem 12 setores, divisíveis tanto por 4 quanto por 6. A fase
// depende do percurso, da intensidade e de uma pequena variação das amostras.
function signal(seed: number, turns: number) {
  const sector = Math.floor(turns * 12 + seed / 4294967296) % 12
  return (1 + (seed % 357913939)) * 12 + sector
}

export function MotionDie({ kind, disabled, roll }: {
  kind: Roll; disabled: boolean; roll: (motion: number) => void
}) {
  const [listening, listen] = useState(enabled)
  const [denied, deny] = useState(false)
  const [hint, setHint] = useState('')
  const fired = useRef(false)
  const keyboard = useRef({ last: '', moves: 0, seed: 1, start: 0 })
  const hold = useRef<{ id: number; x: number; y: number; seed: number; length: number; turns: number; angle?: number }>(undefined)

  function send(seed: number) {
    if (disabled || fired.current || document.hidden || document.querySelector('dialog[open]')) return
    fired.current = true
    roll(seed)
  }
  async function allow() {
    try {
      if (sensor?.requestPermission && await sensor.requestPermission() !== 'granted') throw new Error()
      enabled = true
      listen(true)
    } catch { deny(true) }
  }
  useEffect(() => {
    if (!disabled) fired.current = false
    if (disabled || !listening) return
    let previous: number[] | undefined
    let start = 0, energy = 0, seed = 1, count = 0
    function shake(e: DeviceMotionEvent) {
      if (hold.current || document.hidden) return
      const a = e.acceleration?.x != null ? e.acceleration : e.accelerationIncludingGravity
      if (!a || a.x == null || a.y == null || a.z == null) return
      const point = [a.x, a.y, a.z]
      const impulse = previous ? Math.hypot(...point.map((v, i) => v - previous![i])) : 0
      previous = point
      if (impulse < 6) return
      if (!start || e.timeStamp - start > 800) {
        start = e.timeStamp
        count = energy = 0
      }
      seed = sample(seed, ...point, e.rotationRate?.alpha ?? 0, impulse, e.timeStamp)
      energy += impulse
      if (++count >= 4 && energy > 60) send(signal(seed, energy / 90 + (e.timeStamp - start) / 700))
    }
    window.addEventListener('devicemotion', shake)
    return () => window.removeEventListener('devicemotion', shake)
  }, [disabled, listening, roll])

  function drag(e: PointerEvent<HTMLButtonElement>) {
    const h = hold.current
    if (!h || h.id !== e.pointerId) return
    const dx = e.clientX - h.x, dy = e.clientY - h.y
    const distance = Math.hypot(dx, dy)
    if (distance < 2) return
    const angle = Math.atan2(dy, dx)
    if (h.angle !== undefined) h.turns += Math.acos(Math.cos(angle - h.angle))
    h.angle = angle
    h.length += distance
    h.seed = sample(h.seed, dx, dy, e.pressure, e.timeStamp, angle, h.length)
    h.x = e.clientX
    h.y = e.clientY
    const die = e.currentTarget.firstElementChild as SVGElement
    die.style.transform = 'translate(' + Math.cos(angle) * 9 + 'px,' + Math.sin(angle) * 9 + 'px) rotate(' + h.length * 1.75 + 'deg)'
    if (h.length >= 76 && h.turns >= 2) setHint('Solte para jogar')
  }
  function release(e: PointerEvent<HTMLButtonElement>) {
    const h = hold.current
    if (!h || e.pointerId !== h.id) return
    hold.current = undefined
    const die = e.currentTarget.firstElementChild as SVGElement
    die.style.transform = ''
    if (e.type !== 'pointerup') return setHint('')
    if (h.length >= 76 && h.turns >= 2) {
      send(signal(sample(h.seed, e.timeStamp, h.turns), h.length / 206 + h.turns / (2 * Math.PI)))
    }
    else setHint('Gire ou arraste de um lado para o outro')
  }
  return <div className="shake-control">
    <button className="shake-die" aria-label={instructions[kind] + ' de ' + sides(kind) + ' faces'}
      aria-describedby="shake-hint" disabled={disabled} onPointerDown={e => {
        if (hold.current || e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        hold.current = { id: e.pointerId, x: e.clientX, y: e.clientY, seed: sample(1, e.timeStamp), length: 0, turns: 0 }
        setHint('Gire e solte')
      }} onPointerMove={drag} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
      onContextMenu={e => e.preventDefault()} onKeyDown={e => {
        if (e.repeat) return
        const k = keyboard.current
        if (['Enter', ' '].includes(e.key)) {
          e.preventDefault()
          setHint('Alterne ← e → quatro vezes')
        }
        if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
        e.preventDefault()
        if (k.last === e.key) return
        if (!k.moves) k.start = e.timeStamp
        k.last = e.key
        k.seed = sample(k.seed, e.timeStamp, e.key === 'ArrowLeft' ? -1 : 1)
        setHint('Alterne ← e → · ' + ++k.moves + '/4')
        if (k.moves >= 4) send(signal(k.seed, (e.timeStamp - k.start) / 1000))
      }}><Die kind={kind} /></button>
    <div><strong>{instructions[kind]}</strong>
      <span id="shake-hint" aria-live="polite">{hint || (listening ? 'Chacoalhe o celular ou gire o dado' : 'Gire o dado e solte')}</span>
    </div>
    {sensor && window.isSecureContext && !listening && !denied && 'ontouchstart' in window &&
      <button className="sensor" aria-label="Ativar movimento do celular" disabled={disabled} onClick={allow}><Smartphone />Chacoalhar</button>}
  </div>
}
