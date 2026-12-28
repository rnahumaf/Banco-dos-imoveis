import { useEffect, useLayoutEffect, useState } from 'react'
import {
  ArrowLeft, BookOpen, Ellipsis, Flag, RotateCcw, Volume2,
} from 'lucide-react'
import { circuitLaps, routeOf, circuitWinners } from '../../shared/circuit'
import { clockHour, statusOf } from '../../shared/circuit-events'
import { destinations } from '../../shared/special-journey'
import type { Action, Room } from '../../shared/game'
import { chime, soundtrack } from '../audio'
import { CharacterPortrait } from '../characters'
import { training } from '../client'
import { Modal, type Show } from '../common'
import CircuitBoard, { type Destination } from './board'
import { Finish, Turn } from './turn'
import { Day, powerIcon } from './city'
import { Celebration, Payments } from './effects'
import { CardCount, SpecialPanel, SpecialSpace, SpecialStory } from './special-panel'
import { DiceTable } from './dice-table'
import { DiceTurn } from './dice'
import { VerticalBoard } from './compact'
import { SpaceCard } from './space-card'
import { Story, storyRound, useStory } from './story'
import './match.css'
import './city.css'
import './play.css'
import './vertical.css'
import './special.css'

type Props = {
  room: Room
  id: string
  busy: boolean
  act: (action: Action) => Promise<boolean>
  exit: () => void
  show: Show
  rematch: () => void
  setReading: (reading: boolean) => void
}

function Scores({ room, id }: Pick<Props, 'room' | 'id'>) {
  const winners = room.status === 'finished' ? circuitWinners(room) : []
  return (
    <ol className="circuit-scores" aria-label="Ordem dos jogadores" data-count={room.players.length}>
      {room.players.map((p, index) => {
        const laps = p.laps ?? 0
        const active = room.status === 'playing' && room.turn === index
        const place = routeOf(room).tiles[p.pos]
        const state = statusOf(room, p.id)
        const count = room.circuit?.specials?.counts?.[p.id] ?? 0
        const jam = state.jam || room.circuit?.specials?.jammed.includes(p.id)
        const Badge = jam ? powerIcon.jam : state.shield ? powerIcon.shield : undefined
        const name = p.name + (p.id === id && id !== training ? ' (você)' : '')
        const info = (index + 1) + '. ' + name + ' · ' + place.name + ' · ' + p.cash +
          ' moedas · ' + laps + ' de ' + circuitLaps + ' voltas' +
          (count ? ' · ' + (count > 3 ? '3+' : count) + (count === 1 ? ' carta' : ' cartas') : '') + (jam ? ' · Trânsito' : '')
        return (
          <li
            key={p.id}
            data-seat={index}
            data-coins={p.cash}
            data-laps={laps}
            data-winner={winners.includes(p) || undefined}
            aria-current={active ? 'step' : undefined}
            aria-label={info}
            title={info}
          >
            <span className="circuit-portrait">
              <CharacterPortrait player={p} />
              <b>{index + 1}</b>
              {Badge && <Badge className="city-badge" aria-label={jam ? 'Trânsito' : 'Escudo'} />}
            </span>
            <span className="circuit-who"><CardCount count={count} />{p.name}</span>
            <span className="circuit-balance">
              <i className="circuit-coin" aria-hidden="true" />{p.cash}
              <Flag /><span>{laps}/{circuitLaps}</span>
            </span>
            <span className="circuit-where">{place.short}</span>
          </li>
        )
      })}
    </ol>
  )
}

function Options({ room, show, rematch, close }: Pick<Props, 'room' | 'show' | 'rematch'> & {
  close: () => void
}) {
  const demo = room.code === training
  return (
    <Modal title={room.name} close={close}>
      <div className="stack">
        {!demo && room.deadline && (
          <p>Prazo da vez de {room.players[room.turn].name} até{' '}
            {new Date(room.deadline).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}.
          </p>
        )}
        <button className="mint" onClick={() => { close(); show('help') }}><BookOpen />Como jogar</button>
        <button className="mint" onClick={() => { close(); show('audio') }}><Volume2 />Som e música</button>
        {room.circuit?.specials && <details className="special-history">
          <summary>Últimas jogadas</summary>
          {room.log.map((line, i) => <p key={i}>{line}</p>)}
        </details>}
        {demo && <button className="text" onClick={() => { close(); rematch() }}><RotateCcw />Reiniciar treino</button>}
      </div>
    </Modal>
  )
}

export default function CircuitMatch(props: Props) {
  if (!props.room.circuit?.specials) return <Match {...props} />
  return <DiceTable room={props.room} act={props.act}>
    {(room, rolling) => <Match {...props} room={room} rolling={rolling} busy={props.busy || rolling} />}
  </DiceTable>
}

