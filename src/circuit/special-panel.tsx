import { useState } from 'react'
import { ArrowLeft, ArrowLeftFromLine, ArrowRight, Dices, Hand, Ship, TrafficCone, Trash2, X } from 'lucide-react'
import { circuitTiles } from '../../shared/circuit'
import { events } from '../../shared/circuit-events'
import { signed, stops, tales } from '../../shared/special-journey'
import { canRoll, cards, instructions, opponents, symbols, targeted, type Card } from '../../shared/specials'
import type { Action, Room } from '../../shared/game'
import { CharacterPortrait } from '../characters'
import { useCompact } from './compact'
import { Die, MotionDie } from './motion-die'
import { Scene } from './scene'
import { landscape } from './story'

const icons = { paddle: ArrowLeftFromLine, boat: Ship, extra4: Dices, extra6: Dices, jam: TrafficCone, steal: Hand, discard: Trash2 }

export function CardCount({ count }: { count: number }) {
  if (!count) return null
  return <span className="hand-count" aria-hidden="true">
    {Array.from({ length: Math.min(count, 3) }, (_, i) => <i key={i} />)}
    {count > 3 && <em>3+</em>}
  </span>
}

export function SpecialSpace({ room, at, close }: { room: Room; at: number; close: () => void }) {
  const options = stops(room, at)
  return <section className="play-card special-panel" aria-label="Consultar casa">
    <div className="special-heading"><h2>{circuitTiles[at].name}</h2>
      <button className="mint" aria-label="Fechar casa" onClick={close}><X /></button></div>
    {options.length ? options.map((o, i) =>
      <div className="stop-value" key={i}>
        {o.event && <span><b>{events[o.event]}</b> · {tales[o.event]}</span>}
        <strong><i className="circuit-coin" />{signed(o.coins)}</strong>
      </div>) : room.circuit!.specials!.blackout ? <p>Sem energia</p> : <>
      <h3>Dado especial</h3>
      <div className="symbol-list">{symbols.map((key, i) => <span key={key}>
        <Die kind="special" face={i + 1} />{instructions[key]}</span>)}</div>
    </>}
  </section>
}

export function SpecialStory({ room, dismiss }: { room: Room; dismiss: () => void }) {
  const s = room.circuit!.specials!
  const event = s.event!
  const title = events[event]
  return <>
    <Scene scene={landscape(event)} event={event} />
    <section className="play-card story-card special-panel">
      <h2>{title}</h2>
      <div id="story-body">
        {s.notes.map((note, i) => <p key={i}>{note.replace(title + ' · ', '')}</p>)}
      </div>
      <button className="gold" onClick={dismiss}>Continuar <ArrowRight /></button>
    </section>
  </>
}

type Props = {
  room: Room
  id: string
  disabled: boolean
  moving: boolean
  confirm: (action: Action) => void
}

function Choices({ hand, choose, disabled }: { hand: Card[]; choose: (card: Card) => void; disabled: boolean }) {
  const keys = [...new Set(hand)]
  const paged = useCompact() && keys.length > 2
  const [page, change] = useState(0)
  const pages = Math.ceil(keys.length / 2)
  return <div className="special-hand" data-paged={paged || undefined} aria-label="Cartas especiais">
    {keys.map((key, i) => {
      const Icon = icons[key]
      const count = hand.filter(k => k === key).length
      return <button key={key} type="button" hidden={paged && Math.floor(i / 2) !== page} disabled={disabled} data-card={key} onClick={() => choose(key)}>
        {!key.startsWith('extra') && <Icon />}<span>{cards[key].name}</span>{count > 1 && <b>×{count}</b>}
      </button>
    })}
    {paged && <button className="next-cards" aria-label="Ver mais cartas"
      onClick={() => change((page + 1) % pages)}><ArrowRight />{page + 1}/{pages}</button>}
  </div>
}

export function SpecialPanel({ room, id, disabled, moving, confirm }: Props) {
  const [choice, choose] = useState<Card>()
  const s = room.circuit!.specials!
  const actor = room.players[room.turn]
  const me = actor.id === id
  const pending = s.pending
  const target = room.players.find(p => p.id === pending?.id)
  const stealing = pending?.kind === 'steal'
  const kind = pending?.kind === 'steal' ? undefined : pending?.kind ?? (canRoll(room) ? 'move' : undefined)
  const hand = s.hands[id] ?? []
  const actions = Number(canRoll(room)) + Number(!!hand.length)
  const die = s.roll
  const notes = s.event ? s.notes.filter(n => !Object.values(events).some(label => n.startsWith(label + ' · '))) : s.notes
  if (choice) {
    const card = cards[choice]
    return <section className="play-card special-panel">
      <div className="special-heading">
        <button className="mint" aria-label="Voltar" onClick={() => choose(undefined)}><ArrowLeft /></button>
        <h2>{card.name}</h2>
      </div>
      <p>{card.text}</p>
      {targeted(choice) ? <div className="special-targets">
        {opponents(room, choice).map(player => <button className="mint" disabled={disabled}
          onClick={() => confirm({ type: 'playCard', card: choice, target: player.id })} key={player.id}>
          <CharacterPortrait player={player} />{player.name}
        </button>)}
      </div> : <button className="gold" disabled={disabled} onClick={() => confirm({ type: 'playCard', card: choice })}>Usar carta</button>}
    </section>
  }
  return <section className="play-card special-panel" aria-label="Turno">
    {(die || notes.length > 0) && <div className="special-result" role="status">
      {die && <Die kind={die.kind} face={die.face} />}
      <div>{notes.map((note, i) => <p key={i}>{note}</p>)}</div>
    </div>}
    {moving ? null : !me ? <strong className="turn-label">Vez de {actor.name}</strong>
      : stealing && target ? <>
        <h2>Mão de {target.name}</h2>
        <p>Escolha uma carta para você.</p>
        <Choices hand={s.hands[target.id]} choose={card => confirm({ type: 'takeCard', card })} disabled={disabled} />
      </> : <>
        <div className="special-heading">
          <strong className="turn-label">{pending
            ? (target?.id === id ? 'Sua vez' : 'Para ' + target?.name)
            : (actions === 2 ? '2 ações disponíveis' : '1 ação disponível')}</strong>
          {!kind && <button className="mint" disabled={disabled} onClick={() => confirm({ type: 'endTurn' })}>Encerrar turno</button>}
        </div>
        {s.jammed.includes(id) && !pending && <p>Trânsito · Sem jogada comum</p>}
        {kind && <MotionDie kind={kind} disabled={disabled} roll={motion => confirm({ type: 'throw', motion })} />}
        {hand.length > 0 && <Choices hand={hand} choose={choose} disabled={disabled} />}
      </>}
  </section>
}
