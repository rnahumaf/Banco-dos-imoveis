import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft, BookOpen, Ellipsis, Flag, Maximize, Minus, Plus, RotateCcw, Volume2,
} from 'lucide-react'
import { circuitLaps, routeOf, circuitWinners } from '../../shared/circuit'
import { clockHour, statusOf } from '../../shared/circuit-events'
import type { Action, Room } from '../../shared/game'
import { chime, soundtrack } from '../audio'
import { CharacterPortrait } from '../characters'
import { training } from '../client'
import { Modal, type Show } from '../common'
import CircuitBoard, { type BoardCamera, type Destination } from './board'
import { Finish, Turn } from './turn'
import { Day, powerIcon } from './city'
import { Celebration } from './effects'
import { DiceTurn } from './dice'
import { VerticalBoard } from './compact'
import { SpaceCard } from './space-card'
import { Story, storyRound, useStory } from './story'
import './match.css'
import './city.css'
import './play.css'
import './vertical.css'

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
        const Badge = state.jam ? powerIcon.jam : state.shield ? powerIcon.shield : undefined
        const name = p.name + (p.id === id && id !== training ? ' (você)' : '')
        const info = (index + 1) + '. ' + name + ' · ' + place.name + ' · ' + p.cash +
          ' moedas · ' + laps + ' de ' + circuitLaps + ' voltas'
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
              {Badge && <Badge className="city-badge" aria-label={state.jam ? 'Trânsito' : 'Escudo'} />}
            </span>
            <span className="circuit-who">{p.name}</span>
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
        {demo && <button className="text" onClick={() => { close(); rematch() }}><RotateCcw />Reiniciar treino</button>}
      </div>
    </Modal>
  )
}

export default function CircuitMatch({ room, id, busy, act, exit, show, rematch, setReading }: Props) {
  const camera = useRef<BoardCamera>(null)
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
  const dice = visible.circuit?.city?.die !== undefined
  const vertical = visible.circuit?.size === 36
  const round = story ? storyRound(story) : visible.round
  const current = visible.status === 'playing' ? visible.players[visible.turn] : undefined
  const reading = !!story || inspected !== undefined
  const canMove = current?.id === id && !moving && !busy && !menu && !reading
  const selected = moving?.steps ?? (choice?.version === room.version ? choice.steps : undefined)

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
    if (moving && room.circuit?.city) setAnimated(moving.n)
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
      data-hour={visible.circuit?.city ? clockHour(round) : undefined}
      data-dice={dice || undefined}
      data-vertical={vertical || undefined}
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
        <button aria-label="Afastar" onClick={() => camera.current?.zoom(-1)}><Minus /></button>
        <button aria-label="Ver tudo" onClick={() => camera.current?.zoom(0)}><Maximize /></button>
        <button aria-label="Aproximar" onClick={() => camera.current?.zoom(1)}><Plus /></button>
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
        inspect={!moving && !busy && !menu ? inspect : undefined}
        inspected={inspected}
        focus={dice && !story && !moving ? focus : undefined}
        choose={canMove && !dice ? choose : undefined}
        {...{ camera, selected, moving, onArrive }}
      />
      {last && animated === last.n && !moving && <Celebration key={last.n} room={room} last={last} id={id} />}
      <VerticalBoard.Provider value={vertical}>
        {story ? <Story room={story} id={id} dismiss={dismiss} /> : current && dice ? (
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
        {inspected !== undefined && (story || !current || !dice) &&
          <SpaceCard key={inspected} at={inspected} room={visible} id={id} close={closeCard} reading={!!story} />}
      </VerticalBoard.Provider>
      {menu && <Options {...{ room, show, rematch }} close={() => setMenu(false)} />}
    </main>
  )
}
