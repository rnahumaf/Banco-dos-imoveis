import { useLayoutEffect, useRef, useState } from 'react'
import { routeOf, lapBonus, type CircuitRoute, type CircuitTile, type Outcome } from '../../shared/circuit'
import { inspectSpace, powers, previewTurn, statusOf, type Power } from '../../shared/circuit-events'
import type { Room } from '../../shared/game'
import { eventIcon, powerIcon } from './city'
import { PlaceArt } from './place-art'
import { Fold, Reopen } from './compact'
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
  26: ['Faz sol e você aluga todos os guarda-sóis', 'Chove e você paga o transporte dos guarda-sóis'],
  32: ['Você encontra ninhos de tartaruga', 'Você paga o conserto da cerca'],
  35: ['A lancha lota', 'O motor para e você paga o reparo'],
}

function reason(map: CircuitRoute, source: number, result: Outcome, trip?: Trip, power?: Power) {
  const { event } = result
  if (event) {
    const rule = eventRule(event, source, result, trip, power === 'boat', map)
    return event === 'echo' || event === 'swap' ? rule : eventName(event) + ' · ' + rule
  }
  const base = map.tiles[source]
  const id = map.ids[source]
  const which = base.outcomes.findIndex(o => o.label === result.label)
  return chances[id]?.[which] ?? reasons[id]
}

function Amount({ value }: { value: number }) {
  return <strong className={value < 0 ? 'circuit-loss' : 'circuit-gain'}>
    {signed(value)} {Math.abs(value) === 1 ? 'moeda' : 'moedas'}
  </strong>
}

function Balance({ value, before, after }: { value: number; before?: number; after?: number }) {
  return <div className="stop-balance">
    <strong className={value < 0 ? 'circuit-loss' : 'circuit-gain'} aria-label={coins(value)}>
      <i className="circuit-coin" aria-hidden="true"/>{signed(value)}
    </strong>
    {before !== undefined && <span aria-label={'Saldo de ' + before + ' para ' + after}>
      {before} → <b>{after}</b>
    </span>}
  </div>
}

// O destino mostra o efeito líquido. A consulta de uma casa também mostra como chegar lá.
export function StopSummary({ room, trip, id, power, fold }: {
  room: Room; trip?: Trip; id: string; power?: Power; fold: () => void
}) {
  const actor = room.players[room.turn]
  const mine = actor.id === id
  const map = routeOf(room)
  const last = room.circuit?.last
  if (!trip) return <div className="stop-summary" data-result={last?.n}>
    {last && <PlaceArt id={map.ids[last.to]} event={last.result.event}/>}
    <div className="stop-name">
      <h2>{mine ? 'Sua vez' : 'Vez de ' + actor.name}</h2>
      {last && <span>{last.id === id ? 'Você' : last.name} · {last.result.event ?
        eventName(last.result.event) : map.tiles[last.to].short}</span>}
    </div>
    {last && <Balance value={last.result.coins + last.bonus}/>}
    {!mine && <Fold close={fold}/>}
  </div>

  const { tile, source } = trip
  const single = tile.outcomes.length === 1 ? tile.outcomes[0] : undefined
  const results = tile.outcomes.map(o => nextBalance(room, trip, o))
  const change = results.every(r => r.cash === results[0].cash && r.lap === results[0].lap) ? results[0] : undefined
  const note = mine && modifiers(room, trip, power)
  const gift = mine && trip.grant
  const Gift = gift && powerIcon[gift]
  return <>
    <div className="stop-summary">
      <PlaceArt id={map.ids[trip.to]} event={tile.outcomes[0].event}/>
      <div className="stop-name">
        <h2>{tile.name}</h2>
        {!mine && <span>{actor.name} · <span role="img" aria-label={'Dado ' + room.circuit!.city!.die}>Dado {room.circuit!.city!.die}</span></span>}
        {single && <span>{single.event ? eventName(single.event) : reason(map, source, single)}</span>}
        {!single && <span>{tile.outcomes.length} resultados possíveis</span>}
      </div>
      {change && <Balance value={change.cash - actor.cash} before={actor.cash} after={change.cash}/>}
      <Fold close={fold}/>
    </div>
    {!single && <div className="stop-options">
      {tile.outcomes.map((o, i) => {
        const Icon = o.event && eventIcon[o.event]
        const { cash, end, lap, stop } = results[i]
        const copy = o.event === 'echo' || o.event === 'swap'
        return <div key={i}>
          {Icon && !copy && <Icon aria-hidden="true"/>}
          <span>
            {copy ? (i ? '2ª opção' : '1ª opção') : reason(map, source, o, trip, power)}
            {!!o.extra && ' → ' + map.tiles[stop].short}
            {!change && !!lap && ' · Volta +' + lap}
            {!change && end && ' · Fim da partida'}
          </span>
          {!change && <Balance value={cash - actor.cash} before={actor.cash} after={cash}/>}
        </div>
      })}
      {tile.outcomes[0].event === 'echo' && <p>{eventRule('echo', source, undefined, undefined, false, map)}</p>}
    </div>}
    {single?.event && <p className="stop-rule">{eventRule(single.event, source, single, trip, power === 'boat', map)}</p>}
    {change && !!single?.extra && <p className="stop-rule">+{stepsText(single.extra)} → {map.tiles[change.stop].short}</p>}
    {change?.lap ? <small>Casa {signed(tile.outcomes[0].coins)} · Volta +{change.lap}{change.end && ' · Fim da partida'}</small> : null}
    {note && <small>{note}</small>}
    {gift && Gift && <small className="stop-gift"><Gift />{pickup(room, source, trip) ||
      'Você recebe outra carta ' + powers[gift].name + '.'}</small>}
  </>
}

