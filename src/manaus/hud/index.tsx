import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  Building2, CalendarDays, Compass, Footprints, LocateFixed, MapPin, Minus, Plus, ScrollText, Wallet, X, Zap,
} from 'lucide-react'
import { money } from '../../../shared/game'
import { dimensions, legacyRank } from '../../../shared/manaus/projects'
import { useManausSound } from '../sound'
import { points, useHud, type Board, type HudProps, type Page } from './state'
import { Turn } from './turn'
import { Info, Result } from './panels'
import './hud.css'

const shortcuts = [
  ['Explorar', Compass], ['Imóveis', Building2], ['Eventos', CalendarDays], ['Contratos', ScrollText],
] as const

function Header({ board, toggle, page }: { board: Board; toggle: (next?: Page) => void; page?: Page }) {
  const { me, mine, here, turn, camera, room, select, city, pending, finished } = board
  const overview = !page && board.selected === null
  const progress = legacyRank(room, me.id)
  const owner = mine ? 'Seu turno' : 'Vez de ' + turn.name
  return (
    <header data-manaus-header>
      <button className="mn-brand" aria-label="Mapa de Manaus" title="Ver toda a cidade" onClick={() => {
        toggle()
        camera('all')
      }}>
        Manaus<small>Amazonas · Brasil</small>
      </button>
      <button className="mn-balance" aria-label={'Carteira · ' + money(me.cash)} title="Carteira"
        aria-expanded={page === 'Carteira'} onClick={() => toggle('Carteira')}>
        <Wallet />{money(me.cash)}
      </button>
      {!finished && (
        <button className="mn-budget" title={overview ? 'Ver destinos' : 'Resumo do turno'}
          aria-label={owner + ' · ' + points(city.remaining) + ' de deslocamento · ' + city.actions + ' PA'}
          onClick={() => { toggle(overview ? 'Explorar' : undefined); select(null) }}>
          <Footprints /><span data-movement>{city.remaining}</span>
          <Zap /><span data-actions>{city.actions}</span>
        </button>
      )}
      <button className="mn-north" aria-label="Menu" title="Menu" aria-expanded={page === 'Menu'}
        onClick={() => toggle('Menu')}>
        <svg aria-hidden="true" viewBox="0 0 48 56">
          <path d="M24 10l4 17 16 4-16 4-4 17-4-17-16-4 16-4Z" stroke="#fff7d8" strokeWidth="5" fill="currentColor" />
          <path d="M24 10l4 17 16 4-16 4-4 17-4-17-16-4 16-4Z" stroke="currentColor" fill="currentColor" />
          <path d="M24 10L24 31 28 27M4 31H24L20 27M24 31V52L20 35M24 31H44L28 35" fill="#fff7d8" />
        </svg>
        <i aria-hidden="true">N</i>
        {pending > 0 && <span className="mn-badge">{pending}</span>}
      </button>
      <div className="mn-location">
        <button className="mn-address" onClick={() => { toggle(); select(me.pos) }}
          aria-label={here.name + ' · Ciclo ' + room.round}>
          <MapPin /><span>{here.name}</span><b>· Ciclo {room.round}</b>
        </button>
        <button data-legacy aria-expanded={page === 'Legado'} onClick={() => toggle('Legado')}
          aria-label={'Legado · ' + progress + ' de ' + dimensions.length}>
          Legado · {progress}/{dimensions.length}
        </button>
      </div>
    </header>
  )
}

export function Hud(props: HudProps) {
  const board = useHud(props)
  const { room, id, camera, visit, setVisit, selected, select, pending, contract, finished } = board
  const [page, setPage] = useState<Page>()
  const panel = useRef<HTMLDivElement>(null)
  useManausSound(room, id, visit)
  const toggle = (next?: Page) => {
    if (visit) setVisit()
    setPage(page === next ? undefined : next)
  }
  const close = () => {
    if (page || visit) toggle()
    else select(null)
  }
  const choose = (tile: number) => {
    toggle()
    select(tile)
  }
  useLayoutEffect(() => setPage(undefined), [selected, finished])
  useLayoutEffect(() => {
    if (panel.current) panel.current.scrollTop = 0
  }, [page, selected, visit, room.turn, finished])
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) close()
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  })

  return (
    <div className="mn-hud">
      <Header {...{ board, page, toggle }} />
      <div className="mn-dock">
        {!visit && (
          <div data-manaus-zoom>
            <button aria-label="Aproximar" title="Aproximar" onClick={() => camera('in')}><Plus /></button>
            <button aria-label="Afastar" title="Afastar" onClick={() => camera('out')}><Minus /></button>
            <button aria-label="Centralizar no meu personagem" title="Centralizar no meu personagem"
              onClick={() => { toggle(); camera('center') }}><LocateFixed /></button>
          </div>
        )}
        <section data-manaus-panel aria-label={page ?? (finished ? 'Resultado' : 'Turno')}>
          <div className="mn-scroll" ref={panel}>
            {page || selected !== null || visit ? (
              <button className="mn-close" aria-label={visit ? 'Sair da visita' : 'Fechar ficha'} onClick={close}>
                <X />
              </button>
            ) : null}
            {page ? (
              <Info key={page} {...{ board, page, choose }} />
            ) : finished && selected === null ? (
              <Result board={board} />
            ) : (
              <Turn key={visit ?? selected ?? 'turn'} {...{ board, choose }} />
            )}
          </div>
          <nav aria-label="Atalhos">
            {shortcuts.map(([name, Icon]) => (
              <button key={name} aria-pressed={page === name} onClick={() => toggle(name)}>
                <Icon />{name}
                {name === 'Contratos' && (pending || contract) ? (
                  <span className="mn-badge" aria-hidden="true">{pending + Number(!!contract)}</span>
                ) : null}
              </button>
            ))}
          </nav>
        </section>
      </div>
      <span className="mn-live" role="status">{room.log[0]}</span>
    </div>
  )
}
