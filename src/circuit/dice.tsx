import { useEffect, useLayoutEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Dices, TrafficCone } from 'lucide-react'
import { circuitLaps, routeOf, lapBonus, type CircuitMove } from '../../shared/circuit'
import {
  paddleStop, paddleTargets, powers, previewTurn, statusOf, targets, type Power,
} from '../../shared/circuit-events'
import type { Action, Player, Room } from '../../shared/game'
import { chime } from '../audio'
import type { Destination } from './board'
import { condition, PowerBar } from './city'
import { faces, Reopen } from './compact'
import { cardEffect, cardUse, handChange, nextBalance, place, signed, stepsText, type Trip } from './explain'
import { SpaceCard, StopSummary } from './space-card'

type Selection = { power?: Power; target?: string; shift?: -2 | 2 }
type Picker = { kind: Power; player?: Player }

function PaddleChoices({ room, player, arm }: {
  room: Room; player: Player; arm: (choice: Selection) => void
}) {
  const { tiles } = routeOf(room)
  const self = player === room.players[room.turn]
  const face = room.circuit!.city!.die!
  return <>
    <p>{self ? 'O dado deu ' + face + '. Com o Remo, você troca de destino. Veja como seu saldo pode mudar.' :
      'Você anda ' + stepsText(face) + '. ' + player.name + ' muda de casa sem ativar o evento. Se completar a volta, ganha ' + lapBonus + ' moedas.'}</p>
    <div className="die-picks">
      {([-2, 2] as const).map(shift => {
        const stop = paddleStop(room, player, shift)
        const Icon = shift < 0 ? ArrowLeft : ArrowRight
        const trip = self && stop >= 0 ? previewTurn(room, face, 'paddle', player.id, shift) : undefined
        const values = trip?.tile.outcomes.map(o => signed(nextBalance(room, trip, o).cash - player.cash))
        const total = values ? [...new Set(values)].join(' ou ') +
          (new Set(values).size === 1 && ['+1', '−1'].includes(values[0]) ? ' moeda' : ' moedas') :
          stop >= tiles.length ? '+' + lapBonus + ' pela volta' : 'Sem prêmio nem custo'
        return <button key={shift} data-shift={shift} disabled={stop < 0}
          onClick={() => arm({ power: 'paddle', target: player.id, shift })}>
          <span><Icon />{shift < 0 ? 'Recuar 2' : 'Avançar 2'}</span>
          <span>{stop < 0 ? 'Não pode desfazer a volta' : tiles[stop % tiles.length].short}</span>
          {stop >= 0 && <span>{total}</span>}
        </button>
      })}
    </div>
  </>
}

function PickPlayer({ room, picker, free, open, arm }: {
  room: Room; picker: Picker; free: boolean; open: (picker?: Picker) => void; arm: (choice: Selection) => void
}) {
  const { kind, player } = picker
  const row = kind === 'paddle'
  const list = row ? paddleTargets(room) : targets(room)
  const current = room.players[room.turn]
  const face = room.circuit!.city!.die!
  const choosing = face > 0 && (kind === 'jam' || row)
  return <>
    <div className="picker-info">
      <small>{powers[kind].name}{free ? ' grátis · ação extra' : ' · ação extra · 0 moedas'}</small>
      <h2>{player ? player === current ? 'Seu peão' : player.name : !choosing ? 'Como usar' :
        row ? 'Mover quem?' : 'Trânsito para quem?'}</h2>
      {player ? <PaddleChoices {...{ room, player, arm }} /> : <>
        <p>{!face ? 'Você anda e pode gastar uma carta na mesma jogada. Só gasta se confirmar.' :
          row ? 'Gaste o Remo sem perder a jogada.' :
          'Você anda ' + stepsText(face) + (free ? ' e envia Trânsito.' : ' e gasta a carta ao confirmar.')}</p>
        <p>{cardEffect(kind)}</p>
        <p className="space-detail">{cardUse(kind, room, free)}</p>
        {choosing && !list.length && <p>Todos os outros peões já estão no trânsito ou têm Escudo.</p>}
      </>}
    </div>
    {!player && choosing && list.length > 0 && <div className="die-picks">
      {list.map(q => <button key={q.id} data-target={room.players.indexOf(q)} title={q.name}
        onClick={() => row ? open({ kind, player: q }) : arm({ power: kind, target: q.id })}>
        <b>{room.players.indexOf(q) + 1} · {q === current ? 'Você' : q.name}</b>
      </button>)}
      <button className="die-back" onClick={() => open(undefined)}>Voltar</button>
    </div>}
    {(player || !choosing || !list.length) &&
      <button className="die-back" onClick={() => open(player ? { kind } : undefined)}>Voltar</button>}
  </>
}