function Odds({ room, trip, id, power }: {
  room: Room; trip: Trip; id: string; power?: Power
}) {
  const map = routeOf(room)
  const actor = room.players[room.turn]
  const own = actor.id === id
  const { tile, source } = trip
  const note = own && modifiers(room, trip, power)
  const one = tile.outcomes.length === 1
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
        {(!echo || !!o.extra) && <span className="die-reason">{!echo && reason(map, source, o, trip, power)}
          {!!o.extra && ' → ' + map.tiles[stop].short}
        </span>}
      </p>
    })}
    {echo && trip.title !== 'Previsão' && <p>{eventRule('echo', source, undefined, undefined, false, map)}</p>}
    {note && <small>{note}</small>}
  </div>
}

function Possibilities({ tile, source, map }: { tile: CircuitTile; source: number; map: CircuitRoute }) {
  const copy = tile.outcomes[0].event
  if (copy === 'echo' || copy === 'swap') return <p>{eventRule(copy, source, undefined, undefined, false, map)}</p>
  return <div className="die-odds">
    {tile.outcomes.map((o, i) => <p key={i}>{i > 0 && 'ou '}<Amount value={o.coins} /> · {reason(map, source, o)}</p>)}
  </div>
}

const effects: Record<Power, string> = {
  jam: 'Escolha um adversário. Na próxima vez dele, o prêmio cai em até 2 moedas. Se ia ganhar 3, ganha 1.',
  shield: 'Você não perde moedas na jogada em que usar a carta. Até sua próxima vez, ninguém pode usar Trânsito ou Remo contra você.',
  boat: 'Depois de ganhar ou pagar o valor da casa, avance mais 2 casas. A segunda parada não dá prêmio nem cobra moedas.',
  paddle: 'Avance ou recue 2 casas com seu peão ou com o de outra pessoa. Só o seu ativa a casa de chegada.',
}

