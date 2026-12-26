import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, MessageCircle, X } from 'lucide-react'
import { board, money, rentDue, travelBudget, type Action, type Room } from '../shared/game'
import { residents, taskReward } from '../shared/neighborhood'
import { outcomes, venueAt, workAt, workOffers } from '../shared/venues'
import { interiorMusic, playAction } from './audio'
import { activities, VenueGame, type Puzzle } from './venueGame'
import './venue.css'

type Props = { g: Room; busy: boolean; move: (action: Action) => Promise<boolean> }
type Page = 'game' | 'rewards' | 'talk' | 'mission'

function hint(game: Puzzle) {
  switch (game.kind) {
    case 'lights':
      return 'Comece pela luz 1. Se ela estiver apagada, aperte o 2. Siga assim até a última. Se faltar luz, experimente começar apertando o 1.'
    case 'pour':
      return 'Desconte a espuma do volume da xícara antes de dividir o restante entre café e leite.'
    case 'route':
      return 'Passe pelas duas malas antes de entrar no destino. Se ficar sem caminho, desfaça o último passo.'
    case 'match':
      return 'Reserve primeiro, de cabeça, o espaço que só serve para um dos pedidos. Depois faça as escolhas na ordem da lista.'
    case 'pack':
      return 'Duas combinações podem ter o mesmo peso. Some os preços antes de fechar a cesta.'
  }
}

