import { useEffect, useRef, useState } from 'react'
import { Clock3, Music2, Calculator, Trophy, X, Flame, TicketCheck } from 'lucide-react'
import type { Action, Room } from '../shared/game'
import { money } from '../shared/game'
import { prize, activityNames, solves, type Race, type Report } from '../shared/neighborhood'
import { Modal } from './common'
import { chime, playNote } from './audio'

type Props = { race: Race; busy: boolean; move: (a: Action) => void; g: Room; id: string }
export function Challenge({ g, id, race, busy, move }: Props) {
  const [offset] = useState(() => (race.serverTime ? race.serverTime - Date.now() : 0))
  const [clock, setClock] = useState(() => Date.now() + offset)
  const [answer, select] = useState<number[]>([])
  const [wrong, error] = useState(false)
  const [watch, setWatch] = useState(false)
  const sending = useRef(false)
  const isSum = race.kind === 'sums'
  const left = Math.ceil((race.ends - clock) / 1000)
  const wait = Math.ceil((race.starts - clock) / 1000)
  const host = g.players.find((q) => q.id === race.host)
  const active = g.players.some((p) => p.id === id && !p.out)
  const playing = left > 0 && wait <= 0 && active
  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now() + offset), 90)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!busy && race.botTime && clock >= race.botTime && !sending.current) {
      sending.current = true
      move({ type: 'raceEnd' })
    }
  }, [clock, busy, race.botTime, move])
  function choose(index: number) {
    if (!playing || busy || Date.now() + offset >= race.ends) return
    const values = answer.includes(index) ? answer.filter((i) => i !== index) : [...answer, index]
    error(false)
    if (!isSum && race.board[index] !== values.length) {
      chime('loss')
      error(true)
      select([])
      return
    }
    if (isSum) chime('click')
    else playNote(race.board[index])
    if (solves(race, values)) {
      select([])
      move({ type: 'solve', roundId: race.id, answer: values })
    } else if (isSum && values.length === 3) {
      chime('loss')
      error(true)
      select([])
    } else select(values)
  }
  const title = activityNames[race.kind]
  if (watch)
    return (
      <button className="watch-race green" onClick={() => setWatch(false)}>
        <Clock3 />
        {title} · {Math.max(0, left)} s
      </button>
    )
  return (
    <Modal title={title} close={() => setWatch(true)}>
      <div className="stack puzzle">
        <p>{host?.name} abriu a disputa. Qualquer jogador ativo pode resolver, mesmo fora da vez.</p>
        <strong>
          <Trophy /> A primeira solução ganha {money(prize)}
        </strong>
        {wait > 0 ? (
          <div className="countdown">Começa em {wait} s</div>
        ) : left <= 0 ? (
          <p>Tempo esgotado. Conferindo o resultado…</p>
        ) : (
          <>
            <div className="spread">
              <b>{isSum ? 'Some ' + race.target + ' com 3 peças' : 'Toque nas notas de 1 a 6'}</b>
              <span className="clock">
                <Clock3 />
                {left} s
              </span>
            </div>
            <progress
              aria-label="Tempo restante"
              value={Math.max(0, race.ends - clock)}
              max={race.ends - race.starts}
            />
            <div className="puzzle-grid">
              {race.board.map((n, i) => (
                <button
                  key={i}
                  className={answer.includes(i) ? 'green' : 'gold'}
                  aria-pressed={answer.includes(i)}
                  aria-label={String(n)}
                  disabled={busy || !active || (!isSum && answer.includes(i))}
                  onClick={() => choose(i)}
                >
                  {isSum ? <Calculator /> : <Music2 />}
                  {n}
                </button>
              ))}
            </div>
            <p role="status">
              {!active
                ? 'Você está assistindo.'
                : wrong
                  ? 'Ainda não. Tente de novo.'
                  : isSum
                    ? 'Soma atual · ' + answer.reduce((s, i) => s + race.board[i], 0)
                    : 'Próxima nota · ' + (answer.length + 1)}
            </p>
          </>
        )}
        <button className="ivory" onClick={() => setWatch(true)}>
          <X />
          Só assistir
        </button>
      </div>
    </Modal>
  )
}

export function Receipt({ result, close }: { result: Report; close: () => void }) {
  const Icon = result.fire
    ? Flame
    : result.title.includes('Desafio') || result.title.includes('Soma')
      ? Trophy
      : TicketCheck
  return (
    <Modal title={result.title} close={close}>
      <div className={'stack result' + (result.fire ? ' fire' : '')}>
        <Icon aria-hidden="true" />
        <p>{result.detail}</p>
        <button className="green" onClick={close}>
          Continuar
        </button>
      </div>
    </Modal>
  )
}
