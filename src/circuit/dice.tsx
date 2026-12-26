import { useEffect, useLayoutEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Dice1, Dice2, Dice3, Dice4, Dice5, Dice6, Dices, TrafficCone } from 'lucide-react'
import { circuitLaps, circuitTiles, lapBonus, type CircuitMove } from '../../shared/circuit'
import {
  paddleStop, paddleTargets, powers, previewTurn, statusOf, targets, type Power,
} from '../../shared/circuit-events'
import type { Action, Player, Room } from '../../shared/game'
import { chime } from '../audio'
import type { Destination } from './board'
import { condition, hint, PowerBar, signed, type Trip } from './city'
import { Result } from './turn'

const faces = [Dice1, Dice2, Dice3, Dice4, Dice5, Dice6]
type Selection = { power?: Power; target?: string; shift?: -2 | 2 }
type Picker = { kind: 'jam' | 'paddle'; player?: Player }

function PickPlayer({ room, picker, open, arm }: {
  room: Room; picker: Picker; open: (picker?: Picker) => void; arm: (choice: Selection) => void
}) {
  const { kind, player } = picker
  const row = kind === 'paddle'
  const list = row ? paddleTargets(room) : targets(room)
  const current = room.players[room.turn]
  return <>
    <small>{row ? 'Remo' : 'Trânsito'} · Dado {room.circuit!.city!.die}</small>
    <h2>{player ? player === current ? 'Seu peão' : player.name : row ? 'Mover quem?' : 'Trânsito para quem?'}</h2>
    {!player && <p>{row ? 'Escolha um peão para mover 2 casas. Quem tem Escudo está protegido.' : powers.jam.help}</p>}
    <div className="die-picks">
      {player ? ([-2, 2] as const).map((shift) => {
        const stop = paddleStop(room, player, shift)
        const Icon = shift < 0 ? ArrowLeft : ArrowRight
        return <button key={shift} data-shift={shift} disabled={stop < 0}
          onClick={() => arm({ power: kind, target: player.id, shift })}>
          <span><Icon />{shift < 0 ? 'Recuar 2' : 'Avançar 2'}</span>
          <span>{stop < 0 ? 'Antes da saída' : circuitTiles[stop % circuitTiles.length].short}</span>
        </button>
      }) : list.map((q) => <button key={q.id} data-target={room.players.indexOf(q)} title={q.name}
        onClick={() => row ? open({ kind, player: q }) : arm({ power: kind, target: q.id })}>
        <b>{room.players.indexOf(q) + 1} · {q === current ? 'Você' : q.name}</b>
      </button>)}
    </div>
    <button className="die-back" onClick={() => open(player ? { kind } : undefined)}>Voltar</button>
  </>
}

function Odds({ trip, room }: { trip: Trip; room: Room }) {
  const { tile, grant, bonus, to } = trip
  return <div className="die-odds">
    {tile.outcomes.map((o, i) => {
      const lap = !!bonus || (o.extra ?? 0) + to >= circuitTiles.length
      const end = lap && (room.players[room.turn].laps ?? 0) + 1 >= circuitLaps
      return <p key={i}>{i > 0 && 'ou '}
        <strong className={o.coins < 0 ? 'circuit-loss' : 'circuit-gain'}>{signed(o.coins)}</strong>
        {' · '}{o.event ? hint[o.event] : o.label ?? tile.action}
        {!!o.extra && ' → ' + circuitTiles[(to + o.extra) % circuitTiles.length].short}
        {lap && ' · Volta +' + lapBonus + (end ? ' · Fim' : '')}
      </p>
    })}
    {grant && <small>Guarde {powers[grant].name}</small>}
  </div>
}

