import { useEffect, useState } from 'react'
import { Flag, TrafficCone, Trophy } from 'lucide-react'
import {
  circuitSteps,
  circuitTiles, routeOf,
  circuitWinners,
  lapBonus,
  type CircuitMove,
  type CircuitTile,
} from '../../shared/circuit'
import type { Player, Room } from '../../shared/game'
import { training } from '../client'
import { previewTurn, type Advance, type Power } from '../../shared/circuit-events'
import { Aim, CityInfo, describe, detailOf, Mark, PowerBar, signed } from './city'
import { reasons } from './explain'

const distance = (steps: number) => steps + (steps === 1 ? ' casa' : ' casas')

function Amount({ value }: { value: number }) {
  return <strong className={value < 0 ? 'circuit-loss' : 'circuit-gain'}>{signed(value)}</strong>
}

function Chances({ tile, details = false }: { tile: CircuitTile; details?: boolean }) {
  if (tile.outcomes.some((o) => o.event)) {
    return <span className="circuit-chances">{[...new Set(tile.outcomes.map((o) => o.coins))].map((value, i) =>
      <span key={value}>{i > 0 && ' ou '}<Amount value={value} /></span>)}</span>
  }
  const [first, second] = tile.outcomes
  return (
    <span className="circuit-chances">
      {details && (first.label ?? tile.action) + ' '}<Amount value={first.coins} />
      {second && <> ou {details && second.label + ' '}<Amount value={second.coins} /></>}
    </span>
  )
}

export function Result({ room, last, me }: { room: Room; last: CircuitMove; me: string }) {
  const route = routeOf(room)
  const tile = route.tiles[last.to]
  return (
    <div className="circuit-result" data-result={last.n}>
      <div>
        <b>{last.id === me ? 'Você' : last.name} · {tile.short}</b>
        <div>{last.automatic ? 'Jogada automática · ' : ''}
          {detailOf(last) || (last.id === me ? last.result.text : last.result.label ?? reasons[route.ids[last.to]])}</div>
      </div>
      <div className="circuit-change">
        <Amount value={last.result.coins + last.bonus} />
        {!!last.bonus && <span>Casa {signed(last.result.coins)} · Volta +{last.bonus}</span>}
      </div>
    </div>
  )
}

type Props = {
  room: Room
  id: string
  current: Player
  selected?: number
  moving?: CircuitMove
  choose?: (n: number) => void
  confirm: (action: Advance) => void
  dismiss: () => void
}

