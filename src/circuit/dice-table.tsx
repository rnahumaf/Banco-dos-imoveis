import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { freeFlight, hz, simulate, type Frame, type Gesture } from '../../shared/die'
import { instructions, sides, symbols, type Roll } from '../../shared/specials'
import type { Action, Room } from '../../shared/game'
import { dieImpact } from '../audio'
import { dieTheme, drawDie } from './die-model'
import './dice-table.css'

type Table = {
  hold: (kind: Roll, frame: Frame, aspect: number, ready: boolean) => void
  release: (kind: Roll, motion: Gesture) => void
  cancel: () => void
}
const TableContext = createContext<Table | null>(null)
export const useTable = () => useContext(TableContext)!

type Props = {
  room: Room
  act: (action: Action) => Promise<boolean>
  children: (state: Room, rolling: boolean) => ReactNode
}

// A trajetória é calculada em tempo de simulação. Uma tela lenta pode pular quadros,
// mas nunca muda o ponto de contato, o giro, o resultado ou a ordem das jogadas.
export function DiceTable({ room, act, children }: Props) {
  const [shown, show] = useState(room)
  const [launching, setLaunching] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  const status = useRef<HTMLOutputElement>(null)
  const raf = useRef(0)
  const started = useRef(0)
  const result = room.circuit?.specials?.roll
  const incoming = result?.launch && room.version === shown.version + 1 &&
    shown.circuit?.specials?.sequence !== result.sequence ? result : undefined
  const current = incoming ? shown : room
  const waiting = current.circuit?.specials?.pending
  const orientation = waiting?.orientation ?? 0

  function caption(text: string) {
    if (status.current && status.current.textContent !== text) status.current.textContent = text
  }
  function open(aspect: number, kind: Roll) {
    if (!canvas.current || !surface.current) return
    const c = canvas.current
    surface.current.dataset.theme = dieTheme(kind)
    surface.current.hidden = false
    const ratio = aspect / 1000
    const width = Math.min(innerWidth - 30, (innerHeight - 42) * ratio, 920)
    const height = width / ratio
    const pixelRatio = Math.min(2, devicePixelRatio, 1400 / Math.max(width, height))
    const w = Math.round(width * pixelRatio), h = Math.round(height * pixelRatio)
    if (c.width !== w || c.height !== h) {
      c.width = w
      c.height = h
      c.style.width = width + 'px'
      c.style.height = height + 'px'
    }
  }
  function close() {
    cancelAnimationFrame(raf.current)
    if (surface.current) surface.current.hidden = true
    started.current = 0
    setLaunching(false)
  }
  const table: Table = {
    hold(kind, frame, aspect, ready) {
      if (started.current || !canvas.current) return
      open(aspect, kind)
      caption(ready ? 'Solte para lançar' : 'Chacoalhe o dado')
      drawDie(canvas.current, kind, frame, orientation, aspect)
    },
    cancel() {
      if (!started.current) close()
    },
    release(kind, motion) {
      if (started.current) return
      setLaunching(true)
      open(motion.aspect, kind)
      caption(instructions[kind])
      started.current = performance.now()
      // O voo antes do primeiro choque independe do atrito e da elasticidade.
      // Começa no instante da soltura mesmo em uma conexão lenta.
      const air = freeFlight(sides(kind), motion)
      function airborne(now: number) {
        if (!canvas.current || !started.current) return
        const i = Math.max(0, Math.floor((now - started.current) * hz / 1000))
        drawDie(canvas.current, kind, air[Math.min(i, air.length-1)], orientation, motion.aspect)
        if (i < air.length-1) raf.current = requestAnimationFrame(airborne)
      }
      raf.current = requestAnimationFrame(airborne)
      void act({ type: 'throw', motion }).then(ok => { if (!ok) close() })
    },
  }

  useLayoutEffect(() => {
    if (!incoming) {
      if (shown !== room) {
        close()
        show(room)
      }
      return
    }
    cancelAnimationFrame(raf.current)
    const { kind, launch, face } = incoming
    const frames: Frame[] = []
    const landed = simulate(sides(kind), launch, frames)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const delay = reduced ? 280 : 820
    const { aspect } = launch.motion
    open(aspect, kind)
    caption(instructions[kind])
    const contact = frames.findIndex(frame => frame.hit > 0)
    const now = performance.now()
    const start = started.current ? Math.max(started.current, now - Math.max(0, contact-1)*1000/hz) : now
    started.current = start
    const stop = frames.length - 1
    let previous = -1, lastSound = -1000, until = 0
    function play(now: number) {
      if (!canvas.current) return
      const i = reduced ? stop : Math.max(0, Math.min(stop, Math.floor((now - start) * hz / 1000)))
      if (i !== previous) {
        drawDie(canvas.current, kind, frames[i], launch.orientation, aspect)
        let hit = 0
        for (let j = previous+1; j <= i; j++) hit = Math.max(hit, frames[j].hit)
        if (hit > 2.5 && now - lastSound > 62 && !reduced) {
          dieImpact(hit)
          lastSound = now
        }
        previous = i
      }
      if (i === stop && !until) {
        until = now + delay
        const value = kind === 'special' ? instructions[symbols[face - 1]] : String(face)
        surface.current!.dataset.low = String(frames[i].p[2] < 0)
        caption(landed === face ? value : 'Resultado da sala · ' + value)
        surface.current!.dataset.landed = String(face)
      }
      if (until && now >= until) {
        close()
        show(room)
      } else raf.current = requestAnimationFrame(play)
    }
    const resize = () => { open(aspect, kind); previous = -1 }
    window.addEventListener('resize', resize)
    raf.current = requestAnimationFrame(play)
    return () => {
      window.removeEventListener('resize', resize)
      cancelAnimationFrame(raf.current)
      if (surface.current) {
        delete surface.current.dataset.landed
        delete surface.current.dataset.low
      }
    }
  }, [room, shown, incoming])
  useLayoutEffect(() => () => cancelAnimationFrame(raf.current), [])

  return <TableContext.Provider value={table}>
    {children(current, launching || !!incoming)}
    <div className="dice-curtain" ref={surface} hidden>
      <div className="dice-felt">
        <output ref={status} aria-live="polite" />
        <canvas ref={canvas} aria-label="Mesa de dados" />
      </div>
    </div>
  </TableContext.Provider>
}
