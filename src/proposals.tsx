import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { holdings, money, starLabel, value, type Action, type Player, type Room } from '../shared/game'
import {
  canOffer,
  propertyName,
  proposalError,
  proposalValue,
  type Proposal,
  type ProposalAction,
  type ProposalSide,
} from '../shared/proposals'
import './proposals.css'

type Props = {
  g: Room
  id: string
  busy: boolean
  move: (action: Action) => Promise<boolean>
  tile?: number
  onRead?: (latest: number) => void
}
type DraftSide = { cash: string; tiles: number[] }
type Draft = { to: string; give: DraftSide; want: DraftSide }
type Decision = Extract<ProposalAction, { type: 'respond' }>['decision']
const tabs = ['Recebidas', 'Enviadas', 'Nova'] as const

function draftFor(g: Room, to: string, tile?: number): Draft {
  const selected = tile !== undefined && g.lots[tile]?.owner === to
  return {
    to,
    give: { cash: selected ? String(value(g, tile)) : '', tiles: [] },
    want: { cash: '', tiles: selected ? [tile] : [] },
  }
}

function asSide({ tiles, cash }: DraftSide): ProposalSide {
  return { tiles, cash: /^\d*$/.test(cash) ? Number(cash) : NaN }
}

function playerName(g: Room, player: Player) {
  return g.players.some((p) => p.name === player.name && p.id !== player.id)
    ? player.name + ' (nº ' + (player.color + 1) + ')'
    : player.name
}

function condition(g: Room, i: number) {
  const lot = g.lots[i]
  if (!lot) return 'Indisponível'
  const state = lot.mortgage
    ? 'Com hipoteca'
    : lot.damage === 2
      ? 'Interditado'
      : lot.damage
        ? 'Com dano'
        : ''
  return [starLabel(lot), state, money(value(g, i))].filter(Boolean).join(' · ')
}

