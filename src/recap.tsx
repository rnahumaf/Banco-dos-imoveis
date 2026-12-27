import { useCallback, useEffect, useRef, useState } from 'react'
import {
  HOUR,
  board,
  festivalPlace,
  festivalReward,
  isCity,
  money,
  nextTaxRound,
  rentDue,
  taxDue,
  wonFestival,
  worth,
  type Room,
} from '../shared/game'
import { training } from './client'
import { gameKey } from './release'
import type { Panel, Show } from './common'
import { signedMoney } from './market'
import { cityEvent } from '../shared/manaus/business'
import { legacyRank } from '../shared/manaus/projects'
import { places } from '../shared/manaus/map'

type Reading = { sequence: number; round: number; turn: number; proposal: number }
type Journal = { key: string; seen?: Reading; opening: boolean }

export function received(g: Room, id: string) {
  return g.proposals?.filter((p) => p.to === id) ?? []
}

// O marcador não guarda o código de acesso, nomes, saldos nem o conteúdo das jogadas.
async function journal(code: string, id: string): Promise<Journal> {
  let key = ''
  try {
    const data = new TextEncoder().encode(id + '/' + code)
    const digest = await crypto.subtle.digest('SHA-256', data)
    key = gameKey('leitura:' + btoa(String.fromCharCode(...new Uint8Array(digest))))
    const saved = localStorage.getItem(key)
    if (saved) return { key, seen: JSON.parse(saved), opening: true }
  } catch {
    // Sem armazenamento, a referência continua sendo a última jogada registrada na sala.
  }
  return { key, opening: true }
}

