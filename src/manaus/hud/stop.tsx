import { useState, type ReactNode } from 'react'
import { ArrowLeft, BriefcaseBusiness, DoorOpen, Handshake, ShoppingBag, Sparkles, Star } from 'lucide-react'
import { money, stars } from '../../../shared/game'
import { actionCost, investmentError, quote } from '../../../shared/manaus/economy'
import { activities, offers } from '../../../shared/manaus/experiences'
import { places } from '../../../shared/manaus/map'
import type { CityAction, Experience, Place } from '../../../shared/manaus/model'
import { LocalProject } from '../projects'
import { Residents } from '../residents'
import type { Board } from './state'

const activitiesHere: Record<Experience, string> = {
  teatro: 'Visitar teatro', orla: 'Passear na orla', pesquisa: 'Explorar a mata', feira: 'Visitar feira',
  botos: 'Observar botos', encontro: 'Ver o encontro', igapó: 'Explorar igapó', arena: 'Visitar arena',
}
type Session = { board: Board; children: ReactNode }

export function Property({ board, place }: { board: Board; place: Place }) {
  const { room, id, show, finished } = board
  const lot = room.lots[place.id]
  const owner = room.players.find((player) => player.id === lot?.owner)
  const q = quote(room, place.id)
  return (
    <>
      <p className="mn-property">
        {owner ? <b>{owner.id === id ? 'Seu imóvel' : owner.name} · {stars(lot)} <Star /></b> : 'À venda'}
        {' · '}{money(q.value)} · {money(q.net)} por ciclo
      </p>
      <details className="mn-details">
        <summary>{place.sector} · Demanda {q.demand} · Ver impacto</summary>
        <dl className="mn-facts">
          <dt>Moradores no bairro</dt><dd>{q.population}</dd>
          <dt>Projeção para o próximo ciclo</dt><dd>{q.nextPopulation}</dd>
          <dt>Ambiente</dt><dd>{q.environment > 0 && '+'}{q.environment}</dd>
          <dt>Comunidade</dt><dd>{q.community > 0 && '+'}{q.community}</dd>
          <dt>Receita por ciclo</dt><dd>{money(q.revenue)}</dd>
          {!!q.projectIncome && <><dt>Dos projetos</dt><dd>{money(q.projectIncome)}</dd></>}
          <dt>Manutenção</dt><dd>−{money(q.maintenance)}</dd>
          {!!q.mitigation && <><dt>Mitigação já incluída</dt><dd>{money(q.mitigation)}</dd></>}
          <dt>Renda líquida</dt><dd>{money(q.net)}</dd>
          <dt>Variação prevista</dt><dd>{q.appreciation > 0 && '+'}{money(q.appreciation)}</dd>
          <dt>Demanda no próximo ciclo</dt><dd>{q.nextDemand}</dd>
          {q.upgrade > 0 && <><dt>Renda após ampliar</dt><dd>{money(q.upgradeExpected)}</dd></>}
          {owner && <><dt>Venda ({q.salePercent}%)</dt><dd>{money(q.sell)}</dd></>}
        </dl>
        <p>Demanda base 100 · {q.factors.join(' · ')}</p>
        <p>A venda paga 90% da avaliação. Com três estrelas e demanda de pelo menos 130, paga 120%.</p>
      </details>
      {owner && !finished && <button className="mn-more" onClick={() => show('negociar', place.id)}>
        <Handshake />Negociar
      </button>}
    </>
  )
}

