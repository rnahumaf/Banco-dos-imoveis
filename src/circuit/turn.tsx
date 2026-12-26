import { Flag, Trophy } from 'lucide-react'
import {
  circuitSteps,
  circuitTiles,
  circuitWinners,
  lapBonus,
  previewCircuit,
  type CircuitMove,
  type CircuitTile,
} from '../../shared/circuit'
import type { Player, Room } from '../../shared/game'
import { training } from '../client'

const distance = (steps: number) => steps + (steps === 1 ? ' casa' : ' casas')
const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n)

function Amount({ value }: { value: number }) {
  return <strong className={value < 0 ? 'circuit-loss' : 'circuit-gain'}>{signed(value)}</strong>
}

function Chances({ tile, details = false }: { tile: CircuitTile; details?: boolean }) {
  const [first, second] = tile.outcomes
  return (
    <span className="circuit-chances">
      {details && (first.label ?? tile.action) + ' '}<Amount value={first.coins} />
      {second && <> ou {details && second.label + ' '}<Amount value={second.coins} /></>}
    </span>
  )
}

function Result({ last, me }: { last: CircuitMove; me: string }) {
  const tile = circuitTiles[last.to]
  return (
    <div className="circuit-result" data-result={last.n}>
      <div>
        <b>{last.id === me ? 'Você' : last.name} · {tile.short}</b>
        <div>{last.automatic ? 'Jogada automática' : last.id === me ? last.result.text : last.result.label}</div>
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
  confirm: (steps: number) => void
}

export function Turn({ room, id, current, selected, moving, choose, confirm }: Props) {
  const mine = current.id === id
  const last = room.circuit?.last
  const target = selected && previewCircuit(current, selected)
  return (
    <section className="circuit-dock" aria-label="Jogada">
      <div className="circuit-turn">
        <h2>{mine ? 'Sua vez' : 'Vez de ' + current.name}</h2>
        <span>Uma volta vale <i className="circuit-coin" aria-hidden="true" /> +{lapBonus}</span>
      </div>
      <div className="circuit-options" role="group" aria-label="Escolha de 1 a 5 casas">
        {circuitSteps.map((steps) => {
          const { tile, bonus, finishes } = previewCircuit(current, steps)
          return (
            <button
              key={steps}
              data-step={steps}
              aria-pressed={steps === selected}
              aria-label={distance(steps) + ', ' + tile.name + '. ' + tile.action + '. ' +
                tile.outcomes.map((o) => signed(o.coins)).join(' ou ') + ' moedas' +
                (bonus ? ', mais ' + bonus + ' pela volta' : '') + (finishes ? '. Fim da partida' : '')}
              disabled={!choose}
              onClick={() => choose?.(steps)}
            >
              <span className="circuit-number">{steps}</span>
              <span className="circuit-name">{tile.short}</span>
              {!!bonus && <span className="circuit-bonus"><Flag />+{bonus}{finishes && ' · Fim'}</span>}
              <Chances tile={tile} />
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
              <Chances tile={target.tile} details />
              {!!target.bonus && <span className="circuit-extra"> · Volta +{target.bonus}{target.finishes && ' · Fim da partida'}</span>}
            </div>
            <button className="gold" data-confirm disabled={!choose} onClick={() => confirm(target.steps)}>
              Ir {distance(target.steps)}
            </button>
          </>
        ) : last ? (
          <Result last={last} me={id} />
        ) : (
          <div className="circuit-intro">
            <b>{mine ? 'Toque em uma casa amarela.' : 'Aguarde a sua vez.'}</b>
            <span>Após 3 voltas, vence quem tiver mais moedas.</span>
          </div>
        )}
      </div>
    </section>
  )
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
      {room.circuit?.last && <Result last={room.circuit.last} me={id} />}
      <button className="gold" onClick={rematch}>
        {room.code === training ? 'Jogar de novo' : 'Convidar para outra partida'}
      </button>
    </section>
  )
}
