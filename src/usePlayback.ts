import { useEffect, useLayoutEffect, useState } from 'react'
import { isCity, type Room } from '../shared/game'
import { journeys } from '../shared/routes'
import { chime } from './audio'
import { Playback } from './playback'
import { voice, type Cue } from './story'

export function usePlayback(room: Room | null, id: string, paused: boolean) {
  const [reel] = useState(() => new Playback())
  const [motion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)'))
  const read = () => ({ showing: reel.room, cue: reel.cue })
  const [{ showing, cue }, sync] = useState(read)
  useLayoutEffect(() => {
    reel.receive(room, id, motion.matches)
    sync(read())
  }, [room, id, motion, reel])
  useLayoutEffect(() => {
    const change = () => {
      const current = reel.cue
      reel.setReduced(motion.matches)
      if (current !== reel.cue) sync(read())
    }
    motion.addEventListener('change', change)
    return () => motion.removeEventListener('change', change)
  }, [motion, reel])
  // Não usar Date.now() para reproduzir uma cena. Uma aba oculta não consome seu tempo.
  useEffect(() => {
    if (!cue || cue.ready || paused) return
    let previous = 0,
      frame = 0
    const reset = () => {
      previous = 0
    }
    const run = (now: number) => {
      if (!document.hidden && reel.cue === cue) {
        if (previous) reel.tick(Math.min(110, Math.max(0, now - previous)))
        previous = now
      }
      if (reel.cue !== cue) sync(read())
      else frame = requestAnimationFrame(run)
    }
    document.addEventListener('visibilitychange', reset)
    frame = requestAnimationFrame(run)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', reset)
    }
  }, [cue, paused])
  const shot = cue?.shot
  useEffect(() => {
    if (!shot || !showing) return
    switch (shot.kind) {
      case 'dice':
        return chime('roll')
      case 'travel':
        return chime(journeys[showing.last!.travel!].vehicle)
      case 'event':
        return chime(
          showing.last?.event?.disaster || (showing.last?.event?.amount ?? 0) < 0 ? 'loss' : 'bonus',
        )
      case 'deed':
        return chime(
          shot.special
            ? shot.special.level
              ? 'upgrade'
              : 'purchase'
            : shot.card?.title === 'Negócio fechado'
              ? 'deal'
              : shot.card?.title === 'Reparo concluído'
                ? 'repair'
                : 'keys',
        )
      case 'attraction':
        return chime(shot.tile === 2 ? 'concert' : shot.tile === 23 ? 'view' : 'bonus')
      case 'report':
        return chime(shot.fire || showing.report?.detail.includes('perdeu tempo') ? 'loss' : 'bonus')
      case 'settle':
        return chime(
          !isCity(showing) && shot.card?.title === 'Festival da ilha'
            ? 'bonus'
            : shot.card?.title === 'Aluguel pago'
              ? 'rent'
              : 'keys',
        )
    }
  }, [shot])
  function advance(expected: Cue) {
    reel.advance(expected)
    sync(read())
  }
  function greet(title: string, text: string) {
    if (!showing) return
    const actor = showing.players[showing.turn]
    reel.greet(
      {
        kind: 'talk',
        actor: actor.id,
        tile: actor.pos,
        duration: 940,
        card: { title, text, speaker: voice(actor.pos) },
      },
      motion.matches,
    )
    sync(read())
  }
  return { cue, showing, advance, greet }
}