export function useReturn(g: Room | null, id: string, panel: Panel | null, show: Show) {
  const code = g?.code
  const book = useRef<Journal | null>(null)
  const [ready, setReady] = useState(false)
  const [read, markRead] = useState(0)
  const onRead = useCallback((number: number) => markRead((current) => Math.max(current, number)), [])
  useEffect(() => {
    setReady(false)
    markRead(0)
    book.current = null
    if (!code || !id || code === training) return
    let active = true
    void journal(code, id).then((value) => {
      if (!active) return
      book.current = value
      onRead(value.seen?.proposal ?? 0)
      setReady(true)
    })
    let hiddenAt = 0
    const visibility = () => {
      if (document.hidden) hiddenAt = Date.now()
      else if (hiddenAt && Date.now() - hiddenAt >= HOUR && book.current) book.current.opening = true
    }
    document.addEventListener('visibilitychange', visibility)
    return () => {
      active = false
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [code, id, onRead])
  useEffect(() => {
    const entry = book.current
    if (!ready || !entry || !g || document.hidden) return
    const { seen } = entry
    const sequence = g.logSeq ?? g.log.length
    const proposal = Math.max(seen?.proposal ?? 0, read)
    const progressed = seen
      ? sequence > seen.sequence &&
        (g.round !== seen.round || g.turn !== seen.turn || g.status === 'finished')
      : g.lastTurn
        ? sequence > g.lastTurn.logSeq
        : g.round > 1
    const canRead = g.manaus || (g.stage !== 'challenge' && g.stage !== 'explore' &&
      (g.players[g.turn].id !== id || g.stage === 'roll'))
    if (entry.opening && !panel && progressed &&
        (g.status === 'finished' || (g.status === 'playing' && canRead)))
      show('recap')
    entry.opening = false
    const { round, turn } = g
    if (
      seen &&
      seen.sequence === sequence &&
      seen.proposal === proposal &&
      seen.turn === turn &&
      seen.round === round
    )
      return
    entry.seen = { sequence, round, turn, proposal }
    if (entry.key) {
      try {
        localStorage.setItem(entry.key, JSON.stringify(entry.seen))
      } catch {
        entry.key = ''
      }
    }
  }, [ready, g, id, panel, read])
  const unread = g ? received(g, id).filter((p) => p.id > read).length : 0
  return { unread, onRead }
}

export function Recap({ g, id, show }: { g: Room; id: string; show: Show }) {
  const me = g.players.find((p) => p.id === id)!
  const mine = g.players[g.turn].id === id
  const ended = g.status === 'finished'
  const pending = received(g, id).length
  const previous = g.lastTurn
  const count = Math.max(0, (g.logSeq ?? g.log.length) - (previous?.logSeq ?? 0))
  const entries = g.log.slice(0, count)
  const last = g.market?.last.find((result) => result.owner === id)
  const nextTax = nextTaxRound(g, me)
  const taxes = g.manaus ? 0 : taxDue(g, me)
  const journal = g.manaus?.journals[id]
  const due = mine && g.stage === 'rent' ? rentDue(g, me) : 0
  const turn = ended ? 'Fim de partida' : mine ? 'Sua vez' : 'Vez de ' + g.players[g.turn].name
  return (
    <section className="recap">
      <p className="guide-caption">
        {g.manaus ? 'Ciclo ' + g.round : 'Rodada ' + g.round + ' de ' + g.rounds} · {turn}
      </p>
      <div className="recap-totals">
        <div>
          Saldo
          <b>{previous ? signedMoney(me.cash - previous.cash) : money(me.cash)}</b>
        </div>
        <div>
          Patrimônio
          <b>{previous ? signedMoney(worth(g, me) - previous.worth) : money(worth(g, me))}</b>
        </div>
        <div>
          Propostas
          <b>{pending}</b>
        </div>
      </div>
      <p>
        {previous
          ? (g.manaus ? 'Variações desde sua jogada no ciclo ' : 'Variações desde sua jogada na rodada ') +
            previous.round +
            '. Saldo atual de ' +
            money(me.cash) +
            '.'
          : 'Valores atuais. A comparação começa quando você concluir um turno.'}
      </p>
      {last && g.market && (!previous || g.market.closed >= previous.round) && (
        <p className="recap-item">
          Na rodada {g.market.closed}, seus imóveis renderam {money(last.income)}
          {last.appreciation
            ? (last.appreciation > 0 ? ' e ganharam ' : ' e perderam ') +
              money(Math.abs(last.appreciation)) +
              ' em valor.'
            : ' e mantiveram o valor.'}
        </p>
      )}
      {!ended && journal && (
        <div className="guide-detail">
          <p>{places[me.pos].name} · Legado {legacyRank(g, id)}/4 · Reputação {journal.reputation}</p>
          <p>{cityEvent(g.round).name}. {cityEvent(g.round).detail}</p>
          {journal.contract && (
            <p>Chegue a {places[journal.contract.target].name} até o ciclo {journal.contract.due} para receber {money(journal.contract.reward)}.</p>
          )}
        </div>
      )}
      {!g.manaus && !ended && !me.out && (
        <div className="guide-detail">
          {!!due && (
            <p>
              Aluguel em {board[me.pos].name} · {money(due)}.
            </p>
          )}
          {!!me.debt && <p>Dívidas de {money(me.debt)} serão descontadas dos bônus de volta.</p>}
          {nextTax <= g.rounds && taxes > 0 && (
            <p>
              IPTU estimado em {money(taxes)} na rodada {nextTax}.
            </p>
          )}
          <p>
            Festival {festivalPlace(g)} · Aluguel +25%.
            {!isCity(g) && !wonFestival(me, g.round) && ' A primeira visita rende ' + money(festivalReward) + '.'}
          </p>
        </div>
      )}
      {entries.length ? (
        <>
          {entries.slice(0, 2).map((text, i) => (
            <p className="recap-item" key={i}>
              {text}
            </p>
          ))}
          {entries.length > 2 && (
            <details>
              <summary>
                {entries.length === 3
                  ? 'Ver mais um registro'
                  : 'Ver mais ' + (entries.length - 2) + ' registros'}
              </summary>
              {entries.slice(2).map((text, i) => (
                <p className="recap-item" key={i}>
                  {text}
                </p>
              ))}
            </details>
          )}
          {count > entries.length && <p>O histórico mostra os {entries.length} registros mais recentes.</p>}
        </>
      ) : (
        <p className="recap-item">Nenhuma nova jogada.</p>
      )}
      <div className="guide-actions">
        {pending > 0 && (
          <button onClick={() => show('proposals')}>
            {pending === 1 ? 'Ver proposta' : 'Ver propostas'}
          </button>
        )}
        <button onClick={() => show(null)}>{ended ? 'Ver resultado' : 'Explorar'}</button>
      </div>
    </section>
  )
}
