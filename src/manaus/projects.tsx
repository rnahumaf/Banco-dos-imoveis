import { useState } from 'react'
import { Bike, ChevronRight, CircleCheck, Handshake, Landmark, Leaf, MapPin, UsersRound } from 'lucide-react'
import { money } from '../../shared/game'
import { places } from '../../shared/manaus/map'
import {
  catalog, dimensions, legacyRank, projectOffer,
  type Blueprint, type Dimension, type Project,
} from '../../shared/manaus/projects'
import type { Board, Navigation } from './hud/state'
import './projects.css'

const symbols = { Cultura: Landmark, Natureza: Leaf, Comunidade: UsersRound, Desenvolvimento: Bike }
const projectById = (id: string) => catalog.find(p => p.id === id)!
const cost = (amount: number, points: number) => money(amount) + ' · ' + points + ' PA'

function Step({ board, plan, current, choose }: {
  board: Board
  plan: Blueprint
  current?: Project
  choose?: Navigation['choose']
}) {
  const { room, me, busy, act, id } = board
  const owner = current?.owner ?? id
  const offer = projectOffer(room, id, plan.id, owner)
  const local = me.pos === offer.tile
  const helping = owner !== id
  const route = board.paths.find(p => p.path.at(-1) === offer.tile)
  if (current?.recognized) return <p>Em atividade desde o ciclo {current.recognized}.</p>
  if (!offer.actions) return <p>{offer.detail}</p>
  return (
    <div className="mn-step">
      <p><b>{offer.title}</b> · {cost(offer.cost, offer.actions)}</p>
      <p>{offer.detail}</p>
      {offer.disabled && (local || !choose || !offer.disabled.startsWith('Vá até')) && <p>{offer.disabled}</p>}
      {local && !board.finished ? (
        <div className="mn-actions">
          <button className="mn-primary" data-project={plan.id} data-owner={owner} disabled={busy || !!offer.disabled}
            onClick={() => act({ type: 'project', project: plan.id, owner })}>
            {helping ? 'Apoiar' : current ? 'Concluir etapa' : 'Iniciar projeto'} · {cost(offer.cost, offer.actions)}
          </button>
        </div>
      ) : choose && (
        <button className="mn-list-item" data-project-location={offer.tile} onClick={() => choose(offer.tile)}>
          <MapPin />
          <span><b>{places[offer.tile].name}</b>
            <span>{route ? route.cost + ' de deslocamento' + (route.fare ? ' · ' + money(route.fare) : '') : 'Ver no mapa'}</span>
          </span>
          <ChevronRight />
        </button>
      )}
    </div>
  )
}

function Plan({ board, plan, current, choose }: {
  board: Board
  plan: Blueprint
  current?: Project
  choose: Navigation['choose']
}) {
  const { stages, effects } = plan
  const next = current?.stage ?? 0
  const total = stages.reduce((sum, step) => sum + step.cost, 0)
  return (
    <details className="mn-plan mn-details" data-plan={plan.id}>
      <summary>{plan.name}<span>{current?.recognized ? 'Reconhecido' : next ? next + '/' + stages.length : money(total)}</span></summary>
      <p>{plan.description}</p>
      <Step {...{ board, plan, current, choose }} />
      <ol>
        {stages.map((item, i) => (
          <li key={i} aria-current={next === i ? 'step' : undefined}>
            {item.title} · {places[item.tile].name} · {cost(item.cost, item.actions)}
          </li>
        ))}
      </ol>
      <p>Após o reconhecimento, os negócios do entorno ganham até {money(effects.income)} por ciclo.
        Demanda +{effects.demand} · Ambiente +{effects.environment} · Comunidade +{effects.community}.</p>
    </details>
  )
}

export function Projects({ board, choose }: Navigation) {
  const { room, id, city, finished } = board
  const own = city.projects.filter(p => p.owner === id)
  const underway = city.projects.filter(p => p.owner !== id && !p.recognized && p.stage < projectById(p.id).stages.length)
  const [open, setOpen] = useState<Dimension>()
  return (
    <>
      <div className="mn-line"><h2>Legado de Manaus</h2><span>{legacyRank(room, id)}/4</span></div>
      <p>Conclua um projeto em cada dimensão. A comunidade reconhece as entregas no fim do ciclo. Quem completar as quatro no mesmo ciclo divide a vitória.</p>
      <div className="mn-legacy">
        {dimensions.map(dimension => {
          const Icon = symbols[dimension]
          const plans = catalog.filter(p => p.dimension === dimension)
          const ongoing = own.filter(p => projectById(p.id).dimension === dimension)
          const done = ongoing.some(p => p.recognized)
          const active = open === dimension
          return (
            <div key={dimension}>
              <button className="mn-list-item" aria-expanded={active} data-dimension={dimension}
                onClick={() => setOpen(active ? undefined : dimension)}>
                <Icon /><span><b>{dimension}</b><span>{done ? 'Reconhecida' :
                  ongoing.length ? ongoing.map(p => projectById(p.id).name).join(' · ') : plans.map(p => p.name).join(' ou ')}</span></span>
                {done ? <CircleCheck /> : <ChevronRight />}
              </button>
              {active && plans.map(plan => <Plan key={plan.id} {...{ board, choose, plan }}
                current={own.find(p => p.id === plan.id)} />)}
            </div>
          )
        })}
      </div>
      <p>Avance uma etapa por projeto a cada ciclo. A segunda etapa usa o trabalho do turno. Consultar e conversar é grátis.</p>
      {!finished && !!underway.length && <>
        <h3>Colaborar no bairro</h3>
        {underway.map(current => (
          <details className="mn-plan mn-details" key={current.owner + current.id}>
            <summary>{projectById(current.id).name} · {room.players.find(p => p.id === current.owner)?.name}</summary>
            <Step {...{ board, current, choose }} plan={projectById(current.id)} />
          </details>
        ))}
      </>}
    </>
  )
}

export function LocalProject({ board }: { board: Board }) {
  const { id, here, city, finished, room } = board
  if (finished) return null
  const own = catalog.map(plan => ({ plan, current: city.projects.find(p => p.owner === id && p.id === plan.id) }))
  const other = city.projects.filter(p => p.owner !== id).map(current => ({ plan: projectById(current.id), current }))
  return [...own, ...other].map(({ plan, current }) => {
    if (current?.owner === id && current.last === room.round && plan.stages[current.stage - 1]?.tile === here.id) {
      const next = plan.stages[current.stage]
      return (
        <div className="mn-step" key={id + plan.id} role="status">
          <p><b>{plan.name} · {current.stage}/{plan.stages.length}</b></p>
          {next ? <p>Próxima etapa no ciclo {room.round + 1}<br />
            <b>{next.title}</b> · {places[next.tile].name} · {cost(next.cost, next.actions)}
          </p> : <p>Entrega concluída. A comunidade avalia o projeto no fim deste ciclo.</p>}
        </div>
      )
    }
    if (plan.stages[current?.stage ?? 0]?.tile !== here.id) return null
    const helping = current && current.owner !== id
    const partner = helping && board.room.players.find(p => p.id === current.owner)
    return (
      <details className="mn-plan mn-local mn-details" key={(current?.owner ?? id) + plan.id} data-local={plan.id}>
        <summary>{partner ? <Handshake /> : null}
          {partner ? 'Apoiar ' + partner.name : plan.dimension} · {plan.name}</summary>
        <p>{plan.description}</p>
        <Step {...{ board, plan, current }} />
      </details>
    )
  })
}
