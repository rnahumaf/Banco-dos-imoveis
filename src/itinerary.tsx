import { useEffect, useRef, useState } from 'react'
import { board, isCity, money, rent, rentDue, tax, travelBudget, type Room } from '../shared/game'
import { marketQuote, onArrival } from '../shared/market'
import { activityNames, residents } from '../shared/neighborhood'
import { journeys, totalSteps } from '../shared/routes'
import { venueAt, workOffers } from '../shared/venues'
import { demandLabel, signedMoney } from './market'
import { places } from './places'
import { received } from './recap'
import type { Show } from './common'

type Props = {
  g: Room
  busy: boolean
  near: boolean
  go: (index: number) => void
  show: Show
  close: () => void
  pass?: () => void
  fork?: () => void
  enter: () => void
}

type Budget = ReturnType<typeof travelBudget>

export function TripCosts({ budget, direct = false }: { budget: Budget; direct?: boolean }) {
  const costs = [
    budget.fees ? 'Atalhos ' + money(budget.fees) : '',
    budget.passes ? budget.passes + (budget.passes === 1 ? ' passe' : ' passes') : '',
    budget.lap ? 'Bônus de volta líquido ' + money(budget.lapCredit) : '',
    budget.bonus ? 'Visita +' + money(budget.bonus) : '',
    budget.municipal ? 'Taxa municipal ' + money(budget.municipal) : '',
  ].filter(Boolean)
  if (!costs.length) return null
  if (budget.debt) costs.push('Dívida após a parada ' + money(budget.debt))
  if (!budget.shortfall || direct) costs.push('Saldo na chegada ' + money(budget.cash))
  return (
    <>
      <p>{costs.join(' · ')}</p>
      {budget.shortfall > 0 && (
        <p className="tax-warning">
          <b>Faltam {money(budget.shortfall)} para pagar a taxa.</b>{' '}
          {direct ? (
            <>
              {!!budget.sold.length &&
                'Se parar, você perde ' + budget.sold.map((i) => board[i].name).join(', ') + '. '}
              {budget.out && 'Se confirmar esta parada, você sai da disputa.'}
            </>
          ) : (
            'Para fazer uma atividade, seu saldo precisa cobrir a taxa.'
          )}
        </p>
      )}
    </>
  )
}

function StopDetails({ g, index }: { g: Room; index: number }) {
  const me = g.players[g.turn]
  const walk = g.walk!
  const i = walk.tiles[index]
  const destination = journeys[i]?.to ?? i
  const tile = board[destination]
  const lot = g.lots[destination]
  const sale = !lot && tile.price > 0
  const due = lot && lot.owner !== me.id ? rentDue(g, { ...me, pos: destination }) : 0
  const budget = travelBudget({ ...g, walk: { ...walk, index } }, true)
  const q = g.market && tile.price ? marketQuote(onArrival(g, destination), destination) : null
  const available = budget.cash - (sale ? tile.price : due)
  return (
    <div className="guide-detail" aria-live="polite" aria-atomic="true">
      <b>
        {board[i].name}
        {journeys[i] && ' → ' + tile.name}
      </b>
      {tile.price ? (
        <>
          <p>
            {q && demandLabel(q.demand) + ' · '}IPTU de {money(tax(g, destination))}
          </p>
          {journeys[i] && sale && <p>Compra no destino por {money(tile.price)}.</p>}
          {sale ? (
            <p>
              {available >= 0
                ? 'Após a compra, antes da atração · ' + money(available)
                : 'Faltam ' + money(-available) + ' para a compra.'}
            </p>
          ) : lot?.owner === me.id ? (
            <p>Seu imóvel · Você pode administrá-lo na visita.</p>
          ) : due ? (
            <p>
              Aluguel de {money(due)} ·{' '}
              {available >= 0
                ? 'Após pagar, sobram ' + money(available) + '.'
                : 'Faltam ' + money(-available) + ' para pagar.'}
            </p>
          ) : (
            <p>Você não precisa pagar aluguel nesta parada.</p>
          )}
          {q && (
            <p>
              {sale || lot?.owner === me.id ? 'Projeção' : 'Para o dono'} · Renda {money(q.income)} · Imóvel{' '}
              {signedMoney(q.appreciation)}
            </p>
          )}
        </>
      ) : (
        !budget.municipal && <p>{places[i].info}</p>
      )}
      <TripCosts budget={budget} direct />
      {journeys[i] && <p>Valores para quem embarca. As atividades locais mantêm você nesta casa.</p>}
    </div>
  )
}