function Exchange({ g, give, want }: { g: Room; give: ProposalSide; want: ProposalSide }) {
  return (
    <dl className="deal-terms">
      {[give, want].map((side, index) => (
        <div key={index}>
          <dt>Você {index ? 'recebe' : 'entrega'}</dt>
          <dd>
            {side.tiles.map((i) => (
              <div key={i}>
                <b>{propertyName(g, i)}</b>
                <span>{condition(g, i)}</span>
              </div>
            ))}
            {side.cash > 0 && <b>{money(side.cash)}</b>}
            {side.tiles.length + Number(side.cash > 0) > 1 && (
              <span>Total de {money(proposalValue(g, side))}</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function Pending({ g, id, busy, move, p }: Props & { p: Proposal }) {
  const [decision, setDecision] = useState<Decision>()
  const heading = useRef<HTMLHeadingElement>(null)
  const incoming = p.to === id
  const other = g.players.find((q) => q.id === (incoming ? p.from : p.to))!
  const name = playerName(g, other)
  const me = g.players.find((q) => q.id === id)!
  const give = incoming ? p.want : p.give
  const want = incoming ? p.give : p.want
  const closed = [...give.tiles, ...want.tiles].some((i) => g.lots[i].damage === 2)
  const response = (choice: Decision): ProposalAction => ({
    type: 'respond',
    proposal: p.id,
    decision: choice,
  })
  const error = proposalError(g, p.to, response('accept'))
  const deadline =
    !g.manaus && p.expiresRound > g.rounds
      ? 'Até o fim da partida'
      : 'Até o fim do ' + (incoming ? 'seu turno' : 'turno de ' + name) +
        (g.manaus ? ' no ciclo ' : ' na rodada ') + p.expiresRound
  const title = incoming ? 'Proposta de ' + name : 'Proposta para ' + name
  const confirm = { accept: 'Confirmar troca', cancel: 'Cancelar proposta', decline: 'Recusar proposta' }
  useEffect(() => {
    if (decision) heading.current?.focus()
  }, [decision])
  return (
    <article className="deal-pending" aria-label={title}>
      <h3 tabIndex={-1} ref={heading}>
        {decision ? confirm[decision] + '?' : title}
      </h3>
      <p className="deal-caption">
        {decision ? title + ' · ' : ''}
        {deadline}
      </p>
      <Exchange g={g} give={give} want={want} />
      {decision === 'cancel' || decision === 'decline' ? (
        <p className="deal-note">A proposta será encerrada. Cada um fica com o que tem.</p>
      ) : error ? (
        <p role="status" className="deal-note">
          {error}
        </p>
      ) : (
        <p className="deal-note">
          {g.manaus
            ? 'Aceitar custa 1 ponto de ação. O novo dono recebe a receita e assume a manutenção no fechamento deste ciclo.'
            : closed
            ? 'O novo dono paga o IPTU. Imóveis interditados só rendem aluguel após o reparo.'
            : give.tiles.length && want.tiles.length
              ? 'Os novos donos recebem os aluguéis e pagam o IPTU.'
              : (give.tiles.length ? name : 'Você') + ' passa a receber o aluguel e a pagar o IPTU.'}{' '}
          Seu saldo ficará em <b>{money(me.cash - give.cash + want.cash)}</b>. A troca é definitiva.
        </p>
      )}
      <div className="deal-actions">
        {decision ? (
          <>
            <button disabled={busy} onClick={() => setDecision(undefined)}>
              Voltar
            </button>
            <button
              className={decision === 'accept' ? 'deal-gold' : 'deal-primary'}
              disabled={busy || (decision === 'accept' && !!error)}
              onClick={() => move(response(decision))}
            >
              {confirm[decision]}
            </button>
          </>
        ) : incoming ? (
          <>
            <button disabled={busy} onClick={() => setDecision('decline')}>
              Recusar
            </button>
            <button className="deal-gold" disabled={busy || !!error} onClick={() => setDecision('accept')}>
              Aceitar troca
            </button>
          </>
        ) : (
          <button disabled={busy} onClick={() => setDecision('cancel')}>
            Cancelar proposta
          </button>
        )}
      </div>
    </article>
  )
}

function SideEditor({
  g,
  owner,
  label,
  side,
  change,
}: {
  g: Room
  owner: Player
  label: string
  side: DraftSide
  change: (side: DraftSide) => void
}) {
  const options = holdings(g, owner.id).filter((i) => !side.tiles.includes(i))
  return (
    <fieldset className="deal-editor">
      <legend>Você {label}</legend>
      <label className="deal-money">
        <span>
          Dinheiro (R$)<span className="deal-caption">Saldo de {money(owner.cash)}</span>
        </span>
        <input
          aria-label={'Dinheiro que você ' + label + ' em reais'}
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          value={side.cash}
          onChange={(e) => change({ ...side, cash: e.target.value })}
        />
      </label>
      {side.tiles.map((i) => (
        <div className="deal-property" key={i}>
          <span>
            <b>{propertyName(g, i)}</b>
            <span className="deal-caption">{condition(g, i)}</span>
          </span>
          <button
            type="button"
            aria-label={'Retirar ' + propertyName(g, i)}
            onClick={() => change({ ...side, tiles: side.tiles.filter((j) => j !== i) })}
          >
            <X aria-hidden="true" />
          </button>
        </div>
      ))}
      {options.length > 0 && side.tiles.length < 2 && (
        <select
          value=""
          aria-label={'Adicionar imóvel que você ' + label}
          onChange={(e) => change({ ...side, tiles: [...side.tiles, Number(e.target.value)] })}
        >
          <option value="" disabled>
            {side.tiles.length ? 'Adicionar outro imóvel' : 'Adicionar imóvel'}
          </option>
          {options.map((i) => (
            <option key={i} value={i} disabled={!!g.lots[i].mortgage}>
              {propertyName(g, i)} · {g.lots[i].mortgage ? 'Com hipoteca' : money(value(g, i))}
            </option>
          ))}
        </select>
      )}
    </fieldset>
  )
}

function Compose({
  g,
  id,
  busy,
  move,
  players,
  draft,
  update,
}: Props & {
  players: Player[]
  draft: Draft
  update: (draft: Draft) => void
}) {
  const [review, setReview] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const me = g.players.find((q) => q.id === id)!
  const other = players.find((q) => q.id === draft.to)
  const action: ProposalAction = {
    type: 'propose',
    to: draft.to,
    give: asSide(draft.give),
    want: asSide(draft.want),
  }
  const error = proposalError(g, id, action)
  useEffect(() => {
    if (review) heading.current?.focus()
  }, [review])
  if (g.proposalSent)
    return <p className="deal-note">Você já enviou uma proposta. Pode enviar outra {g.manaus ? 'no próximo ciclo' : 'na próxima rodada'}.</p>
  if (review && other)
    return (
      <>
        <h3 tabIndex={-1} ref={heading}>
          Revisar proposta para {playerName(g, other)}
        </h3>
        <Exchange g={g} give={action.give} want={action.want} />
        <p className="deal-note" role="status">
          {error ?? (
            <>
              Se {other.name} aceitar, seu saldo será de{' '}
              <b>{money(me.cash - action.give.cash + action.want.cash)}</b>. A proposta vale até o fim do
              próximo turno completo de {other.name} ou até a partida acabar.
            </>
          )}
        </p>
        <div className="deal-actions">
          <button disabled={busy} onClick={() => setReview(false)}>
            Editar
          </button>
          <button className="deal-primary" disabled={busy || !!error} onClick={() => move(action)}>
            {g.manaus ? 'Enviar proposta · 1 ação' : 'Enviar proposta'}
          </button>
        </div>
      </>
    )
  const unavailable = canOffer(g, id, draft.to)
  const hasLots = Object.values(g.lots).some((lot) => !lot.mortgage && [id, draft.to].includes(lot.owner))
  return (
    <form
      className="deal-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!error && !busy) setReview(true)
      }}
    >
      <label>
        Negociar com
        <select
          value={draft.to}
          onChange={(e) => {
            setReview(false)
            update(draftFor(g, e.target.value))
          }}
        >
          {!other && (
            <option value={draft.to} disabled>
              Escolha outro jogador
            </option>
          )}
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              {playerName(g, p)}
            </option>
          ))}
        </select>
      </label>
      {unavailable || !other || !hasLots ? (
        <p role="status" className="deal-note">
          {unavailable ?? 'Um de vocês precisa ter um imóvel sem hipoteca para negociar.'}
        </p>
      ) : (
        <>
          <SideEditor
            g={g}
            owner={me}
            label="entrega"
            side={draft.give}
            change={(give) => update({ ...draft, give })}
          />
          <SideEditor
            g={g}
            owner={other}
            label="recebe"
            side={draft.want}
            change={(want) => update({ ...draft, want })}
          />
          <p role="status" className="deal-note">
            {error ?? (g.manaus ? 'Enviar ou aceitar custa 1 ação. Você pode enviar uma proposta por ciclo.'
              : 'Você pode enviar uma proposta por rodada. Os bens ficam livres até o aceite.')}
          </p>
          <div className="deal-actions">
            <button type="submit" className="deal-primary" disabled={busy || !!error}>
              Revisar proposta
            </button>
          </div>
        </>
      )}
    </form>
  )
}

export function Proposals(props: Props) {
  const { g, id, busy, tile, onRead } = props
  const players = g.players.filter((p) => p.id !== id && !p.out)
  const received = (g.proposals ?? []).filter((p) => p.to === id)
  const sent = (g.proposals ?? []).filter((p) => p.from === id)
  const [tab, setTab] = useState<(typeof tabs)[number]>(
    tile !== undefined ? 'Nova' : received.length ? 'Recebidas' : sent.length ? 'Enviadas' : 'Nova',
  )
  const [draft, update] = useState(() => {
    const owner = tile === undefined ? undefined : g.lots[tile]?.owner
    const suggested = players.find((p) => holdings(g, p.id).some((i) => !g.lots[i].mortgage))
    return draftFor(g, owner ?? suggested?.id ?? players[0]?.id ?? '', tile)
  })
  const latest = Math.max(0, ...received.map((p) => p.id))
  useEffect(() => {
    if (tab !== 'Recebidas' || !latest || !onRead) return
    const markRead = () => {
      if (!document.hidden) onRead(latest)
    }
    markRead()
    document.addEventListener('visibilitychange', markRead)
    return () => document.removeEventListener('visibilitychange', markRead)
  }, [tab, latest, onRead])
  const list = tab === 'Recebidas' ? received : sent
  return (
    <div className="deals" aria-busy={busy}>
      <div className="deal-tabs" role="group" aria-label="Propostas">
        {tabs.map((name) => (
          <button key={name} aria-pressed={tab === name} disabled={busy} onClick={() => setTab(name)}>
            {name}
          </button>
        ))}
      </div>
      {tab === 'Nova' ? (
        <Compose {...props} players={players} draft={draft} update={update} />
      ) : list.length ? (
        list.map((p) => <Pending {...props} p={p} key={p.id} />)
      ) : (
        <p className="deal-note" role="status">
          {tab === 'Recebidas'
            ? 'Nenhuma proposta para você responder.'
            : 'Nenhuma proposta aguarda resposta.'}
        </p>
      )}
    </div>
  )
}
