import { useState } from 'react'
import {
  BookOpen, ChevronRight, Handshake, History, LogOut, MapPin, RotateCcw, Search, Settings2,
  Trophy, UserRoundMinus, Volume2,
} from 'lucide-react'
import { prettyCode } from '../../../shared/api'
import { holdings, money, worth } from '../../../shared/game'
import { cityEvent, quote } from '../../../shared/manaus/economy'
import { activities } from '../../../shared/manaus/experiences'
import { places } from '../../../shared/manaus/map'
import { dimensions, legacyRank, legacyWinners } from '../../../shared/manaus/projects'
import { CharacterPortrait } from '../../characters'
import { Projects } from '../projects'
import { points, type Board, type Navigation, type Page } from './state'

function Menu({ board }: { board: Board }) {
  const { room, demo, finished, show, exit } = board
  return (
    <>
      <p>{room.name}{!demo && ' · ' + prettyCode(room.code)}</p>
      <div className="mn-menu">
        <button onClick={() => show('ajuda')}><BookOpen />Como jogar</button>
        <button onClick={() => show('som')}><Volume2 />Som e música</button>
        {!finished && <button onClick={() => show('negociar')}><Handshake />Propostas{board.pending ? ' · ' + board.pending : ''}</button>}
        {!finished && <button onClick={() => show('automático')}><Settings2 />Regras automáticas</button>}
        {!demo && <button onClick={() => show('retorno')}><History />Desde sua vez</button>}
        {demo && <button onClick={() => show('reiniciar')}><RotateCcw />Reiniciar treino</button>}
        <button onClick={exit}><LogOut />Sair da partida</button>
      </div>
    </>
  )
}

function Ranking({ board, choose }: { board: Board; choose?: (tile: number) => void }) {
  const { room, id, show, finished, demo } = board
  const standings = room.players.map((player) => ({ player, score: legacyRank(room, player.id) }))
    .sort((a, b) => b.score - a.score)
  return (
    <ol className="mn-ranking">
      {standings.map(({ player, score }) => {
        const position = standings.findIndex((s) => s.score === score) + 1
        const info = (
          <>
            <span>{position}º</span><CharacterPortrait player={player} />
            <b>{player.name}{player.id === id && !demo && ' (você)'}</b>
            <strong>{score}/{dimensions.length}</strong>
          </>
        )
        return (
          <li key={player.id}>
            {choose ? (
              <button onClick={() => choose(player.pos)} title={'Encontrar ' + player.name}>{info}</button>
            ) : info}
            {!demo && !finished && id === room.admin && id !== player.id && (
              <button aria-label={'Remover ' + player.name} onClick={() => show('expulsar', room.players.indexOf(player))}>
                <UserRoundMinus />
              </button>
            )}
          </li>
        )
      })}
    </ol>
  )
}

export function Result({ board }: { board: Board }) {
  const winners = board.city.winners ?? legacyWinners(board.room)
  const names = board.room.players.filter((p) => winners.includes(p.id))
    .map((p) => p.id === board.id ? 'Você' : p.name)
  const title = names.length ? new Intl.ListFormat('pt-BR').format(names) +
    (names.length === 1 ? ' venceu!' : ' venceram!') : 'Partida encerrada'
  return (
    <>
      <div className="mn-line">
        <h2><Trophy /> {title}</h2>
      </div>
      <p>Dimensões reconhecidas até o ciclo {board.room.round}</p>
      <Ranking board={board} />
      <div className="mn-actions">
        <button className="mn-primary" disabled={board.busy} onClick={board.rematch}>
          <RotateCcw />{board.demo ? 'Treinar de novo' : 'Jogar novamente'}
        </button>
        <button className="mn-more" onClick={board.exit}>Sair</button>
      </div>
    </>
  )
}

function Balance({ board, choose }: Navigation) {
  const { room, me, journal } = board
  const assets = holdings(room, me.id).map((i) => quote(room, i))
  return (
    <>
      <dl className="mn-facts">
        <dt>Dinheiro</dt><dd>{money(me.cash)}</dd>
        <dt>Imóveis ({assets.length})</dt><dd>{money(assets.reduce((sum, q) => sum + q.value, 0))}</dd>
        <dt><b>Patrimônio</b></dt><dd>{money(worth(room, me))}</dd>
      </dl>
      <p>Reputação {journal.reputation} · {journal.discoveries.length} de {Object.keys(activities).length} atividades descobertas</p>
      <h3>Legado dos jogadores</h3>
      <p>Uma realização reconhecida em cada dimensão.</p>
      <Ranking {...{ board, choose }} />
    </>
  )
}

const searchable = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