function Match({ room, id, busy, act, exit, show, rematch, setReading, rolling }: Props & { rolling?: boolean }) {
  const [menu, setMenu] = useState(false)
  const [choice, setChoice] = useState<{ steps: number; version: number }>()
  // Só animamos uma jogada nova. Ao voltar depois de vários turnos, a sala já abre na posição atual.
  const [arrived, setArrived] = useState(room)
  const [animated, setAnimated] = useState<number>()
  const [focus, setFocus] = useState<Destination>()
  const [inspected, setInspected] = useState<number>()
  const last = room.circuit?.last
  const incoming = last && last.n === (arrived.circuit?.last?.n ?? 0) + 1 &&
    room.players.some((p) => p.id === last.id) ? last : undefined
  // A sala continua recebendo jogadas enquanto a pessoa lê uma casa.
  const { story, dismiss } = useStory(room, id, !!incoming || inspected !== undefined)
  const moving = story ? undefined : incoming
  const visible = story ?? (moving ? arrived : room)
  const specials = visible.circuit?.specials
  const dice = !!specials || visible.circuit?.city?.die !== undefined
  const round = story ? storyRound(story) : visible.round
  const current = visible.status === 'playing' ? visible.players[visible.turn] : undefined
  const reading = !!story || inspected !== undefined || !!rolling
  const canMove = current?.id === id && !moving && !busy && !menu && !reading
  const options = specials?.deciding && !story && !moving && current?.id === id
    ? destinations(visible).map(({ at, steps }) => ({ to: at, steps })) : undefined
  const selected = options ? focus?.steps ?? specials?.roll?.face :
    moving?.steps ?? (choice?.version === room.version ? choice.steps : undefined)

  useLayoutEffect(() => {
    if (!moving && !story && arrived !== room) setArrived(room)
  }, [room, moving, arrived, story])
  useLayoutEffect(() => {
    if (!reading) return
    setReading(true)
    return () => setReading(false)
  }, [reading, setReading])
  useEffect(() => {
    soundtrack(true)
    return () => soundtrack(false)
  }, [])

  function onArrive() {
    setArrived(room)
    if (moving && room.circuit?.city && !specials) setAnimated(moving.n)
    if (room.status === 'finished') chime('win')
    else if (moving) chime(moving.result.coins + moving.bonus < 0 ? 'loss' : 'bonus')
  }
  function choose(steps: number) {
    setAnimated(undefined)
    setChoice(steps === selected ? undefined : { steps, version: room.version })
  }
  function closeCard() {
    setInspected(undefined)
    document.querySelector<SVGGElement>('[data-inspected]')?.focus({ preventScroll: true })
  }
  function inspect(at: number) {
    if (at === inspected) closeCard()
    else setInspected(at)
  }
  return (
    <main
      className="circuit-game"
      inert={rolling}
      data-rolling={rolling || undefined}
      data-hour={visible.circuit?.city ? clockHour(round) : undefined}
      data-dice={dice || undefined}
      data-specials={!!specials || undefined}
      data-vertical={dice || undefined}
      data-square={dice && visible.circuit?.size !== 36 || undefined}
      data-reading={!!story || undefined}
      data-inspecting={inspected !== undefined || undefined}
      data-moving={!!moving}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || menu || (e.target as Element).closest('dialog')) return
        if (inspected !== undefined) closeCard()
        else setChoice(undefined)
      }}
    >
      <header className="circuit-header">
        <button aria-label={room.code === training ? 'Início' : 'Minhas salas'} onClick={exit}><ArrowLeft /></button>
        <h1>{visible.circuit?.city ? <><em>Manaus</em><Day round={round} /></> : 'Manaus'}</h1>
        <button aria-label="Opções da partida" onClick={() => setMenu(true)}><Ellipsis /></button>
      </header>
      <Scores room={visible} id={id} />
      {dice && <div className="play-window" />}
      <CircuitBoard
        route={routeOf(visible)}
        players={(story ?? room).players}
        previous={visible.players}
        city={visible.circuit?.city}
        current={moving || story ? undefined : current}
        full={dice}
        specials={!!specials}
        links={specials && (current || story || moving) ? (moving ? room : visible) : undefined}
        journey={specials ? moving ?? story?.circuit?.last : undefined}
        blackout={!!specials?.blackout}
        inspect={!moving && !busy && !menu ? inspect : undefined}
        inspected={inspected}
        options={options}
        focus={dice && !story && !moving ? focus : undefined}
        choose={canMove && !dice ? choose : undefined}
        {...{ selected, moving, onArrive }}
      />
      {specials && <Payments room={visible} id={id} />}
      {last && animated === last.n && !moving && <Celebration key={last.n} room={room} last={last} id={id} />}
      <VerticalBoard.Provider value={dice}>
        {specials && inspected !== undefined ? (
          <SpecialSpace room={visible} at={inspected} close={closeCard} />
        ) : specials && story ? <SpecialStory room={story} dismiss={dismiss} />
          : specials && current ? (
          <SpecialPanel key={room.version} room={room} id={id} moving={!!moving} disabled={!canMove} focus={setFocus}
            confirm={(action) => { if (canMove) void act(action) }} />
        ) : story ? <Story room={story} id={id} dismiss={dismiss} /> : current && dice ? (
          <DiceTurn key={visible.version} room={visible} disabled={!canMove} {...{ id, moving }}
            inspected={inspected} closeCard={closeCard}
            rolled={arrived.circuit?.city?.die === 0 && !!visible.circuit?.city?.die}
            confirm={(action) => { if (canMove) void act(action) }} focus={setFocus} />
        ) : current ? (
          <Turn
            key={visible.version}
            dismiss={() => setAnimated(undefined)}
            room={visible}
            {...{ id, current, selected, moving }}
            choose={canMove ? choose : undefined}
            confirm={(action) => { if (canMove) void act(action) }}
          />
        ) : <Finish {...{ room, id, rematch }} />}
        {!specials && inspected !== undefined && (story || !current || !dice) &&
          <SpaceCard key={inspected} at={inspected} room={visible} id={id} close={closeCard} reading={!!story} />}
      </VerticalBoard.Provider>
      {menu && <Options {...{ room, show, rematch }} close={() => setMenu(false)} />}
    </main>
  )
}
