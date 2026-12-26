import { useId, useState } from 'react'
import { money } from '../../shared/game'
import { cityEvent, quote } from '../../shared/manaus/economy'
import { places } from '../../shared/manaus/map'
import { catalog, projectOffer } from '../../shared/manaus/projects'
import { residentAt } from '../../shared/manaus/residents'
import type { Board } from './hud/state'

// Conversar só consulta a partida. A ficha não recebe o despachante de ações.
type Visit = Pick<Board, 'room' | 'me' | 'here'>

function projectTip({ room, me, here }: Visit, project: string) {
  // Quem vem à feira a trabalho pode estar montando as barracas do festival
  // ou preparando os kits da horta. Atenda primeiro a etapa que trouxe a pessoa.
  const own = room.manaus!.projects.filter((p) => p.owner === me.id)
  const local = own.find((p) => catalog.find((b) => b.id === p.id)?.stages[p.stage]?.tile === here.id)
  const plan = catalog.find((b) => b.id === (local?.id ?? project))!
  const state = own.find((p) => p.id === plan.id)
  const offer = projectOffer(room, me.id, plan.id)
  const question = 'Como vai o projeto “' + plan.name + '”?'
  if (state?.recognized) return {
    question,
    answer: 'Você recebeu o reconhecimento em ' + plan.dimension + ' no ciclo ' + state.recognized + '. ' + plan.description,
  }
  if (!offer.actions) return {
    question,
    answer: 'A entrega está feita. O reconhecimento em ' + plan.dimension + ' vem no fechamento do ciclo.',
  }
  const where = offer.tile === here.id ? 'aqui comigo'
    : 'com ' + residentAt(offer.tile).name + ' no local “' + places[offer.tile].name + '”'
  const when = state?.last === room.round ? 'No próximo ciclo, a' : 'A'
  return {
    question,
    answer: when + ' etapa “' + offer.title + '” é ' + where + '. Reserve ' +
      money(offer.cost) + ' e ' + offer.actions + ' PA. ' + plan.description,
  }
}

function businessTip({ room }: Visit, tile: number) {
  const place = places[tile]
  const { demand, nextDemand, population, nextPopulation } = quote(room, tile)
  const forecast = nextDemand === demand ? 'ficar em ' : nextDemand > demand ? 'subir para ' : 'cair para '
  const change = nextPopulation === population ? '' : ' e a previsão é de ' + nextPopulation
  return {
    question: 'E o movimento no próximo ciclo?',
    answer: place.name + ' · ' + place.district + '. A demanda está em ' + demand + '. Com o evento “' +
      cityEvent(room.round + 1).name + '”, pode ' + forecast + nextDemand + '. O bairro tem ' +
      population + ' moradores no jogo' + change + '.',
  }
}

export function conversation(board: Visit) {
  const person = residentAt(board.here.id)
  return [...person.topics, projectTip(board, person.project), businessTip(board, person.business)]
}

function Questions({ board }: { board: Visit }) {
  const id = useId()
  const [selected, select] = useState<string>()
  return conversation(board).map(({ question, answer }, index) => {
    const active = selected === question
    const answerId = id + '-' + index
    return (
      <div key={question}>
        <button type="button" className="mn-option" aria-expanded={active} aria-controls={answerId}
          onClick={() => select(active ? undefined : question)}>
          {question}
        </button>
        <p id={answerId} hidden={!active}>{answer}</p>
      </div>
    )
  })
}

export function Residents({ board }: { board: Visit }) {
  const { name, role, greeting } = residentAt(board.here.id)
  const [open, setOpen] = useState(false)
  return (
    <details key={board.here.id} className="mn-details" data-resident={board.here.id}
      onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Conversar com {name} · Grátis</summary>
      {open && (
        <>
          <p><b>{role}</b></p>
          <p>{greeting}</p>
          <Questions board={board} />
        </>
      )}
    </details>
  )
}