function Directory({ board, choose, properties }: Navigation & { properties: boolean }) {
  const { paths, room, ready, id, me } = board
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('Todos')
  const match = searchable(search.trim())
  const filters = properties ? ['Todos', 'Meus', 'À venda'] : ['Todos', 'Marcos', 'Ao alcance']
  const rows = places.flatMap((p) => {
    const lot = room.lots[p.id]
    if (properties && !p.price) return []
    if (filter === 'Meus' && lot?.owner !== id) return []
    if (filter === 'À venda' && lot) return []
    if (filter === 'Marcos' && !p.landmark) return []
    if (!searchable(p.name + ' ' + p.district + ' ' + (p.sector ?? '')).includes(match)) return []
    const route = paths.find((r) => r.path.at(-1) === p.id && r.fare <= me.cash)
    if (filter === 'Ao alcance' && !route) return []
    const distance = p.id === me.pos ? 0 : route?.cost ?? Infinity
    const owner = room.players.find((player) => player.id === lot?.owner)
    return [{ p, distance, owner, route }]
  }).sort((a, b) => a.distance - b.distance)
  return (
    <>
      <label className="mn-search">
        <Search /><input type="search" aria-label="Buscar local" placeholder="Buscar local ou bairro"
          value={search} onChange={(e) => setSearch(e.target.value)} />
      </label>
      <div className="mn-filters">
        {filters.map((name) => (
          <button key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>
        ))}
      </div>
      {!rows.length && <p>{filter === 'Ao alcance' && !ready
        ? 'As rotas ficam disponíveis na sua vez.' : filter === 'Meus' && !search
          ? 'Você ainda não comprou imóveis.' : 'Nenhum local encontrado.'}</p>}
      {rows.map(({ p, distance, owner, route }) => (
        <button key={p.id} className="mn-list-item" onClick={() => choose(p.id)} data-destination={p.id}>
          <span>
            <b>{p.name}</b>
            <span>{p.district}{properties && ' · ' + (owner?.name ?? 'À venda') + ' · ' + money(quote(room, p.id).value)}</span>
            {!!route?.fare && <span>{route.express ? 'Expresso' : 'Barco'} · {money(route.fare)}</span>}
          </span>
          {!distance ? <strong>Aqui</strong> : isFinite(distance) && <strong>{points(distance)}</strong>}
          <ChevronRight />
        </button>
      ))}
    </>
  )
}

function Contracts({ board, choose }: Navigation) {
  const { contract, pending, show, finished } = board
  const tasks = places.flatMap((p) => p.experiences.flatMap((key) =>
    activities[key].choices.flatMap((c) => c.delivery ? [{ p, title: c.title }] : [])))
  return (
    <>
      {contract ? (
        <>
          <p>Pare no destino até o ciclo {contract.due} para receber {money(contract.reward)}.</p>
          <button className="mn-list-item" onClick={() => choose(contract.target)}>
            <MapPin /><b>{places[contract.target].name}</b><ChevronRight />
          </button>
        </>
      ) : <p>Você não tem entregas em andamento.</p>}
      {!finished && (
        <>
          <button className="mn-more" onClick={() => show('negociar')}>
            <Handshake />Propostas{pending > 0 && ' recebidas · ' + pending}
          </button>
          <p>Enviar ou aceitar uma proposta custa 1 PA.</p>
        </>
      )}
      {!finished && !contract && (
        <>
          <h3>Onde aceitar entregas</h3>
          {tasks.map(({ p, title }) => (
            <button key={p.id} className="mn-list-item" onClick={() => choose(p.id)}>
              <span><b>{p.name}</b><span>{title}</span></span><ChevronRight />
            </button>
          ))}
        </>
      )}
    </>
  )
}

function Events({ board }: { board: Board }) {
  const { room, event } = board
  const next = board.finished ? undefined : cityEvent(room.round + 1)
  return (
    <>
      <h3>{event.name}</h3>
      <p>{event.detail}</p>
      <p>{Object.entries(event.effects).map(([name, v]) => name + ' ' + (v > 0 ? '+' : '') + v).join(' · ')}</p>
      {next && <><h3>Próximo ciclo · {next.name}</h3><p>{next.detail}</p></>}
      <h3>Jogadas</h3>
      <ol className="mn-log">
        {room.log.map((entry, i) => <li key={(room.logSeq ?? room.log.length) - i}>{entry}</li>)}
      </ol>
    </>
  )
}

export function Info({ board, page, choose }: Navigation & { page: Page }) {
  if (page === 'Legado') return <Projects {...{ board, choose }} />
  return (
    <>
      <div className="mn-line"><h2>{page}</h2></div>
      {page === 'Menu' && <Menu board={board} />}
      {page === 'Carteira' && <Balance {...{ board, choose }} />}
      {page === 'Eventos' && <Events board={board} />}
      {page === 'Contratos' && <Contracts {...{ board, choose }} />}
      {(page === 'Imóveis' || page === 'Explorar') && <Directory {...{ board, choose }} properties={page === 'Imóveis'} />}
    </>
  )
}
