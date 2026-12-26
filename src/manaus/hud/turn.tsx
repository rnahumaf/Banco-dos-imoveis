import { useEffect, useState } from 'react'
import { Bus, ChevronDown, ChevronUp, Clock3, Footprints, MapPin, Ship } from 'lucide-react'
import { money } from '../../../shared/game'
import { links, places } from '../../../shared/manaus/map'
import { movementBudget, travelOptions } from '../../../shared/manaus/economy'
import type { Experience, Place, Route } from '../../../shared/manaus/model'
import { Property, Stop, Activity } from './stop'
import { points, type Board } from './state'

const moveLabels: Record<string, string> = {
  largo: 'Ir ao Largo', feira: 'Ir à Feira', teatro: 'Ir ao Teatro', porto: 'Ir ao Porto',
  mercado: 'Ir ao Mercado', 'ponta-negra': 'Ir à orla', ponte: 'Ir à Ponte', arena: 'Ir à Arena',
  aeroporto: 'Ir ao aeroporto', musa: 'Ir ao MUSA', ducke: 'Ir à reserva',
}
const subjects: Record<Experience, string> = {
  teatro: 'Ensaio aberto', orla: 'Passeio na orla', pesquisa: 'Conservação da floresta',
  feira: 'Banca de frutas', botos: 'Observação a distância', encontro: 'Passeio de barco',
  igapó: 'Vitórias-régias', arena: 'Dia de jogo',
}

function Deadline({ end }: { end: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 10000)
    return () => clearInterval(timer)
  }, [])
  const minutes = Math.ceil((end - now) / 60000)
  const text = minutes >= 60 ? Math.floor(minutes / 60) + ' h ' + minutes % 60 + ' min'
    : minutes > 0 ? minutes + ' min' : 'Atualizando…'
  return <span title={new Date(end).toLocaleString('pt-BR')}><Clock3 />{text}</span>
}

function End({ board }: { board: Board }) {
  if (!board.ready) return null
  return <button className="mn-end" disabled={board.busy} onClick={() => board.act({ type: 'end' })}>Encerrar turno</button>
}

function Overview({ board, choose }: { board: Board; choose: (tile: number) => void }) {
  const { me, turn, event, mine, room, city, demo, contract } = board
  return (
    <>
      <div className="mn-line">
        <h2>{mine ? 'Sua vez' : 'Vez de ' + turn.name}</h2>
        {!demo && room.deadline && <Deadline end={room.deadline} />}
      </div>
      {!mine ? (
        <>
          <p>{room.log[0]}</p>
          <button className="mn-more" onClick={() => choose(turn.pos)}><MapPin />{places[turn.pos].name}</button>
        </>
      ) : (
        <>
          <p>{event.name}</p>
          <div className="mn-remaining">
            <span>{city.remaining} de deslocamento</span>
            <span>{city.actions} {city.actions === 1 ? 'ação' : 'ações'}</span>
          </div>
          {contract && <p>Entrega em {places[contract.target].name} até o ciclo {contract.due}.</p>}
          <div className="mn-actions">
            <button className="mn-primary" onClick={() => choose(me.pos)}>Ações aqui</button>
            <End board={board} />
          </div>
        </>
      )}
    </>
  )
}

function itinerary(route: Route) {
  return route.path.slice(1).map((to, index) => {
    const from = route.path[index]
    return links.find((l) => (l.a === from && l.b === to) || (l.b === from && l.a === to))!
  })
}

function RouteLabel({ route }: { route: Route }) {
  const legs = itinerary(route)
  const mode = route.express ? 'Expresso' : legs.some((leg) => leg.mode === 'barco') ? 'Barco' : 'A pé'
  const streets = legs.map((leg) => leg.name).filter((name, i, all) => all[i - 1] !== name)
  return (
    <span>
      <b>{mode} · {points(route.cost)} · {route.fare ? money(route.fare) : 'Grátis'}</b>
      <span>{streets.join(' → ')}</span>
    </span>
  )
}

function Destination({ board, place }: { board: Board; place: Place }) {
  const { ready, event, me, routeIndex, paths, turn, busy, act, contract, finished } = board
  const [expanded, expand] = useState(false)
  const options = paths.filter((route) => route.path.at(-1) === place.id)
  const current = options.at(routeIndex) ?? options.at(0)
  const express = options.find((route) => route.express)
  const alternative = !current && travelOptions(me.pos, movementBudget, event.flood)
    .filter((route) => route.path.at(-1) === place.id && route.fare <= me.cash)
    .sort((a, b) => a.cost - b.cost).at(0)
  const boat = current && itinerary(current).some((leg) => leg.mode === 'barco')
  const topic = subjects[place.experiences[0]]
  const notice = event.name === 'Festival no Centro Histórico' ? 'Festival no Centro' : event.name
  return (
    <>
      <div className="mn-line">
        <h2>{place.name}</h2>
        {current ? (
          <button className="mn-routes" data-routes aria-expanded={expanded} aria-label={'Ver rotas · ' + points(current.cost)}
            title="Ver itinerários e tarifas" onClick={() => expand(!expanded)}>
            {points(current.cost)}{expanded ? <ChevronUp /> : <ChevronDown />}
          </button>
        ) : alternative && <span>{points(alternative.cost)}</span>}
      </div>
      {place.price ? <Property board={board} place={place} /> : (
        <p>{topic ? notice + ' · ' + topic : place.district + ' · ' + notice}</p>
      )}
      {contract?.target === place.id && <p>Entrega · +{money(contract.reward)} até o ciclo {contract.due}</p>}
      {!finished && !ready && <p>Agora é a vez de {turn.name}.</p>}
      {ready && (
        <>
          {!current && <p>{alternative ? 'Faltam pontos de deslocamento.' : 'Faça uma parada mais próxima para continuar no próximo turno.'}</p>}
          {current?.express && <p data-express>Expresso · Passagem de {money(current.fare)}</p>}
          {boat && <p>Barco · {current.fare ? 'Passagem de ' + money(current.fare) : 'Grátis'}</p>}
          {!expanded && express && !current?.express && (
            <p>Expresso disponível · {points(express.cost)} · {money(express.fare)}</p>
          )}
          {expanded && options.map((path, i) => (
            <button key={path.path.join('-') + (path.express ? '-exp' : '')} className="mn-list-item"
              data-route={path.express ? 'express' : 'normal'} aria-pressed={path === current}
              onClick={() => { board.setRouteIndex(i); expand(false) }}>
              <RouteLabel route={path} />
            </button>
          ))}
          {current && current.fare > me.cash && <p>Saldo insuficiente para essa passagem.</p>}
          <div className="mn-actions">
            {current && <button className="mn-primary" data-move={place.id} disabled={busy || current.fare > me.cash}
              onClick={() => act({ type: 'move', path: current.path, ...(current.express && { express: true }) })}>
              {current.express ? <Bus /> : boat ? <Ship /> : <Footprints />}{moveLabels[place.key] ?? 'Ir até lá'}
            </button>}
            <End board={board} />
          </div>
        </>
      )}
    </>
  )
}

export function Turn({ board, choose }: { board: Board; choose: (tile: number) => void }) {
  const { selected, me, visit } = board
  if (visit && visit !== 'interior')
    return <Activity board={board} activity={visit}><End board={board} /></Activity>
  if (selected === null) return <Overview {...{ board, choose }} />
  if (me.pos !== selected) return <Destination board={board} place={places[selected]} />
  return <Stop board={board}><End board={board} /></Stop>
}
