import { useEffect, useState, useRef } from 'react'
import {
  Building2,
  KeyRound,
  ChevronRight,
  Clock3,
  Dices,
  History,
  MapPin,
  X,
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
  tax,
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
import { Decision, EconomyBar, Portfolio, PropertyOps } from './economy'
import { Attraction } from './attraction'
import { Ownership, Rating } from './rating'
import { journeys, totalSteps, type Way } from '../shared/routes'
import './map.css'
import { Modal, type Show } from './common'
import { training } from './client'
import { Key, Seal } from './seal'
import { places } from './places'
import { topOfApp } from './viewport'
import { soundtrack } from './audio'
import { Street, Mission } from './street'
import { Receipt, Challenge } from './challenge'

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
  exit: () => void
  panel: string | null
  cue: Cue
  onCue: (cue: Cue) => void
}
export function Match({ g, id, show, kick, move, busy, rematch, panel, cue, onCue, exit }: MatchProps) {
  const [tab, setTab] = useState(0)
  const controls = useRef<MapHandle | null>(null)
  const [atlas, setAtlas] = useState(false)
  const [hover, setHover] = useState<Way>()
  const [tile, setTile] = useState<number | null>(null)
  const demo = g.code === training,
    finished = g.status === 'finished'
  const player = g.players[g.turn],
    me = g.players.find((p) => p.id === id)!
  const mine = player.id === id && !finished
  useEffect(() => () => soundtrack(null), [])
  const list = ranking(g),
    assets = holdings(g, id)
  const canImprove = mine && g.stage === 'roll' && !g.improved && !cue
  const [overview, mapView] = useState(false)
  const [perspective, changeView] = useState<import('./board').Perspective>('third')
  const [near, proximity] = useState(true)
  const [received, acknowledge] = useState(g.report?.turn)
  const streetAllowed = mine && (g.stage === 'roll' || g.stage === 'explore')
  const street = streetAllowed && !overview && (!cue || g.stage === 'explore')
  useEffect(() => {
    mapView(false)
    if (mine && g.stage === 'roll') changeView('third')
  }, [g.stage, g.turn, mine])
  const go = (index: number) => {
    if (controls.current) controls.current.go(index)
    else move({ type: 'step', index })
  }
  const turnPanel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (turnPanel.current) turnPanel.current.scrollTop = 0
  }, [g.stage, g.turn, g.last?.path?.length])
  useEffect(() => {
    setTile(null)
    setHover(undefined)
  }, [g.last?.n, g.last?.path?.length, g.stage])
  const info = tile === null ? null : board[tile]
  const owner = tile === null ? undefined : g.players.find((p) => p.id === g.lots[tile]?.owner)
  const winner = list[0]
  const pick = (i: number) => {
    mapView(true)
    setTile(i)
    topOfApp()
    setAtlas(false)
    controls.current?.command(board[i].price ? 'property' : 'player', i)
    show(null)
  }
  const modalClose = () => {
    setTile(null)
    setAtlas(false)
    show(null)
  }
  const turn = mine ? 'Sua vez' : 'Vez de ' + player.name
  return (
    <main className={'match' + (street ? ' street-mode' : '')}>
      {street && !cue && (
        <Street
          {...{ g, busy, move, show, exit, panel, near, perspective, changeView, go }}
          center={() => controls.current?.command('fit')}
          map={() => mapView(true)}
        />
      )}
      {g.stage === 'challenge' && g.race && !g.race.closed && (
        <Challenge key={g.race.id} race={g.race} {...{ id, g, busy, move }} />
      )}
      {g.report &&
        (!g.report.personal || g.report.personal === id) &&
        received !== g.report.turn &&
        g.stage !== 'challenge' &&
        !cue &&
        !panel && <Receipt result={g.report} close={() => acknowledge(g.report!.turn)} />}

      <Board
        {...{ perspective, changeView, busy, proximity }}
        immersive={street}
        arrive={(index) => move({ type: 'step', index })}
        g={g}
        id={id}
        select={pick}
        controls={controls}
        cue={cue}
        onCue={onCue}
        hover={hover}
        choose={mine && !busy ? (way) => move({ type: 'route', way }) : undefined}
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
                  <h3 className="offer-title">
                    <Seal index={tile} />
                    {info.name}
                  </h3>
                </div>
                <button className="icon quiet" onClick={modalClose} aria-label="Fechar">
                  <X />
                </button>
              </header>
              <p>
                <b>{places[tile].name}</b> ·{' '}
                {info.kind === 'property' ? places[tile].info : (journeys[tile]?.story ?? themes[tile])}
              </p>
              {g.players.some((p) => !p.out && p.pos === tile) && (
                <p className="visitors">
                  Na casa
                  {g.players
                    .filter((p) => !p.out && p.pos === tile)
                    .map((p) => (
                      <span key={p.id}>
                        <b className="pin-id">{p.color + 1}</b>
                        {p.name}
                      </span>
                    ))}
                </p>
              )}
              {info.kind === 'property' ? (
                <>
                  <p>
                    Preço <b>{money(info.price)}</b> · Aluguel <b>{money(rent(g, tile))}</b>
                  </p>
                  <p>IPTU {money(tax(g, tile))} a cada 2 rodadas</p>
                  <p>
                    {owner ? (
                      <>
                        Proprietário <Ownership owner={owner} lot={g.lots[tile]} />
                      </>
                    ) : (
                      'À venda'
                    )}
                  </p>
                  <Attraction
                    tile={tile}
                    level={owner ? Math.min(2, g.lots[tile].level + 1) : 0}
                    complete={g.lots[tile]?.level === 2}
                  />
                  {owner?.id === id &&
                    !finished &&
                    (canImprove || (mine && g.stage === 'manage' && tile === me.pos && !cue) ? (
                      <PropertyOps
                        g={g}
                        busy={busy}
                        move={(a) => {
                          move(a)
                          modalClose()
                        }}
                        tile={tile}
                      />
                    ) : (
                      <p>Administre o imóvel antes de lançar os dados ou ao visitá-lo.</p>
                    ))}
                </>
              ) : null}
            </section>
          )
        }
      />
      <aside ref={turnPanel} className="card game-panel">
        <div className="stack turn">
          {cue && typeof cue === 'object' && g.lots[cue.tile] ? (
            <div className="deed-reveal" role="status">
              <small>
                <KeyRound />
                {cue.title}
              </small>
              <h2>{board[cue.tile].name}</h2>
              <Ownership
                owner={g.players.find((p) => p.id === g.lots[cue.tile].owner)!}
                lot={g.lots[cue.tile]}
              />
              <p>
                Aluguel <b>{money(rent(g, cue.tile))}</b>
              </p>
              {cue.special && (
                <Attraction tile={cue.tile} level={cue.special.level} result={cue.special.detail} />
              )}
            </div>
          ) : cue ? (
            <div className="action-progress" aria-live="polite">
              <Dices />
              <div>
                <small>{g.players.find((p) => p.id === g.last?.id)?.name}</small>
                <h2>
                  {cue === 'dice'
                    ? g.last?.dice.length === 1
                      ? 'Rolando o dado…'
                      : 'Rolando os dados…'
                    : cue === 'walk'
                      ? 'A caminho…'
                      : g.last?.event?.title}
                </h2>
                {cue !== 'dice' && g.last && (
                  <p>
                    {g.last.dice.join(' + ')} {g.last.dice.length === 1 ? 'no dado' : 'nos dados'}
                    {g.last.modifier && (
                      <>
                        {' '}
                        · {g.last.modifier} · {totalSteps(g.last)}{' '}
                        {totalSteps(g.last) === 1 ? 'passo' : 'passos'}
                      </>
                    )}
                  </p>
                )}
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
              {g.stage !== 'roll' && g.last?.modifier && (
                <p className="roll-result">
                  {g.last.modifier} · {g.last.dice.join(' + ')}{' '}
                  {g.last.dice.length === 1 ? 'no dado' : 'nos dados'} → {totalSteps(g.last)}{' '}
                  {totalSteps(g.last) === 1 ? 'passo' : 'passos'}
                </p>
              )}
              {streetAllowed && overview && (
                <button
                  className="green"
                  onClick={() => {
                    modalClose()
                    controls.current?.command('fit')
                    mapView(false)
                  }}
                >
                  <MapPin />
                  Fechar painel
                </button>
              )}
              {g.stage === 'explore' ? (
                <p>
                  {player.name} explora {board[player.pos].name}. {g.walk?.tiles.length} casas liberadas.
                </p>
              ) : g.stage === 'challenge' ? (
                <p>Desafio em andamento na praça.</p>
              ) : (
                <Decision {...{ g, move, busy, mine, demo }} preview={setHover} />
              )}
            </>
          )}
        </div>
        <div className="news" aria-live="polite">
          <MapPin />
          <span>
            {cue
              ? typeof cue === 'object' && cue.special
                ? g.players.find((p) => p.id === cue.special?.owner)?.name +
                  ' ativou a atração de ' +
                  board[cue.tile].name +
                  '.'
                : 'Acompanhe a jogada no mapa.'
              : g.log[0]}
            {!cue && g.last?.prize && !g.log[0].includes('visitou o festival') && (
              <b className="earned">
                Festival · {g.players.find((p) => p.id === g.last?.id)?.name} +{money(g.last.prize)}
              </b>
            )}
          </span>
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
        {!finished && <EconomyBar g={g} me={me} open={() => show('assets')} />}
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
                    topOfApp()
                  }}
                  disabled={p.out}
                >
                  <b
                    aria-hidden="true"
                    className="avatar portrait"
                    style={{ backgroundColor: colors[p.color] }}
                  >
                    <span style={{ backgroundImage: 'var(--portrait-' + p.color + ')' }} />
                    <b className="pin-id">{p.color + 1}</b>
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
            <Portfolio g={g} me={me} />
            {!finished && <Mission p={me} />}
            {assets.length ? (
              <>
                {!finished && (
                  <p>
                    {canImprove
                      ? 'Escolha um imóvel para administrar.'
                      : 'Você pode fazer uma operação antes de lançar os dados e outra ao visitar seu imóvel.'}
                  </p>
                )}
                {assets.map((i) => (
                  <button className="row jump" key={i} onClick={() => pick(i)}>
                    <Building2 color={districts[board[i].group]} />
                    <div>
                      <b>{board[i].name}</b>
                      <p>
                        <Rating lot={g.lots[i]} /> · Aluguel {money(rent(g, i))} · IPTU {money(tax(g, i))}
                        {!!g.lots[i].mortgage && ' · Hipotecado'}
                        {!!g.lots[i].damage && (g.lots[i].damage === 2 ? ' · Interditado' : ' · Danificado')}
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
          <Key />
          <div className="map-list">
            {board.map((t, i) => (
              <button className="jump row" key={i} onClick={() => pick(i)}>
                <Seal index={i} />
                <div>
                  {i + 1} · {t.name}
                  <p>
                    {t.price
                      ? places[i].name + ' · ' + t.city + ' · ' + money(t.price)
                      : journeys[i]
                        ? 'Viagem para ' + board[journeys[i].to].short
                        : places[i].info}
                  </p>
                  {g.lots[i] && (
                    <Ownership owner={g.players.find((p) => p.id === g.lots[i].owner)!} lot={g.lots[i]} />
                  )}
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