function CardReward({ room, offer, mine, trip, using }: {
  room: Room; offer: ReturnType<typeof inspectSpace>; mine: boolean; trip?: Trip; using?: Power
}) {
  // A oferta da casa existe mesmo quando não cabe outra carta na mão.
  const { source, freeJam: free } = offer
  const gift = free ? 'jam' : offer.grant
  if (!gift) return null
  const Icon = powerIcon[gift]
  const name = powers[gift].name
  let title = 'Carta ' + name
  let detail = 'Quem parar aqui pode guardar a carta se tiver espaço e ainda não tiver uma igual.'
  if (free) {
    title = 'Trânsito grátis'
    detail = 'Quem parar aqui pode enviar Trânsito sem gastar carta. Não ganha uma carta para guardar.'
    if (mine) detail = trip && using && using !== 'jam'
      ? 'Só vale uma ação por turno. Se usar outra carta, não pode enviar Trânsito nesta jogada.'
      : trafficRule(room)
  } else if (trip?.grant === gift) {
    title = (trip.spent === gift ? 'Você ganha outra carta ' : 'Você ganha a carta ') + name
    detail = 'Use em outra jogada.'
  } else if (mine) detail = pickup(room, source, trip)
  const effect = gift === 'shield' && room.circuit?.city?.die === undefined ?
    'Você evita perdas na jogada em que usar a carta e bloqueia o Trânsito até sua próxima vez.' : effects[gift]
  return <div className="space-reward" data-card={gift}>
    <strong><Icon aria-hidden="true" />{title}</strong>
    <p>{detail} {effect}</p>
  </div>
}

type CardProps = {
  room: Room; at: number; id: string; close: () => void; trip?: Trip; power?: Power; reading?: boolean
}

// O peão continua no lugar. Só a casa de chegada inclui a ação preparada e o saldo projetado.
export function SpaceCard({ room, at, id, close, trip, power, reading }: CardProps) {
  const ref = useRef<HTMLElement>(null)
  const [folded, fold] = useState(false)
  useLayoutEffect(() => { ref.current?.focus({ preventScroll: true }) }, [])
  const map = routeOf(room)
  const me = room.players.find(p => p.id === id)
  const distance = me && (at - me.pos + map.length) % map.length
  const mine = me === room.players[room.turn] && room.status === 'playing' && !reading
  const face = room.circuit?.city?.die
  const destination = mine && trip?.to === at
  let current = destination && trip ? trip : undefined
  let using = power
  const header = destination ? 'Seu destino' :
    distance === undefined ? 'Consultar casa' : distance === 0 ? 'Você está aqui' : 'A ' + stepsText(distance) + ' de você'
  let route = ''
  if (mine && trip && !current && face && me) {
    const delta = (at - me.pos - face + map.length) % map.length
    const shift = delta === 2 ? 2 : delta === map.length - 2 ? -2 : undefined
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
    } else route = 'Seu destino fica ' + place(trip.to, map) + '.'
  }
  const offer = inspectSpace(room, current?.source ?? at)
  const present = room.players.filter(q => q.pos === at && q !== me).map(q => q.name)
  return <section className="play-card space-card" role="dialog" tabIndex={-1} ref={ref}
    aria-labelledby="space-name" data-inspection={at} data-folded={folded || undefined}>
    {folded && <Reopen title={map.tiles[at].short} face={face || undefined} open={() => fold(false)} />}
    <div className="space-info">
      <div className="space-header stop-summary">
        <PlaceArt id={map.ids[at]}/>
        <div className="stop-name">
          <small>{header}{destination && <span className="desk-face"> · Dado {face}</span>}</small>
          <h2 id="space-name">{map.tiles[at].name}</h2>
        </div>
        <Fold close={() => fold(true)} face={reading || room.status === 'finished' ? undefined : face} />
      </div>
      {route && <p className="space-route">{route}</p>}
      {current ? <Odds room={room} trip={current} id={id} power={using}/> : <Possibilities map={map} tile={offer.tile} source={at} />}
      <CardReward {...{ room, offer, mine, using }} trip={current} />
      {at === 0 && !current && <p className="space-detail">Completar a volta dá {coins(lapBonus)}, mesmo se passar direto.</p>}
      {present.length > 0 && <p className="space-detail">Peões nesta casa · {present.join(', ')}</p>}
    </div>
    <button className="mint" onClick={close}>{reading ? 'Voltar à história' :
      room.status === 'finished' ? 'Voltar ao resultado' : 'Voltar à jogada'}</button>
  </section>
}
