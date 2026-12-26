import { useLayoutEffect, useRef, useState } from 'react'
import {
  Music2,
  MessageCircle,
  TicketCheck,
  Plane,
  Ship,
  CloudLightning,
  Dices,
  KeyRound,
  ChevronsRight,
  Footprints,
} from 'lucide-react'
import { board, type Room } from '../shared/game'
import { journeys } from '../shared/routes'
import type { Cue } from './story'
import { Rating } from './rating'
import './dialogue.css'

type Props = { cue: Cue; g: Room; advance: (cue: Cue) => void }
export function Dialogue({ cue, g, advance }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const text = useRef<HTMLDivElement>(null)
  const down = useRef<{ cue: Cue; x: number; y: number } | null>(null)
  const [armed, arm] = useState<Cue | null>(null)
  const { shot, ready, pages, page } = cue
  const { tile, card, kind } = shot
  const actor = g.players.find((p) => p.id === shot.actor)
  const route = g.last?.travel !== undefined ? journeys[g.last.travel] : null
  const Icon =
    kind === 'dice'
      ? Dices
      : kind === 'travel' || kind === 'departure'
        ? route?.vehicle === 'boat'
          ? Ship
          : Plane
        : kind === 'event' && g.last?.event?.disaster
          ? CloudLightning
          : kind === 'report'
            ? TicketCheck
            : tile === 2
              ? Music2
              : kind === 'deed' || kind === 'attraction'
                ? KeyRound
                : MessageCircle
  const deed = (kind === 'attraction' || kind === 'deed') && g.lots[tile]
  const place = kind === 'walk' ? actor?.name : board[tile].name
  const skip = !ready
  const next = () => {
    // Um toque que começou na cena anterior não pode dispensar a fala nova.
    if (armed !== cue || document.hidden) return
    advance(cue)
  }
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  useLayoutEffect(() => {
    if (text.current) text.current.scrollTop = 0
    const delay = window.setTimeout(() => arm(cue), 240)
    return () => clearTimeout(delay)
  }, [cue])
  useLayoutEffect(() => {
    if (armed === cue) button.current?.focus({ preventScroll: true })
  }, [armed, cue])
  return (
    <dialog
      ref={dialog}
      className="cinema"
      aria-label={ready ? card?.title : 'Cena em andamento'}
      onCancel={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        down.current = e.isPrimary ? { cue, x: e.clientX, y: e.clientY } : null
      }}
      onPointerCancel={() => {
        down.current = null
      }}
      onClick={(e) => {
        const start = down.current
        down.current = null
        if (
          e.detail > 0 &&
          (!start || start.cue !== cue || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 9)
        )
          return
        if (!ready && !(e.target as Element).closest('button')) return
        next()
      }}
      onKeyDown={(e) => {
        if (!['Enter', ' '].includes(e.key)) return
        e.preventDefault()
        if (!e.repeat) next()
      }}
    >
      <header>
        <span>{place}</span>
        {pages > 1 && page > 0 && (
          <span>
            {page} / {pages}
          </span>
        )}
      </header>
      {ready && card ? (
        <section className={'speech-card' + (deed ? ' deed-reveal' : '')} aria-live="polite">
          <div className="scene-speaker">
            <Icon />
            {card.speaker}
          </div>
          <div className="scene-text" ref={text}>
            <h2>{card.title}</h2>
            <p>{card.text}</p>
            {shot.subtitle && (
              <strong>
                {deed && <Rating lot={deed} />} {shot.subtitle}
              </strong>
            )}
          </div>
          <footer>
            <span>Toque para continuar</span>
            <button ref={button} disabled={armed !== cue} className="green">
              OK
            </button>
          </footer>
        </section>
      ) : (
        skip && (
          <div className="scene-skip">
            {kind === 'walk' && (
              <span>
                <Footprints />A caminho…
              </span>
            )}
            <button ref={button} disabled={armed !== cue} aria-label="Pular animação">
              <ChevronsRight />
              Pular animação
            </button>
          </div>
        )
      )}
    </dialog>
  )
}
