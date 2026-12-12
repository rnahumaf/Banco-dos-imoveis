import { useEffect, useState } from 'react'
import {
  Building2,
  ChevronRight,
  Clock3,
  Dices,
  Gavel,
  History,
  HousePlus,
  Info,
  ListOrdered,
  Minus,
  Plus,
  RotateCcw,
  Settings2,
  Trophy,
  UserPlus,
  UserRoundMinus,
  Wallet,
} from 'lucide-react'
import {
  board,
  cost,
  districts,
  holdings,
  money,
  ranking,
  rent,
  worth,
  type Action,
  type Player,
  type Room,
} from '../shared/game'
import { ruleText } from '../shared/api'
import { Board } from './board'
import { Avatar } from './social'
import { Modal, type Show } from './common'
import { training } from './client'

function Clock({ end }: { end: number }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const minutes = Math.ceil((end - now) / 60000)
  const label =
    minutes > 1440
      ? Math.floor(minutes / 1440) + 'd ' + Math.floor((minutes % 1440) / 60) + 'h'
      : minutes > 60
        ? Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'min'
        : minutes > 0
          ? minutes + ' min'
          : 'Atualizando…'
  return (
    <span className="clock" title={new Date(end).toLocaleString('pt-BR')}>
      <Clock3 />
      {label}
    </span>
  )
}
type MatchProps = {
  g: Room
  id: string
  show: Show
  kick: (p: Player) => void
  move: (action: Action) => void
  busy: boolean
  rematch: () => void
  panel: string | null
}
export function Match({ g, id, show, kick, move, busy, rematch, panel }: MatchProps) {
  const [tab, setTab] = useState(0)
  const [zoom, setZoom] = useState(false)
  const [tile, setTile] = useState<number | null>(null)
  const demo = g.code === training,
    finished = g.status === 'finished'
  const player = g.players[g.turn],
    me = g.players.find((p) => p.id === id)!
  const mine = player.id === id && !finished,
    buying = g.stage === 'buy'
  const target = board[player.pos],
    list = ranking(g),
    assets = holdings(g, id)
  const canImprove = mine && !buying && !g.improved
  const info = tile === null ? null : board[tile]
  const owner = tile === null ? undefined : g.players.find((p) => p.id === g.lots[tile]?.owner)
  const winner = list[0]
  const pick = (i: number) => {
    setTile(i)
    show(null)
  }
  const modalClose = () => {
    setTile(null)
    show(null)
  }
  const turn = mine ? 'Sua vez' : 'Vez de ' + player.name
  return (
    <main className="match">
      <div className="table">
        <div className="spread game-title">
          <div>
            <small>
              {demo ? 'Treino local' : 'Sala privada'} · Rodada {g.round}/{g.rounds}
            </small>
            <h2>{g.name}</h2>
          </div>
          <button
            className="icon glass"
            aria-label={zoom ? 'Reduzir tabuleiro' : 'Ampliar tabuleiro'}
            onClick={() => setZoom(!zoom)}
          >
            {zoom ? <Minus /> : <Plus />}
          </button>
        </div>
        <div className={'stage' + (zoom ? ' zoom' : '')}>
          <Board g={g} select={pick} />
        </div>
        <div className="event" aria-live="polite">
          <Info />
          <span>{g.log[0]}</span>
        </div>
      </div>
      <aside className="card game-panel">
        <div className="stack turn">
          {finished ? (
            <>
              <small>Fim de partida</small>
              <h2>
                <Trophy />
                {winner.id === id ? 'Você venceu!' : winner.name + ' venceu!'}
              </h2>
              <p>{money(worth(g, winner))} em patrimônio</p>
              <button className="gold" onClick={rematch}>
                {demo ? <RotateCcw /> : <UserPlus />}
                {demo ? 'Treinar de novo' : 'Jogar novamente'}
              </button>
            </>
          ) : (
            <>
              <div className="spread">
                <h2>{turn}</h2>
                {!demo && g.deadline && <Clock end={g.deadline} />}
              </div>
              {buying ? (
                <div className="offering" style={{ borderLeftColor: districts[target.group] }}>
                  <small>{target.city}</small>
                  <h3>{target.name}</h3>
                  <p>
                    {money(target.price)} · Aluguel de {money(rent(g, player.pos))}
                  </p>
                </div>
              ) : (
                <p>
                  {mine
                    ? canImprove && assets.length
                      ? 'Você pode melhorar um imóvel antes da jogada.'
                      : 'Lance os dados para avançar no tabuleiro.'
                    : demo
                      ? 'O computador está jogando…'
                      : 'A partida continua quando ' + player.name + ' jogar ou o prazo acabar.'}
                </p>
              )}
              {mine &&
                (!buying ? (
                  <button className="gold roll" onClick={() => move({ type: 'roll' })} disabled={busy}>
                    <Dices />
                    Lançar dados
                  </button>
                ) : (
                  <div className="split">
                    <button className="gold" disabled={busy} onClick={() => move({ type: 'buy' })}>
                      <Building2 />
                      Comprar
                    </button>
                    <button className="ivory" disabled={busy} onClick={() => move({ type: 'pass' })}>
                      <Gavel />
                      Leiloar
                    </button>
                  </div>
                ))}
            </>
          )}
        </div>
        <div className="spread wallet">
          <span>
            <Wallet />
            {money(me.cash)}
          </span>
          <button className="text" onClick={() => show('assets')}>
            <Building2 />
            Imóveis ({assets.length})<ChevronRight />
          </button>
        </div>
        {!finished && (
          <button className="rule" onClick={() => show('rules')}>
            <Settings2 />
            <span>
              Regras automáticas
              <small>
                {ruleText(g.settings)} · Reserva de {money(g.settings.reserve)}
              </small>
            </span>
            <ChevronRight />
          </button>
        )}
        <div className="tabs">
          <button aria-pressed={!tab} onClick={() => setTab(0)}>
            <ListOrdered />
            Jogadores
          </button>
          <button aria-pressed={!!tab} onClick={() => setTab(1)}>
            <History />
            Jogadas
          </button>
        </div>
        {tab === 0 ? (
          <div className="ranking">
            {(finished ? list : g.players).map((p) => (
              <div key={p.id} className={'row' + (p.id === player.id && !finished ? ' on' : '')}>
                <Avatar p={p} />
                <div>
                  <b>
                    {p.name}
                    {p.id === id && !demo ? ' (você)' : ''}
                  </b>
                  <p>
                    {p.out
                      ? 'Fora da disputa'
                      : finished
                        ? 'Patrimônio'
                        : holdings(g, p.id).length === 1
                          ? '1 imóvel'
                          : holdings(g, p.id).length + ' imóveis'}
                  </p>
                </div>
                <strong>{money(finished ? worth(g, p) : p.cash)}</strong>
                {!demo && !finished && id === g.admin && p.id !== id && (
                  <button className="icon quiet" aria-label={'Remover ' + p.name} onClick={() => kick(p)}>
                    <UserRoundMinus />
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <ol className="history">
            {g.log.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ol>
        )}
      </aside>
      {panel === 'assets' && (
        <Modal close={modalClose} title="Meus imóveis">
          <div className="stack">
            <p>
              Patrimônio total de {money(worth(g, me))}, incluindo o saldo de {money(me.cash)}.
            </p>
            {assets.length ? (
              <>
                {!finished && (
                  <p>
                    {canImprove
                      ? 'Escolha um imóvel para melhorar.'
                      : 'Você pode fazer uma melhoria por turno, antes de lançar os dados.'}
                  </p>
                )}
                {assets.map((i) => (
                  <button className="row jump" key={i} onClick={() => pick(i)}>
                    <Building2 color={districts[board[i].group]} />
                    <div>
                      <b>{board[i].name}</b>
                      <p>
                        Nível {g.lots[i].level + 1} · Aluguel de {money(rent(g, i))}
                      </p>
                    </div>
                    <ChevronRight />
                  </button>
                ))}
              </>
            ) : (
              <p>Você ainda não comprou imóveis.</p>
            )}
          </div>
        </Modal>
      )}
      {info && tile !== null && (
        <Modal title={info.name} close={modalClose}>
          <div className="stack">
            <small>
              {info.city} · Casa {tile + 1}
            </small>
            {info.kind === 'property' ? (
              <>
                <div className="spread">
                  <span>Preço do imóvel</span>
                  <b>{money(info.price)}</b>
                </div>
                <div className="spread">
                  <span>Aluguel</span>
                  <b>{money(rent(g, tile))}</b>
                </div>
                <div className="spread">
                  <span>Proprietário</span>
                  <b>{owner ? owner.name + ' · Nível ' + (g.lots[tile].level + 1) : 'Disponível'}</b>
                </div>
                <p>
                  Compre também {board.find((t, i) => i !== tile && t.group === info.group)?.name} para
                  aumentar os aluguéis do par em 50%.
                </p>
                {owner?.id === id && !finished && g.lots[tile].level < 2 && (
                  <>
                    <button
                      className="green"
                      disabled={!canImprove || busy || me.cash < cost(tile)}
                      onClick={() => {
                        move({ type: 'improve', tile })
                        modalClose()
                      }}
                    >
                      <HousePlus />
                      Melhorar por {money(cost(tile))}
                    </button>
                    {!canImprove && <p>Uma melhoria por turno, antes de lançar os dados.</p>}
                  </>
                )}
              </>
            ) : (
              <p>
                {
                  {
                    start: 'Ganhe R$ 300 a cada volta pelo Brasil.',
                    event: 'Sorteie uma notícia. Você pode receber um prêmio ou ter uma despesa inesperada.',
                    bonus: 'Receba R$ 150 pela temporada de festas.',
                    tax: 'Pague R$ 100 de taxa municipal.',
                  }[info.kind]
                }
              </p>
            )}
          </div>
        </Modal>
      )}
    </main>
  )
}