export function Venue({ g, busy, move }: Props) {
  const { tile, picks } = g.walk!.inside!
  const game = workAt(g.walk!.inside!)
  const { setting, name, line, host, role } = venueAt(tile)
  const [page, open] = useState<Page>('game')
  const [choice, select] = useState<number>()
  const [failed, failure] = useState(false)
  const [waiting, wait] = useState(false)
  const modal = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const restore = useRef<HTMLButtonElement | null>(null)
  const player = g.players[g.turn]
  const [, , , task, target, request] = residents[tile]
  const canAccept = !player.mission && !player.completed?.includes(tile)
  const funds = travelBudget(g)
  const offers = workOffers(tile)
  const selected = choice === undefined ? undefined : offers[choice]
  const cash = funds.cash - (selected?.cost ?? 0) + (selected?.benefit === 'cash' ? selected.amount : 0)
  const rival = g.lots[tile] && g.lots[tile].owner !== player.id
  const due = rival ? rentDue(g, player) : 0
  const coverage = page === 'rewards' && selected?.benefit === 'cover' && cash >= 0 ? selected.amount : 0
  const remaining = Math.max(0, due - coverage)
  const title = {
    game: activities[setting][0],
    talk: host + ' · ' + role,
    mission: task,
    rewards: 'Ganhos da atividade',
  }[page]

  useEffect(() => {
    interiorMusic(setting)
    return () => interiorMusic(null)
  }, [setting])
  useLayoutEffect(() => {
    const el = modal.current!
    el.showModal()
    return () => el.close()
  }, [])
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [page])
  // O bloqueio é imediato. Só as respostas demoradas substituem o nome do morador.
  useEffect(() => {
    if (!busy) return
    const timer = window.setTimeout(() => wait(true), 250)
    return () => {
      window.clearTimeout(timer)
      wait(false)
    }
  }, [busy])
  useLayoutEffect(() => {
    if (busy) return
    const button = restore.current
    restore.current = null
    if (
      button?.isConnected &&
      (document.activeElement === document.body || document.activeElement === modal.current)
    )
      button.focus({ preventScroll: true })
  }, [busy])

  async function send(action: Action) {
    if (busy) return
    const active = document.activeElement
    restore.current = active instanceof HTMLButtonElement && modal.current?.contains(active) ? active : null
    failure(false)
    const accepted = await move(action)
    if (!accepted) failure(true)
    else if (action.type === 'choose') playAction(setting)
  }
  const leave = () => send({ type: 'door', tile, enter: false })
  const choose = (option: number | 'undo') => send({ type: 'choose', tile, option })
  const confirm = () => send({ type: 'visit', mode: 'work', option: choice })
  const back = () => open(page === 'mission' ? 'talk' : 'game')

  return (
    <dialog
      className="venue"
      ref={modal}
      aria-labelledby="venue-title"
      onCancel={(e) => {
        e.preventDefault()
        if (busy) return
        if (page === 'game') void leave()
        else back()
      }}
    >
      <header className="venue-title">
        <h1>{setting === 'theater' ? board[tile].name : name}</h1>
        <button disabled={busy} onClick={() => open('talk')} aria-label={'Conversar com ' + host}>
          <MessageCircle />
          {host}
        </button>
        <span role="status">{busy && waiting ? 'Salvando jogada…' : ''}</span>
      </header>
      <fieldset
        className="venue-panel"
        data-venue-panel=""
        aria-labelledby="venue-title"
        aria-busy={busy}
        disabled={busy}
      >
        <header>
          <h2 id="venue-title" ref={heading} tabIndex={-1}>
            {title}
          </h2>
          <button className="venue-close" aria-label="Sair do estabelecimento" onClick={leave}>
            <X />
          </button>
        </header>
        <div className="venue-body" key={page}>
          {page === 'game' &&
            (game ? (
              <VenueGame {...{ game, picks, setting, choose }} />
            ) : (
              <p>Não foi possível retomar a atividade. Volte à rua e entre de novo para recomeçar.</p>
            ))}
          {page === 'talk' && (
            <>
              <p>{game?.done ? outcomes[setting] : line}</p>
              {game && !game.done && (
                <div className="venue-info">
                  <p>{hint(game)}</p>
                </div>
              )}
              {player.mission ? (
                <p>
                  {player.mission.target === tile
                    ? 'Você chegou ao destino da missão! Confirme a parada para receber ' +
                      money(taskReward) +
                      '.'
                    : 'A entrega da sua missão continua em ' + board[player.mission.target].name + '.'}
                </p>
              ) : (
                !canAccept && <p>Obrigado por completar a missão {task}!</p>
              )}
            </>
          )}
          {page === 'mission' && (
            <>
              <p>{request}</p>
              <p>
                Ao aceitar, você encerra o passeio sem receber o ganho da atividade. Pare em{' '}
                <strong>{board[target].name}</strong> em outro turno para receber {money(taskReward)}.
              </p>
            </>
          )}
          {page === 'rewards' && (
            <>
              <p>
                {game?.done
                  ? 'Escolha um ganho. A confirmação encerra o passeio nesta casa.'
                  : 'Veja as opções. Termine a atividade para confirmar um ganho.'}
              </p>
              <div className="venue-offers" role="group" aria-label="Escolha de ganho">
                {offers.map(({ title, detail, cost }, i) => (
                  <button key={title} onClick={() => select(i)} aria-pressed={choice === i}>
                    <span>
                      <strong>
                        {title}
                        {cost > 0 && ' · ' + money(cost)}
                      </strong>
                      {detail}
                    </span>
                    {choice === i && <Check aria-hidden="true" />}
                  </button>
                ))}
              </div>
            </>
          )}
          {(page === 'rewards' || page === 'mission') && (
            <div className="venue-info" role="status">
              <p>
                {funds.fees > 0 && <>Tarifa de atalho de {money(funds.fees)} já incluída. </>}
                {funds.bonus > 0 && <>Créditos da parada de {money(funds.bonus)} já incluídos. </>}
                {funds.municipal > 0 && !funds.shortfall && (
                  <>Taxa municipal de {money(funds.municipal)} já incluída. </>
                )}
                {funds.shortfall > 0 ? (
                  <strong>
                    {funds.shortfall === 1 ? 'Falta' : 'Faltam'} {money(funds.shortfall)} para pagar a taxa
                    municipal.
                  </strong>
                ) : page === 'rewards' && selected ? (
                  cash < 0 ? (
                    <strong>Saldo insuficiente. Você terá {money(funds.cash)} antes da escolha.</strong>
                  ) : (
                    <strong>Saldo após a atividade · {money(cash)}</strong>
                  )
                ) : (
                  <strong>Saldo ao parar · {money(funds.cash)}</strong>
                )}
                {remaining > 0 && <> · Ainda haverá {money(remaining)} de aluguel.</>}
                {due > 0 && !remaining && <> · A cobertura paga todo o aluguel desta parada.</>}
                {board[tile].price > 0 && !g.lots[tile] && <> · O imóvel continuará à venda.</>}
              </p>
            </div>
          )}
        </div>
        {failed && (
          <p className="venue-error" role="alert">
            A ação não foi confirmada. Confira a partida e tente de novo.
          </p>
        )}
        <footer>
          {page === 'game' ? (
            <>
              <button onClick={leave}>Voltar à rua</button>
              <button className="venue-main" onClick={() => open('rewards')}>
                Ver ganhos
              </button>
            </>
          ) : (
            <>
              <button onClick={back}>{page === 'mission' ? 'Voltar' : 'Voltar à atividade'}</button>
              {page === 'talk' && canAccept && (
                <button className="venue-main" onClick={() => open('mission')}>
                  Ver missão
                </button>
              )}
              {page === 'mission' && (
                <button
                  className="venue-main"
                  disabled={!canAccept || funds.shortfall > 0}
                  onClick={() => send({ type: 'visit', mode: 'mission' })}
                >
                  Aceitar missão
                </button>
              )}
              {page === 'rewards' && (
                <button
                  className="venue-main"
                  disabled={!game?.done || !selected || cash < 0 || funds.shortfall > 0}
                  onClick={confirm}
                >
                  Confirmar ganho
                </button>
              )}
            </>
          )}
        </footer>
      </fieldset>
    </dialog>
  )
}
