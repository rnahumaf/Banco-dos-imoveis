import { useLayoutEffect, useState } from 'react'
import { ArrowLeft, ArrowLeftFromLine, ArrowRight, Dices, Hand, Ship, TrafficCone, Trash2, X } from 'lucide-react'
import { circuitTiles, lapBonus } from '../../shared/circuit'
import { events } from '../../shared/circuit-events'
import { destinations, signed, stops, tales } from '../../shared/special-journey'
import { canRoll, cards, instructions, opponents, optionalDie, symbols, targeted, type Card } from '../../shared/specials'
import type { Action, Room } from '../../shared/game'
import type { Destination } from './board'
import { CharacterPortrait } from '../characters'
import { useSmallHand } from './compact'
import { Die, MotionDie } from './motion-die'
import { StoryPicture } from './story-picture'
import { icons as places } from './place-art'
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
  const s = room.circuit!.specials!
  const arriving = s.deciding && destinations(room).find(d => d.at === at)
  const options = stops(room, at, room.turn, arriving ? arriving.steps : undefined, !!arriving || canRoll(room))
  return <section className="play-card special-panel" aria-label="Consultar casa">
    <div className="special-heading"><h2>{circuitTiles[at].name}</h2>
      <button className="mint" aria-label="Fechar casa" onClick={close}><X /></button></div>
    {arriving && arriving.finish ? <p>Fim de jogo · +{lapBonus} moedas e 1 carta</p> : arriving && arriving.fee
      ? <p>Desvio · −1 moeda. A casa não será ativada.</p> : options.length ? options.map((o, i) =>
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
  const last = room.circuit!.last!
  const city = room.circuit!.city!
  const cafe = city.players[last.id]?.coffee
  const perch = city.active?.at
  const from = event === 'flock' ? perch : last.to
  const to = event === 'flock' ? 12 : event === 'matinta' ? cafe :
    event === 'cuts' ? 12 : event === 'research' ? 11 :
    last.result.extra ? room.players.find(p => p.id === last.id)?.pos : undefined
  const source = from ?? last.to
  const Source = places[source]
  const Target = to === undefined ? null : places[to]
  const description = event === 'snake' ? 'A ponte fica fechada até amanhecer.' :
    event === 'matinta' && cafe !== undefined ? 'Pare para o café na próxima jogada e avance 3 casas.' : tales[event]
  return <section className="play-card story-card special-panel tale-card">
    <StoryPicture scene={landscape(event)} event={event} />
    <div className="tale-title">
      <h2>{events[event]}</h2>
      <span>{last.name} {last.result.coins !== 0 && <><i className="circuit-coin" />{signed(last.result.coins)}</>}</span>
    </div>
    <div id="story-body">
      <p>{description}</p>
      {Target && to !== undefined && to !== source && <div className="tale-route">
        <Source />{circuitTiles[source].short}<ArrowRight /><Target />{circuitTiles[to].short}
      </div>}
    </div>
    <button className="gold" onClick={dismiss}>Continuar <ArrowRight /></button>
  </section>
}

type Props = {
  room: Room
  id: string
  disabled: boolean
  moving: boolean
  confirm: (action: Action) => void
  focus: (place?: Destination) => void
}

function Destinations({ room, confirm, disabled, focus }: Pick<Props, 'room' | 'confirm' | 'disabled' | 'focus'>) {
  useLayoutEffect(() => () => focus(), [focus])
  const [choosing, setChoosing] = useState(false)
  const [discard, setDiscard] = useState<Card>()
  const s = room.circuit!.specials!
  const hand = s.hands[room.players[room.turn].id] ?? []
  if (choosing) return <>
    <div className="special-heading">
      <button className="mint" aria-label="Voltar aos destinos" onClick={() => { setChoosing(false); setDiscard(undefined) }}><ArrowLeft /></button>
      <h2>Qual carta descartar?</h2>
    </div>
    <Choices hand={hand} choose={setDiscard} disabled={disabled} selected={discard} />
    {discard && <button className="gold" disabled={disabled} data-discard={discard}
      onClick={() => confirm({ type: 'destination', delta: 0, discard })}>Descartar {cards[discard].name}</button>}
  </>
  return <>
    <div className="special-heading">
      <strong className="turn-label">Onde parar?</strong>
      <Die kind="move" face={room.circuit!.specials!.roll!.face} />
    </div>
    <div className="destination-row" onMouseLeave={() => focus()} onBlur={() => focus()}>
      {destinations(room).map(({ at, tile, delta, steps, fee, finish }) => {
        const highlight = () => focus({ to: at, steps })
        const rewards = finish || fee ? [] : stops(room, at, room.turn, steps).map(o => o.coins)
        const amounts = [...new Set(rewards)].map(signed).join(' ou ')
        const effect = room.circuit!.specials!.blackout ? 'Sem energia' : 'Dado especial'
        return <button key={delta} data-delta={delta} disabled={disabled}
          onMouseEnter={highlight} onFocus={highlight}
          onClick={() => { focus(); confirm({ type: 'destination', delta }) }}>
          <b>{steps} {steps === 1 ? 'casa' : 'casas'}</b>
          {finish ? 'Chegada' : tile.short}
          <span className="arrival">{finish ? 'Fim de jogo' : fee ? 'Sem efeito' : amounts ? <><i className="circuit-coin" />{amounts}</> : effect}</span>
          <span className="detour">{fee ? <>Desvio <i className="circuit-coin" />−{fee}</> : 'Sem desvio'}</span>
          {at < room.players[room.turn].pos && <span className="lap-award">+{lapBonus}<i className="circuit-coin" /> e 1 carta</span>}
        </button>
      })}
    </div>
    {s.mayDiscard && hand.length > 0 && <button className="mint avoid-stop" disabled={disabled}
      onClick={() => { focus(); setChoosing(true) }}><Trash2 />Descartar carta e ignorar a casa</button>}
  </>
}

function Choices({ hand, choose, disabled, selected }: { hand: Card[]; choose: (card: Card) => void; disabled: boolean; selected?: Card }) {
  const keys = [...new Set(hand)]
  const paged = useSmallHand() && keys.length > 2
  const [page, change] = useState(0)
  const pages = Math.ceil(keys.length / 2)
  return <div className="special-hand" data-paged={paged || undefined} aria-label="Cartas especiais">
    {keys.map((key, i) => {
      const Icon = icons[key]
      const count = hand.filter(k => k === key).length
      return <button key={key} type="button" hidden={paged && Math.floor(i / 2) !== page} disabled={disabled} data-card={key} aria-pressed={selected ? selected === key : undefined} onClick={() => choose(key)}>
        {!key.startsWith('extra') && <Icon />}<span>{cards[key].name}</span>{count > 1 && <b>×{count}</b>}
      </button>
    })}
    {paged && <button className="next-cards" aria-label="Ver mais cartas"
      onClick={() => change((page + 1) % pages)}><ArrowRight />{page + 1}/{pages}</button>}
  </div>
}

export function SpecialPanel({ room, id, disabled, moving, confirm, focus }: Props) {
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
  const planned = optionalDie(pending?.kind)
  const playedMove = !canRoll(room)
  function keep() {
    choose(undefined)
    if (playedMove) confirm({ type: 'endTurn' })
    else if (planned) confirm({ type: 'keepCard' })
  }
  const save = <button className="mint keep-card" disabled={disabled} onClick={keep}>
    {playedMove ? 'Guardar e encerrar' : 'Guardar'}
  </button>
  if (me && s.deciding) return <section className="play-card special-panel" aria-label="Escolher destino">
    <Destinations {...{ room, disabled, confirm, focus }} />
  </section>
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
      </div> : <div className="card-options">{save}
        <button className="gold" disabled={disabled} onClick={() => confirm({ type: 'playCard', card: choice })}>
          {optionalDie(choice) ? 'Preparar dado' : 'Usar carta'}
        </button>
      </div>}
      {targeted(choice) && <div className="card-options">{save}</div>}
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
          {planned && playedMove && <button className="mint" aria-label="Voltar às cartas" disabled={disabled}
            onClick={() => confirm({ type: 'keepCard' })}><ArrowLeft /></button>}
          <strong className="turn-label">{pending
            ? (target?.id !== id ? 'Para ' + target?.name : planned ? 'Sua carta' : 'Efeito da casa')
            : (actions === 2 ? '2 ações disponíveis' : '1 ação disponível')}</strong>
          {(planned || !kind) && save}
        </div>
        {s.jammed.includes(id) && !pending && <p>Trânsito · Sem jogada comum</p>}
        {kind && <MotionDie kind={kind} disabled={disabled} orientation={pending?.orientation ?? 0} />}
        {hand.length > 0 && <Choices hand={hand} choose={choose} disabled={disabled} />}
      </>}
  </section>
}