export function Turn({ room, id, current, selected, moving, choose, confirm, dismiss }: Props) {
  const [armed, arm] = useState<{ power?: Power; target?: string; at?: number }>({})
  const [aim, setAim] = useState<'hand' | 'stop'>()
  useEffect(() => {
    if (armed.at && armed.at !== selected) arm({})
  }, [selected, armed.at])
  const { power, target: victim } = armed.at && armed.at !== selected ? {} : armed
  const mine = current.id === id
  const last = room.circuit?.last
  const city = !!room.circuit?.city
  const target = selected ? previewTurn(room, selected, power) : undefined
  function use(key: Power) {
    dismiss()
    if (power === key) arm({})
    else if (key === 'jam') setAim('hand')
    else arm({ power: key })
  }
  return <>
    {city && !moving && <CityInfo room={room} trip={target} power={power} victim={victim} />}
    {aim && choose && <Aim room={room} close={() => setAim(undefined)} pick={(id) => {
      arm(aim === 'hand' ? { power: 'jam', target: id } : { target: id, at: selected })
      setAim(undefined)
    }} />}
    <section className="circuit-dock" aria-label="Jogada">
      <div className="circuit-turn">
        <h2>{mine ? 'Sua vez' : 'Vez de ' + current.name}</h2>
        {city ? <PowerBar room={room} id={id} selected={power} disabled={!choose} use={use} />
          : <span>Uma volta vale <i className="circuit-coin" aria-hidden="true" /> +{lapBonus}</span>}
      </div>
      <div className="circuit-options" role="group" aria-label="Escolha de 1 a 5 casas">
        {circuitSteps.map((steps) => {
          const trip = previewTurn(room, steps, power)
          const { tile, bonus, finishes } = trip
          const special = !!(trip.title || trip.grant || trip.canJam)
          const byRide = !bonus && tile.outcomes.some((o) => trip.to + (o.extra ?? 0) >= circuitTiles.length)
          const final = finishes || (byRide && current.laps === 2)
          const uncertain = byRide && tile.outcomes.some((o) => trip.to + (o.extra ?? 0) < circuitTiles.length)
          return (
            <button
              key={steps}
              data-step={steps}
              aria-pressed={steps === selected}
              aria-label={distance(steps) + ', ' + tile.name + '. ' + describe(trip) +
                (bonus || byRide ? ', mais ' + lapBonus + ' pela volta' : '') + (final ? '. Fim da partida' : '')}
              disabled={!choose}
              onClick={() => choose?.(steps)}
            >
              <span className="circuit-number">{steps}</span>
              <span className="circuit-name">{tile.short}</span>
              {(!!bonus || byRide) && <span className="circuit-bonus"><Flag />+{lapBonus}{final && ' · Fim'}{uncertain && '?'}</span>}
              {special ? <Mark trip={trip} /> : <Chances tile={tile} />}
            </button>
          )
        })}
      </div>
      <div className="circuit-decision" aria-live="polite" aria-atomic="true">
        {moving ? (
          <b>{moving.name} · {distance(moving.steps)} até {circuitTiles[moving.to].short}</b>
        ) : target ? (
          <>
            <div className="circuit-preview">
              <h3><span>{target.tile.name}</span><span>{target.tile.short}</span></h3>
              <Chances tile={target.tile} details={!target.title && !target.canJam} />
              {power === 'boat' && <b> · +2 casas</b>}
              {!!target.bonus && <span className="circuit-extra"> · Volta +{target.bonus}{target.finishes && ' · Fim da partida'}</span>}
            </div>
            {target.canJam && <button className="city-target" aria-pressed={!!victim}
              aria-label={victim ? 'Cancelar trânsito' : 'Enviar trânsito'} disabled={!choose}
              onClick={() => victim ? arm({}) : setAim('stop')}><TrafficCone /><span>Trânsito</span></button>}
            <button className="gold" data-confirm disabled={!choose}
              onClick={() => confirm({ type: 'advance', steps: target.steps, ...(power && { power }), ...(victim && { target: victim }) })}>
              Ir {distance(target.steps)}
            </button>
          </>
        ) : last ? (
          <Result room={room} last={last} me={id} />
        ) : (
          <div className="circuit-intro">
            <b>{mine ? 'Toque em uma casa amarela.' : 'Aguarde a sua vez.'}</b>
            <span>Após 3 voltas, vence quem tiver mais moedas.</span>
          </div>
        )}
      </div>
    </section>
  </>
}

export function Finish({ room, id, rematch }: Pick<Props, 'room' | 'id'> & { rematch: () => void }) {
  const winners = circuitWinners(room)
  const draw = winners.length > 1
  const tiedCoins = room.players.filter((p) => p.cash === winners[0].cash).length > winners.length
  const format = new Intl.ListFormat('pt-BR')
  const names = format.format(winners.map((p) => p.name))
  const seats = format.format(winners.map((p) => String(room.players.indexOf(p) + 1)))
  const tied = names.length > 24 ? 'os peões ' + seats : names
  return (
    <section className="circuit-dock circuit-finish" aria-live="polite">
      <Trophy />
      <h2 title={names}>{draw ? 'Empate entre ' + tied : id === winners[0].id ? 'Você venceu!' : names + ' venceu!'}</h2>
      <b>{winners[0].cash} {Math.abs(winners[0].cash) === 1 ? 'moeda' : 'moedas'}{tiedCoins && ' · Desempate pela distância'}</b>
      {room.circuit?.last && !room.circuit.specials && <Result room={room} last={room.circuit.last} me={id} />}
      <button className="gold" onClick={rematch}>
        {room.code === training ? 'Jogar de novo' : 'Convidar para outra partida'}
      </button>
    </section>
  )
}