function Business({ board }: { board: Board }) {
  const { room, me, here, ready, city, busy, act } = board
  const [selling, setSelling] = useState(false)
  if (!ready) return null
  if (!city.actions) return <p>Você usou todos os pontos de ação deste turno.</p>
  const tile = here.id
  const lot = room.lots[tile]
  const q = quote(room, tile)
  const operation = lot ? 'upgrade' : 'buy'
  const invest = (op: Extract<CityAction, { type: 'invest' }>['operation']) =>
    act({ type: 'invest', tile, operation: op })
  const error = investmentError(room, me.id, tile, operation)
  const workError = investmentError(room, me.id, tile, 'work')
  const saleError = investmentError(room, me.id, tile, 'sell')
  const owned = lot?.owner === me.id
  const canDevelop = q.price > 0 && (!lot || (owned && q.upgrade > 0))
  if (selling && owned) return (
    <>
      <p>Vender por {money(q.sell)}? Você abre mão das próximas rendas.</p>
      <div className="mn-actions">
        <button className="mn-primary" disabled={busy || !!saleError} onClick={async () => {
          if (await invest('sell')) setSelling(false)
        }}>Confirmar venda · {actionCost('sell')} PA</button>
        <button className="mn-more" onClick={() => setSelling(false)}>Cancelar</button>
      </div>
    </>
  )
  return (
    <>
      {canDevelop && error && <p>{error}</p>}
      <div className="mn-actions mn-business">
        {canDevelop && (
          <button className="mn-primary" data-invest={operation} disabled={busy || !!error} onClick={() => invest(operation)}>
            <ShoppingBag /><span>{lot ? 'Ampliar' : 'Comprar'} · {actionCost(operation)} PA<b>{money(lot ? q.upgrade : q.price)}</b></span>
          </button>
        )}
        {!workError && <button className={canDevelop ? 'mn-more' : 'mn-primary'} data-invest="work" disabled={busy}
          onClick={() => invest('work')}>
          <BriefcaseBusiness /><span>Trabalhar · {actionCost('work')} PA<b>+{money(q.work)}</b></span>
        </button>}
        {owned && <button className="mn-more" disabled={busy || !!saleError} data-invest="sell"
          onClick={() => setSelling(true)}>Vender · {money(q.sell)} · {actionCost('sell')} PA</button>}
      </div>
      {workError && <p>{workError}</p>}
    </>
  )
}

export function Stop({ board, children }: Session) {
  const { here, visit, setVisit, event, mine, finished } = board
  return (
    <>
      <div className="mn-line"><h2>{here.name}</h2></div>
      {here.price ? <Property board={board} place={here} /> : <p>{here.district} · {event.name}</p>}
      {!mine && !finished && <p>Agora é a vez de {board.turn.name}.</p>}
      {visit !== 'interior' && <><LocalProject board={board} /><Residents board={board} /></>}
      <Business board={board} />
      <div className="mn-actions">
        {visit === 'interior' ? (
          <button className="mn-more" onClick={() => setVisit()}><ArrowLeft />Sair</button>
        ) : !!here.price && (
          <button className="mn-more" onClick={() => setVisit('interior')}><DoorOpen />Entrar</button>
        )}
        {here.experiences.map((activity) => (
          <button key={activity} className={here.price ? 'mn-more' : 'mn-primary'}
            data-experience={activity} onClick={() => setVisit(activity)}>
            <Sparkles />{activitiesHere[activity]}
          </button>
        ))}
        {children}
      </div>
    </>
  )
}

export function Activity({ board, activity, children }: Session & { activity: Experience }) {
  const [receipt, setReceipt] = useState<string>()
  const { room, me, city, journal, act, ready, busy, setVisit } = board
  const { name, description } = activities[activity]
  const repeat = journal.discoveries.includes(activity)
  const options = offers(room, me, activity)
  return (
    <>
      <div className="mn-line"><h2>{name}</h2></div>
      <p>{description}</p>
      {ready && !city.visited && city.actions >= actionCost('experience') ? (
        <>
          <p>Escolha uma atividade por {actionCost('experience')} PA.</p>
          {repeat && <p>Você já fez esta atividade. A recompensa é menor.</p>}
          {options.map(({ title, detail, cost, reward, reputation, contract, disabled }, choice) => {
            const effect = [cost && '−' + money(cost), reward && '+' + money(reward),
              reputation && '+' + reputation + ' de reputação'].filter(Boolean).join(' · ')
            const delivery = contract && 'Entrega em ' + places[contract.target].name +
              ' até o ciclo ' + contract.due + ' · +' + money(contract.reward)
            return (
              <button key={choice} className="mn-option" data-choice={choice} disabled={busy || !!disabled}
                onClick={async () => {
                  if (await act({ type: 'experience', activity, choice }))
                    setReceipt([title, !repeat && 'Nova descoberta', effect, delivery].filter(Boolean).join(' · '))
                }}>
                <b>{title}</b>
                <span>{detail}</span>
                {effect && <strong>{effect}</strong>}
                {delivery && <span>{delivery}</span>}
                {disabled && <span>{disabled}</span>}
              </button>
            )
          })}
        </>
      ) : ready ? (
        <p>{receipt ?? (city.visited ? 'Você já fez uma atividade neste turno.' : 'Faltam pontos de ação para participar.')}</p>
      ) : !board.finished && <p>Aguarde a sua vez para participar.</p>}
      <div className="mn-actions">
        <button className="mn-more" onClick={() => setVisit()}><ArrowLeft />Voltar</button>
        {children}
      </div>
    </>
  )
}
