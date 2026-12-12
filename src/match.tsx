import { useEffect, useState, useRef } from 'react'
import {
  Building2,
  ChevronRight,
  Clock3,
  Dices,
  Gavel,
  History,
  HousePlus,
  MapPin,
  X,
  Signpost,
  ListOrdered,
  RotateCcw,
  Settings2,
  Trophy,
  UserPlus,
  UserRoundMinus,
  Wallet,
} from 'lucide-react'
import {
  board,
  colors,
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
import { Board, type MapHandle } from './board'
import type { Cue } from './world/engine'
import { animals, themes } from './world/layout'
import { journeys, options, type Way, type Route } from '../shared/routes'
import './map.css'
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
  cue: Cue
  onCue: (cue: Cue) => void
}
export function Match({ g, id, show, kick, move, busy, rematch, panel, cue, onCue }: MatchProps) {
  const [tab, setTab] = useState(0)
  const controls = useRef<MapHandle | null>(null)
  const [atlas, setAtlas] = useState(false)
  const [hover, setHover] = useState<Way>()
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
  const canImprove = mine && g.stage === 'roll' && !g.improved && !cue
  const routes = g.stage === 'route' && g.last ? options(g.last) : []
  const inspectedRoute = routes.find((route) => route.end === tile)
  function choose(way: Way) {
    setTile(null)
    setHover(undefined)
    move({ type: 'route', way })
  }
  function destination(route: Route) {
    const journey = journeys[route.end]
    const dest = journey?.to ?? route.end
    const lot = g.lots[dest]
    if (journey) return 'Viagem · ' + board[dest].name
    if (lot) return lot.owner === player.id ? 'Seu imóvel' : 'Aluguel de ' + money(rent(g, dest))
    if (board[dest].price) return 'Disponível · ' + money(board[dest].price)
    return (
      {
        0: 'Complete uma volta',
        6: 'Bônus de R$ 150',
        12: 'Taxa de R$ 100',
        18: 'Bônus de R$ 150',
        28: 'Ganhe ou perca dinheiro',
        34: 'Melhoria ou prêmio',
      } as Record<number, string>
    )[dest]
  }
  useEffect(() => {
    setTile(null)
    setHover(undefined)
  }, [g.last?.n, g.stage])
  const info = tile === null ? null : board[tile]
  const owner = tile === null ? undefined : g.players.find((p) => p.id === g.lots[tile]?.owner)
  const winner = list[0]
  const pick = (i: number) => {
    setTile(i)
    setAtlas(false)
    controls.current?.command('player', i)
    show(null)
  }
  const modalClose = () => {
    setTile(null)
    setAtlas(false)
    show(null)
  }
  const turn = mine ? 'Sua vez' : 'Vez de ' + player.name
  return (
    <main className="match">
      <Board
        g={g}
        id={id}
        select={pick}
        controls={controls}
        cue={cue}
        onCue={onCue}
        hover={hover}
        close={() => setTile(null)}
        list={() => setAtlas(true)}
        inspect={
          info &&
          tile !== null && (
            <section className="inspect" role="dialog" aria-label={info.name}>
              <header className="spread">
                <div>
                  <small>
                    {info.city} · Casa {tile + 1}
                  </small>
                  <h3>{info.name}</h3>
                </div>
                <button className="icon quiet" onClick={modalClose} aria-label="Fechar">
                  <X />
                </button>
              </header>
              {info.kind === 'property' ? (
                <>
                  <p>
                    Preço <b>{money(info.price)}</b> · Aluguel <b>{money(rent(g, tile))}</b>
                  </p>
                  <p>
                    {owner ? owner.name + ' · Nível ' + (g.lots[tile].level + 1) : 'Disponível'} · Par com{' '}
                    {board.find((t, i) => i !== tile && t.group === info.group)?.name}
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
                <p>{journeys[tile]?.story ?? themes[tile]}</p>
              )}
              {inspectedRoute && mine && !cue && (
                <button className="green" disabled={busy} onClick={() => choose(inspectedRoute.way)}>
                  <Signpost />
                  Seguir por {inspectedRoute.name}
                </button>
              )}
            </section>
          )
        }
      />
      <aside className="card game-panel">
        <div className="stack turn">
          {cue ? (
            <div className="action-progress" aria-live="polite">
              <Dices />
              <div>
                <small>{g.players.find((p) => p.id === g.last?.id)?.name}</small>
                <h2>
                  {cue === 'dice'
                    ? 'Rolando os dados…'
                    : cue === 'walk'
                      ? 'A caminho…'
                      : g.last?.event?.title}
                </h2>
                {cue !== 'dice' && g.last && <p>{g.last.dice.join(' + ')} nos dados</p>}
              </div>
            </div>
          ) : finished ? (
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
              {routes.length && g.last ? (
                <div className="route-picker">
                  <strong>
                    <Signpost />
                    {g.last.dice.join(' + ')} nos dados ·{' '}
                    {mine ? 'Escolha o caminho' : 'Escolhendo o caminho'}
                  </strong>
                  {routes.map((route) => (
                    <button
                      className={'path-' + route.way}
                      key={route.way}
                      disabled={!mine || busy}
                      onPointerEnter={() => setHover(route.way)}
                      onPointerLeave={() => setHover(undefined)}
                      onFocus={() => setHover(route.way)}
                      onBlur={() => setHover(undefined)}
                      onClick={() => choose(route.way)}
                    >
                      <b>{route.way ? 'B' : 'A'}</b>
                      <span>
                        <small>{route.name}</small>
                        {board[route.end].name}
                        <em>{destination(route)}</em>
                      </span>
                      <ChevronRight />
                    </button>
                  ))}
                </div>
              ) : buying ? (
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
                !routes.length &&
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
        <div className="news" aria-live="polite">
          <MapPin />
          <span>{cue ? 'Acompanhe a jogada no mapa.' : g.log[0]}</span>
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
                <button
                  className="find-player"
                  title={'Encontrar ' + p.name}
                  onClick={() => {
                    setTile(null)
                    controls.current?.command('player', p.pos)
                    window.scrollTo({ top: 0, behavior: 'instant' })
                  }}
                  disabled={p.out}
                >
                  <b
                    aria-hidden="true"
                    className="avatar portrait"
                    style={{ backgroundColor: colors[p.color] }}
                  >
                    <span style={{ backgroundImage: 'var(--portrait-' + p.color + ')' }} />
                  </b>
                  <span>
                    <b>
                      {p.name}
                      {p.id === id && !demo ? ' (você)' : ''}
                    </b>
                    <em>
                      {p.out
                        ? 'Fora da disputa'
                        : finished
                          ? 'Patrimônio'
                          : animals[p.color] +
                            ' · ' +
                            (holdings(g, p.id).length === 1
                              ? '1 imóvel'
                              : holdings(g, p.id).length + ' imóveis')}
                    </em>
                  </span>
                </button>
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
      {atlas && (
        <Modal title="Casas do mapa" close={modalClose}>
          <div className="map-list">
            {board.map((t, i) => (
              <button className="jump row" key={i} onClick={() => pick(i)}>
                <b style={{ backgroundColor: districts[t.group] ?? '#145765' }}>{i + 1}</b>
                <div>
                  {t.name}
                  <p>
                    {t.price
                      ? t.city + ' · ' + money(t.price)
                      : journeys[i]
                        ? 'Viagem para ' + board[journeys[i].to].short
                        : 'Evento'}
                  </p>
                </div>
                <ChevronRight />
              </button>
            ))}
          </div>
        </Modal>
      )}
    </main>
  )
}