export function DiceTurn({ room, id, disabled, moving, confirm, focus, rolled }: {
  room: Room; id: string; disabled: boolean; moving?: CircuitMove; rolled: boolean
  confirm: (action: Action) => void; focus: (dest?: Destination) => void
}) {
  const [choice, setChoice] = useState<Selection>({})
  const [picker, open] = useState<Picker>()
  // Cada versão da sala monta um painel novo. Retomar um dado salvo não é outro lançamento.
  const [tumble] = useState(rolled)
  const current = room.players[room.turn]
  const mine = current.id === id
  const face = room.circuit!.city!.die!
  const Face = faces[face - 1]
  const { power, target, shift } = choice
  const trip = face ? previewTurn(room, face, power, target, shift) : undefined
  const last = room.circuit?.last
  const who = room.players.find((q) => q.id === target)
  const moved = shift && who && who !== current ? paddleStop(room, who, shift) : undefined
  const to = trip?.to
  const steps = trip?.steps
  useLayoutEffect(() => {
    focus(to === undefined || steps === undefined ? undefined :
      { to, steps, other: moved === undefined ? undefined : moved % circuitTiles.length })
    return () => focus(undefined)
  }, [to, steps, moved, focus])
  useEffect(() => { if (tumble) chime('roll') }, [tumble])
  const hand = statusOf(room, id).hand
  const note = condition(room)
  function arm(next: Selection) {
    setChoice(next)
    open(undefined)
  }
  function select(key: Power) {
    if (key === power) arm({})
    else if (key === 'jam' || key === 'paddle') open({ kind: key })
    else arm({ power: key })
  }
  const free = trip?.freeJam && !(shift && who === current) && targets(room).length > 0
  const movement = moved !== undefined ? who!.name + ' → ' + circuitTiles[moved % circuitTiles.length].short +
    (moved >= circuitTiles.length ? ' · Volta +' + lapBonus + ((who!.laps ?? 0) + 1 >= circuitLaps ? ' · Fim' : '') : '') : ''
  const action = shift ? (movement || 'Seu peão') + ' · Remo ' + signed(shift) :
    who ? 'Trânsito para ' + who.name + (free ? ' · Grátis' : '') :
      power === 'shield' ? 'Sem perdas. Bloqueia ataques.' : power === 'boat' ? 'Após a parada, avance mais 2.' : ''
  return <section className="play-card die-panel" aria-live="polite" data-die={face}
    onKeyDown={(e) => { if (e.key === 'Escape') picker ? open(undefined) : arm({}) }}>
    {picker ? <PickPlayer {...{ room, picker, open, arm }} /> : <>
      <div className="die-info">
        <div className="die-title">
          {face > 0 && <span className="die-face" data-rolled={tumble} aria-label={'Dado ' + face} role="img"><Face /></span>}
          <div>
            {face > 0 && <small>{mine ? 'Você tirou ' : current.name + ' tirou '}{face}</small>}
            <h2>{trip ? <><span>{trip.tile.name}</span><span>{trip.tile.short}</span></> :
              mine ? 'Sua vez' : 'Vez de ' + current.name}</h2>
          </div>
        </div>
        {!trip && last && <Result last={last} me={id} />}
        {!trip && !last && <p>Jogue de 1 a 6. Depois, escolha se quer usar uma ação.</p>}
        {note && <small>{note}</small>}
        {trip && <Odds trip={trip} room={room} />}
        {mine && action && <small>{action}</small>}
      </div>
      {mine && <>
        {(hand.length > 0 || free) && <div className="die-actions">
          {hand.length > 0 && <PowerBar room={room} id={id} disabled={disabled || !face} selected={power} use={select} free={free} />}
          {free && !hand.includes('jam') && <button className="city-target" disabled={disabled}
            aria-pressed={power === 'jam'} onClick={() => select('jam')}><TrafficCone />Trânsito grátis</button>}
        </div>}
        <button className="gold" data-confirm={face || undefined} disabled={disabled}
          onClick={() => confirm(face ? { type: 'advance', steps: face,
            ...(free && power === 'jam' ? { target } : choice) } : { type: 'rollDie' })}>
          {moving ? 'A caminho…' : !face ? <><Dices />Jogar dado</> :
            shift && who === current ? 'Ir para ' + trip!.tile.short : 'Ir ' + face + (face === 1 ? ' casa' : ' casas')}
        </button>
      </>}
    </>}
  </section>
}
