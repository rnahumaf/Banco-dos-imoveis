import { useLayoutEffect, useRef } from 'react'
import { circuitTiles, lapBonus, type CircuitTile, type Outcome } from '../../shared/circuit'
import { inspectSpace, powers, previewTurn, statusOf, type Power } from '../../shared/circuit-events'
import type { Room } from '../../shared/game'
import {
  coins, eventName, eventRule, modifiers, nextBalance, pickup, place, reasons, signed, stepsText, trafficRule, type Trip,
} from './explain'

const chances: Partial<Record<number, [string, string]>> = {
  3: ['O rio enche e chegam turistas', 'O rio baixa e é preciso pagar um guia'],
  7: ['O voo chega na hora', 'O voo atrasa e o estacionamento fica mais caro'],
  10: ['Seu time faz um gol', 'A bola fura e é preciso pagar o conserto'],
  15: ['O boto aparece na foto', 'Você aluga a câmera, mas o boto não aparece'],
  18: ['O barco fica cheio', 'Só um turista embarca'],
  19: ['Você vence a corrida', 'O remo quebra e é preciso alugar outro'],
  22: ['A dança anima a festa', 'É preciso consertar a fantasia'],
}

function reason(source: number, result: Outcome, trip?: Trip, power?: Power) {
  const { event } = result
  if (event) {
    const rule = eventRule(event, source, result, trip, power === 'boat')
    return event === 'echo' || event === 'swap' ? rule : eventName(event) + ' · ' + rule
  }
  const base = circuitTiles[source]
  const which = base.outcomes.findIndex(o => o.label === result.label)
  return chances[source]?.[which] ?? reasons[source]
}

function Amount({ value }: { value: number }) {
  return <strong className={value < 0 ? 'circuit-loss' : 'circuit-gain'}>
    {signed(value)} {Math.abs(value) === 1 ? 'moeda' : 'moedas'}
  </strong>
}

export function Odds({ room, trip, id, power }: { room: Room; trip: Trip; id: string; power?: Power }) {
  const actor = room.players[room.turn]
  const own = actor.id === id
  const { tile, source } = trip
  const note = own && modifiers(room, trip, power)
  const one = tile.outcomes.length === 1
  const gift = own && pickup(room, source, trip)
  const echo = tile.outcomes[0].event === 'echo'
  return <div className="die-odds">
    {tile.outcomes.map((o, i) => {
      const { cash, stop, lap, end } = nextBalance(room, trip, o)
      return <p key={i}>{i > 0 && 'ou '}<Amount value={o.coins} />
        {!!lap && ' + ' + lap + ' pela volta'}
        {one && ' · ' + (own ? 'Saldo' : 'Saldo de ' + actor.name) +
          (cash === actor.cash ? ' continua em ' + cash : (own ? ' de ' : ' vai de ') + actor.cash + ' para ' + cash) + '.'}
        {!one && ' · Saldo ' + cash}
        {end && ' · Fim da partida'}
        {(!echo || !!o.extra) && <span className="die-reason">{!echo && reason(source, o, trip, power)}
          {!!o.extra && ' → ' + circuitTiles[stop].short}
        </span>}
      </p>
    })}
    {echo && trip.title !== 'Previsão' && <p>{eventRule('echo', source)}</p>}
    {note && <small>{note}</small>}
    {gift && <small>{gift}</small>}
  </div>
}

function Possibilities({ tile, source }: { tile: CircuitTile; source: number }) {
  const copy = tile.outcomes[0].event
  if (copy === 'echo' || copy === 'swap') return <p>{eventRule(copy, source)}</p>
  return <div className="die-odds">
    {tile.outcomes.map((o, i) => <p key={i}>{i > 0 && 'ou '}<Amount value={o.coins} /> · {reason(source, o)}</p>)}
  </div>
}

type CardProps = {
  room: Room; at: number; id: string; close: () => void; trip?: Trip; power?: Power; reading?: boolean
}

// O peão continua no lugar. Só a casa de chegada inclui a ação preparada e o saldo projetado.
export function SpaceCard({ room, at, id, close, trip, power, reading }: CardProps) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => { ref.current?.focus({ preventScroll: true }) }, [])
  const { tile, freeJam, grant } = inspectSpace(room, at)
  const me = room.players.find(p => p.id === id)
  const distance = me && (at - me.pos + circuitTiles.length) % circuitTiles.length
  const mine = me === room.players[room.turn] && room.status === 'playing' && !reading
  const face = room.circuit?.city?.die
  const destination = mine && trip?.to === at
  let current = destination && trip ? trip : undefined
  let using = power
  const header = destination ? 'Seu destino · Dado ' + face :
    distance === undefined ? 'Consultar casa' : distance === 0 ? 'Você está aqui' : 'A ' + stepsText(distance) + ' de você'
  let route = ''
  if (mine && trip && !current && face && me) {
    const delta = (at - me.pos - face + circuitTiles.length) % circuitTiles.length
    const shift = delta === 2 ? 2 : delta === circuitTiles.length - 2 ? -2 : undefined
    if (shift && me.pos + face + shift >= 0 && statusOf(room, id).hand.includes('paddle')) {
      using = 'paddle'
      current = previewTurn(room, face, using, id, shift)
      route = 'Com o Remo, ' + (shift === 2 ? 'avance' : 'recue') + ' 2 casas a partir do destino do dado para parar aqui.'
    } else if (delta === 0) {
      using = undefined
      current = previewTurn(room, face)
      route = 'Sem o Remo, você para aqui. Toque de novo no Remo para guardá-lo.'
    } else if (distance && distance < trip.steps) {
      route = 'Nesta jogada você só passa por aqui. Não ganha nem paga nada.'
    } else route = 'Nesta jogada você para ' + place(trip.to) + '. Consultar esta casa não muda seu destino.'
  }
  const present = room.players.filter(q => q.pos === at && q !== me).map(q => q.name)
  return <section className="play-card space-card" role="dialog" tabIndex={-1} ref={ref}
    aria-labelledby="space-name" data-inspection={at}>
    <div className="space-info">
      <small>{header}</small>
      <h2 id="space-name">{tile.name}</h2>
      {route && <p className="space-route">{route}</p>}
      {current ? <Odds room={room} trip={current} id={id} power={using} /> : <Possibilities tile={tile} source={at} />}
      {!current && grant && <p className="space-detail">{mine ? pickup(room, at) :
        'Quem parar aqui pode guardar ' + powers[grant].name + ' se tiver espaço e ainda não tiver essa carta.'}</p>}
      {(current?.freeJam ?? freeJam) && <p className="space-detail">{current && using && using !== 'jam' ?
        'O Trânsito é grátis aqui, mas você já escolheu outra ação. Só vale uma por turno.' : trafficRule(room)}</p>}
      {at === 0 && !current && <p className="space-detail">Completar a volta dá {coins(lapBonus)}, mesmo se passar direto.</p>}
      {present.length > 0 && <p className="space-detail">Peões nesta casa · {present.join(', ')}</p>}
    </div>
    <button className="mint" onClick={close}>{reading ? 'Voltar à história' :
      room.status === 'finished' ? 'Voltar ao resultado' : 'Voltar à jogada'}</button>
  </section>
}