export function Itinerary({ g, busy, near, go, show, close, pass, fork, enter }: Props) {
  const walk = g.walk!
  const trip = g.last!
  const me = g.players[g.turn]
  const [selected, select] = useState(walk.index)
  const [inside, preview] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const index = walk.tiles[selected] === undefined ? walk.index : selected
  const tile = walk.tiles[index]
  const venue = venueAt(tile)
  const proposals = received(g, me.id).length
  useEffect(() => {
    const rows = list.current
    const item = rows?.children[index] as HTMLElement | undefined
    if (!rows || !item) return
    const frame = requestAnimationFrame(() => {
      const top = item.offsetTop - rows.scrollTop
      if (top < 0 || top + item.offsetHeight > rows.clientHeight)
        rows.scrollTop = item.offsetTop - (rows.clientHeight - item.offsetHeight) / 2
    })
    return () => cancelAnimationFrame(frame)
  }, [index])
  return (
    <div className="itinerary">
      <p className="guide-caption">
        {trip.dice.join(' + ')} {trip.dice.length === 1 ? 'no dado' : 'nos dados'}
        {trip.modifier && ' · ' + trip.modifier + ' · ' + totalSteps(trip) + ' passos'}
        {' · '}Você está na casa {me.pos + 1}
      </p>
      <div className="stop-list" ref={list} role="group" aria-label="Inspecionar um endereço">
        {walk.tiles.map((i, j) => {
          const address = board[i]
          const lot = g.lots[i]
          const name = lot && g.players.find((p) => p.id === lot.owner)?.name
          const activity = activityNames[residents[i][2]] + (me.mission?.target === i ? ' · Missão' : '')
          const price = lot
            ? lot.owner === me.id
              ? 'Seu imóvel'
              : name
            : address.price
              ? money(address.price)
              : journeys[i]
                ? 'Viagem'
                : address.kind === 'tax'
                  ? 'Taxa'
                  : 'Livre'
          const amount = address.price && rent(g, i, lot ?? { owner: me.id, level: 0 })
          return (
            <button
              key={j}
              className="stop-row"
              aria-label={i + 1 + ' · ' + address.name}
              aria-description={[activity, price, address.price ? 'Aluguel ' + money(amount) : '']
                .filter(Boolean)
                .join('. ')}
              aria-current={j === walk.index ? 'step' : undefined}
              aria-pressed={index === j}
              onClick={() => {
                select(j)
                preview(false)
              }}
            >
              <span className="stop-number">{i + 1}</span>
              <span>
                {address.name}
                <small>{activity}</small>
              </span>
              <span>
                {price}
                {!!address.price && <small>Aluguel {amount}</small>}
              </span>
            </button>
          )
        })}
      </div>
      {inside ? (
        <div className="guide-detail" aria-live="polite">
          <b>{venue.name}</b>
          <p>
            {venue.host} · {venue.line}
          </p>
          {workOffers(tile, isCity(g)).map((offer) => (
            <p key={offer.title}>
              {offer.title} · {offer.detail}
              {offer.cost > 0 && ' · Custa ' + money(offer.cost)}
            </p>
          ))}
          {near && index === walk.index ? (
            <button className="text" disabled={busy} onClick={enter}>
              Entrar · {venue.name}
            </button>
          ) : (
            <p>Chegue perto de {venue.host} para entrar.</p>
          )}
        </div>
      ) : (
        <StopDetails g={g} index={index} />
      )}
      <div className="guide-actions">
        <button onClick={close}>Voltar</button>
        <button
          disabled={busy}
          onClick={() => {
            close()
            go(index)
          }}
        >
          Caminhar até lá
        </button>
      </div>
      <div className="guide-links">
        <button onClick={() => show('recap')}>Desde sua vez</button>
        <button onClick={() => show('proposals')}>Propostas{proposals > 0 && ' · ' + proposals}</button>
        <button aria-pressed={inside} onClick={() => preview(!inside)}>
          {inside ? 'Ver custos' : venue.setting === 'theater' ? 'Ver teatro' : 'Ver local'}
        </button>
      </div>
      {fork && (
        <button className="gold" disabled={busy} onClick={fork}>
          Escolher direção
        </button>
      )}
      {pass && (
        <button className="text" disabled={busy} onClick={pass}>
          {index === walk.index ? 'Passar a vez aqui' : 'Passar a vez na casa ' + (me.pos + 1)}
        </button>
      )}
    </div>
  )
}