function decision(room: Room, trip: Trip, choice: Selection, who?: Player) {
  const { tiles } = routeOf(room)
  const { power, shift } = choice
  if (!power) return ''
  const use = handChange(trip, power)
  const face = room.circuit!.city!.die!
  if (power === 'jam') return who!.name + ' ganha até 2 moedas a menos na próxima jogada. ' + use
  if (power === 'paddle' && who && shift) {
    if (who === room.players[room.turn]) {
      const original = tiles[(who.pos + face) % tiles.length].short
      return 'Você troca ' + original + ' por ' + trip.tile.short + '. ' + use
    }
    const stop = paddleStop(room, who, shift)
    const end = (who.laps ?? 0) + 1 >= circuitLaps
    const reward = stop >= tiles.length ? ' Ganha ' + lapBonus + ' moedas pela volta.' + (end ? ' A partida termina.' : '') :
      ' A casa não paga nem cobra.'
    return who.name + (shift > 0 ? ' avança' : ' recua') + ' 2 casas e para ' + place(stop % tiles.length, routeOf(room)) +
      '.' + reward + ' ' + use
  }
  const effect = power === 'shield' ? 'Você evita perdas agora e bloqueia Trânsito e Remo até sua próxima vez.' :
    'Depois desta casa, avance mais 2 sem outro prêmio ou custo.'
  return effect + ' ' + (trip.grant === power ? use : 'Você gasta ' + (power === 'shield' ? 'o Escudo.' : 'a Lancha.'))
}

export function DiceTurn({ room, id, disabled, moving, confirm, focus, rolled, inspected, closeCard }: {
  room: Room; id: string; disabled: boolean; moving?: CircuitMove; rolled: boolean
  confirm: (action: Action) => void; focus: (dest?: Destination) => void
  inspected?: number; closeCard: () => void
}) {
  const [choice, setChoice] = useState<Selection>({})
  const [picker, open] = useState<Picker>()
  const [folded, fold] = useState(false)
  // Cada versão da sala monta um painel novo. Retomar um dado salvo não é outro lançamento.
  const [tumble] = useState(rolled)
  const current = room.players[room.turn]
  const mine = current.id === id
  const face = room.circuit!.city!.die!
  const Face = faces[face - 1]
  const { power, target, shift } = choice
  const trip = face ? previewTurn(room, face, power, target, shift) : undefined
  const who = room.players.find(q => q.id === target)
  const moved = shift && who && who !== current ? paddleStop(room, who, shift) : undefined
  const to = trip?.to
  const steps = trip?.steps
  useLayoutEffect(() => {
    focus(to === undefined || steps === undefined ? undefined :
      { to, steps, other: moved === undefined ? undefined : moved % routeOf(room).length })
    return () => focus(undefined)
  }, [to, steps, moved, focus])
  useEffect(() => { if (tumble) chime('roll') }, [tumble])
  const hand = statusOf(room, id).hand
  const note = mine && !trip && condition(room)
  function arm(next: Selection) {
    setChoice(next)
    open(undefined)
  }
  function select(key: Power) {
    if (key === power) arm({})
    else if (!face || key === 'jam' || key === 'paddle') open({ kind: key })
    else arm({ power: key })
  }
  const free = !!trip && (shift && who === current ? previewTurn(room, face).freeJam : trip.freeJam) && targets(room).length > 0
  const ready = mine && !face && !picker
  const action = trip && decision(room, trip, choice, who)
  return <>
    <section className="play-card die-panel" aria-live="polite" data-die={face} inert={inspected !== undefined}
      data-ready={ready || undefined} data-folded={folded || undefined}
      onKeyDown={(e) => { if (e.key === 'Escape') picker ? open(undefined) : arm({}) }}>
      {folded && <Reopen title={trip?.tile.short ?? 'Vez de ' + current.name} face={face || undefined} open={() => fold(false)} />}
      {picker ? <PickPlayer {...{ room, picker, open, arm }} free={picker.kind === 'jam' && free} /> : <>
        <div className="die-info" key={power ?? 'plain'}>
          <StopSummary {...{ room, trip, id, power }} fold={() => fold(true)} />
          {note && <small>{note}</small>}
          {mine && action && <small>{action}</small>}
          {mine && (power === 'shield' || power === 'boat') && trip?.grant !== power &&
            <p className="space-detail">{cardUse(power, room)}</p>}
        </div>
        {ready && note && <small className="ready-note">{note}</small>}
        {mine && <div className="turn-controls">
          {(hand.length > 0 || free) && <div className="die-actions">
            {hand.length > 0 && <PowerBar room={room} id={id} disabled={disabled} selected={power} use={select} free={free} />}
            {free && !hand.includes('jam') && <button className="city-target" disabled={disabled}
              aria-pressed={power === 'jam'} onClick={() => select('jam')}><TrafficCone />Trânsito grátis</button>}
          </div>}
          <button className="gold" data-confirm={face || undefined} disabled={disabled}
            onClick={() => confirm(face ? { type: 'advance', steps: face,
              ...(free && power === 'jam' ? { target } : choice) } : { type: 'rollDie' })}>
            {!!face && <span className="die-face" data-rolled={tumble} aria-label={'Dado ' + face} role="img"><Face /></span>}
            {moving ? 'A caminho…' : !face ? <><Dices />Jogar dado</> :
              shift && who === current ? 'Ir para ' + trip!.tile.short : 'Ir ' + stepsText(face)}
          </button>
        </div>}
      </>}
    </section>
    {inspected !== undefined && <SpaceCard key={inspected} at={inspected} {...{ room, id, trip, power }} close={closeCard} />}
  </>
}
