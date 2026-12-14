import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ChevronDown,
  MapPin,
  X,
  Check,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Expand,
  Map,
  Minus,
  Plus,
  Shrink,
  Scan,
  Footprints,
  Layers,
  CloudLightning,
  ChevronsRight,
  Plane,
  Sailboat,
  Balloon,
  PartyPopper,
  Dices,
} from 'lucide-react'
import { board, colors, money, regionOf, type Room } from '../shared/game'
import { soundtrack } from './audio'
import { exits, journeys, directions, type Way } from '../shared/routes'
import { filters, highlights, type Filter } from './xray'
import { Rating } from './rating'
import { routeInfo } from './attraction'
import { attraction } from '../shared/attractions'
import { deed } from './ownership'
import { places } from './places'
import { stops, worldScale } from './world/layout'
import type { createMap, Cue } from './world/engine'
import type { MapCommand } from './world/navigation'

export type Perspective = 'third' | 'above' | 'xray'
export type MapHandle = { go: (index: number) => void; command: (key: MapCommand, position?: number) => void }
export type BoardProps = {
  perspective: Perspective
  changeView: (perspective: Perspective) => void
  immersive: boolean
  busy: boolean
  arrive: (index: number) => void
  proximity: (near: boolean) => void
  g: Room
  id: string
  select: (i: number) => void
  cue: Cue
  onCue: (cue: Cue) => void
  choose?: (w: Way) => void
  hover?: Way
  controls: { current: MapHandle | null }
  inspect: ReactNode
  list: () => void
  close: () => void
}
const engineModule = () => import('./world/engine')
const xy = (i: number) => [
  ((stops[i][0] / worldScale + 17) * 100) / 34,
  ((stops[i][1] / worldScale + 13) * 100) / 26,
]
export function Board({
  perspective,
  changeView,
  immersive,
  busy,
  arrive,
  proximity,
  g,
  id,
  select,
  cue,
  onCue,
  hover,
  choose,
  controls,
  inspect,
  list,
  close,
}: BoardProps) {
  const canvas = useRef<HTMLCanvasElement>(null),
    stage = useRef<HTMLDivElement>(null)
  const engine = useRef<ReturnType<typeof createMap> | null>(null)
  const live = useRef(g)
  const [mode, setMode] = useState<'launch' | '3d' | 'flat'>('launch')
  const xray = perspective === 'xray',
    aerial = perspective !== 'third'
  const actions = useRef({ busy, arrive })
  useLayoutEffect(() => {
    actions.current = { busy, arrive }
  })
  const [metric, setMetric] = useState<Filter>('Preço')
  const [more, setMore] = useState(false)
  const [roster, setRoster] = useState(false)
  const traveling = g.players.filter((p) => !p.out)
  const who = (p: Room['players'][number]) =>
    p.id === id ? (g.code === 'treino' ? 'Você' : p.name + ' (você)') : p.name
  const menu = useRef<HTMLDivElement>(null)
  const values = useMemo(() => highlights(g, id, metric), [g, id, metric])
  const matches = values.filter(Boolean)
  const accent = matches[0]?.color ?? '#155550'
  function selectMetric(filter: Filter) {
    setMetric(filter)
    setRoster(false)
    setMore(false)
    close()
  }
  const amount = ['Preço', 'Aluguel', 'IPTU', 'À venda', 'Hipotecas'].includes(metric)
  const shade = (color: string) => 'color-mix(in srgb, ' + color + ' 82%, black)'
  useLayoutEffect(() => {
    const map = engine.current
    if (!map) return
    if (map.nav.aerial !== aerial) map.nav.mode(aerial)
    map.highlight(xray ? values.map((v) => v?.color ?? null) : null, xray && metric === 'Jogadores')
  }, [values, metric, xray, aerial, mode])
  useLayoutEffect(() => {
    engine.current?.resize()
  }, [immersive, mode])
  useEffect(() => {
    if (!busy) engine.current?.reconcile()
  }, [busy])
  useEffect(() => {
    if (!more && !roster) return
    const hide = () => {
      setMore(false)
      setRoster(false)
    }
    const dismiss = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) hide()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') hide()
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', key)
    }
  }, [more, roster])
  function view(aerial: boolean) {
    close()
    changeView(aerial ? 'xray' : 'third')
    setRoster(false)
    setMore(false)
    engine.current?.nav.mode(aerial)
  }
  const [expanded, setExpanded] = useState(false)
  // Oculta as decisões antes de pintar o primeiro quadro do deslocamento.
  useLayoutEffect(() => {
    live.current = g
    engine.current?.update(g)
  }, [g])
  useEffect(() => {
    let active = true
    const target = canvas.current!
    function fallback() {
      if (!active) return
      engine.current?.dispose()
      engine.current = null
      controls.current = null
      stage.current?.classList.remove('moving', 'detailed')
      stage.current?.querySelectorAll<HTMLElement>('[data-stop]').forEach((el) => {
        el.hidden = false
        el.style.removeProperty('transform')
      })
      setMode('flat')
      onCue(null)
    }
    target.addEventListener('webglcontextlost', fallback)
    engineModule()
      .then((module) => {
        if (!active) return
        const map = module.createMap(target, stage.current!, live.current, onCue, {
          id,
          proximity,
          arrive(index) {
            if (actions.current.busy) return false
            actions.current.arrive(index)
            return true
          },
        })
        engine.current = map
        controls.current = { go: map.go, command: map.command }
        setMode('3d')
      })
      .catch((err) => {
        console.error('Mapa 3D indisponível', err)
        fallback()
      })
    return () => {
      active = false
      target.removeEventListener('webglcontextlost', fallback)
      engine.current?.dispose()
      engine.current = null
      controls.current = null
      onCue(null)
    }
  }, [controls, onCue, id, proximity])
  useEffect(() => {
    engine.current?.preview(hover)
  }, [hover])
  useEffect(() => {
    if (!expanded) return
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !more && !roster) setExpanded(false)
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [expanded, more, roster])
  const actor = (cue && g.last ? g.players.find((p) => p.id === g.last?.id) : null) ?? g.players[g.turn]
  const fork = g.stage === 'route' && !cue
  const trip = g.last?.travel !== undefined ? journeys[g.last.travel] : undefined
  const event = g.last?.event
  const flat = mode === 'flat'
  useEffect(() => {
    if (flat) soundtrack(g.status === 'playing' ? regionOf(g.players[g.turn].pos) : null)
  }, [flat, g])
  const command = (key: MapCommand) => {
    if (key === 'fit' || key === 'player') close()
    engine.current?.nav.command(key, key === 'player' ? g.players.find((p) => p.id === id)?.pos : undefined)
  }
  const expand = () => {
    setExpanded(!expanded)
    close()
  }
  const control = (key: MapCommand, title: string, icon: ReactNode) => (
    <button className="icon" aria-label={title} title={title} onClick={() => command(key)}>
      {icon}
    </button>
  )
  return (
    <div
      className={
        'table' +
        (expanded ? ' fullscreen' : '') +
        (aerial && mode === '3d' ? ' aerial' : ' chase') +
        (xray ? ' xray' : '') +
        (fork ? ' branching' : '')
      }
    >
      <div className="map-frame">
        <div className="map-caption">
          <div>
            <small>
              <span>{g.code === 'treino' ? 'Treino local' : 'Sala privada'} · </span>Rodada {g.round}/
              {g.rounds}
            </small>
            <h2>{g.name}</h2>
          </div>
          <div className="map-tools">
            <button
              className={!xray ? 'map-key' : 'icon'}
              aria-label="Casas do mapa"
              title="Legenda e casas do mapa"
              onClick={list}
            >
              <Map />
              {!xray && 'Legenda'}
            </button>

            <button
              className="icon"
              title={expanded ? 'Voltar ao jogo' : 'Expandir mapa'}
              aria-label={expanded ? 'Voltar ao jogo' : 'Expandir mapa'}
              onClick={expand}
            >
              {expanded ? <Shrink /> : <Expand />}
            </button>
          </div>
        </div>
        {xray && !flat && (
          <div
            ref={menu}
            className={'metrics' + (filters.indexOf(metric) > 2 ? ' extra' : '')}
            role="group"
            aria-label="Realces do Raio-X"
          >
            {filters.slice(0, 3).map((name) => (
              <button
                key={name}
                onClick={() => selectMetric(name)}
                aria-pressed={metric === name}
                style={metric === name ? { background: accent } : undefined}
              >
                {name}
              </button>
            ))}
            <button
              className="more-layers"
              onClick={() => {
                setMore(!more)
                setRoster(false)
              }}
              aria-expanded={more}
              aria-label="Mais realces"
              aria-pressed={filters.indexOf(metric) > 2}
              style={filters.indexOf(metric) > 2 ? { background: shade(accent) } : undefined}
            >
              {filters.indexOf(metric) > 2 ? metric : 'Mais'}
              <ChevronDown />
            </button>
            {more && (
              <div className="layer-list">
                <strong>Realçar no mapa</strong>
                {filters.map((name) => (
                  <button key={name} aria-pressed={metric === name} onClick={() => selectMetric(name)}>
                    {name}
                    {metric === name && <Check />}
                  </button>
                ))}
              </div>
            )}
            {roster && (
              <div className="layer-list where" aria-label="Localizar jogadores" role="group">
                <header className="spread">
                  <b>Posições no mapa</b>
                  <button aria-label="Fechar posições" onClick={() => setRoster(false)}>
                    <X />
                  </button>
                </header>
                {traveling.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setRoster(false)
                      close()
                      engine.current?.nav.command('player', p.pos)
                    }}
                  >
                    <b className="pin-id" style={{ background: shade(colors[p.color]) }}>
                      {p.color + 1}
                    </b>
                    <span>
                      <strong>{who(p)}</strong>
                      <em>
                        {board[p.pos].name} · Casa {p.pos + 1}
                      </em>
                    </span>
                    <Crosshair />
                  </button>
                ))}
              </div>
            )}
            {!more && !roster && (
              <div className="keyline" aria-live="polite">
                {amount && <span>Valores em R$</span>}
                {matches.length > 0 && metric === 'Danos' && <span>! Dano · !! Interdição</span>}
                <span>
                  {matches.length
                    ? matches.length + (matches.length === 1 ? ' casa' : ' casas')
                    : 'Nenhuma casa'}{' '}
                  · {metric}
                </span>
                <button
                  className="locate-list"
                  aria-label="Posições dos jogadores"
                  onClick={() => setRoster(true)}
                >
                  <MapPin />
                  {traveling.length} {traveling.length === 1 ? 'jogador' : 'jogadores'}
                </button>
              </div>
            )}
          </div>
        )}
        <div
          ref={stage}
          tabIndex={0}
          className={'map-stage ' + mode}
          role="group"
          aria-label="Mapa do Brasil"
        >
          <canvas ref={canvas} aria-hidden="true" />
          <div data-stick="" hidden aria-hidden="true">
            <i />
          </div>
          {mode === 'launch' && <div className="opening">Preparando as ilhas…</div>}
          {flat && (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              {board.flatMap((_, i) =>
                exits(i).map((j) => (
                  <line
                    key={i + '-' + j}
                    x1={xy(i)[0]}
                    y1={xy(i)[1]}
                    x2={xy(j)[0]}
                    y2={xy(j)[1]}
                    stroke="#ffe8ab"
                    strokeWidth=".85"
                  />
                )),
              )}
            </svg>
          )}
          {board.map((tile, i) => {
            const focus = values[i]
            const sign = !xray && deed(g, i)
            const people = traveling.filter((p) => p.pos === i)
            const names = people.map((p) => p.color + 1 + ' · ' + who(p)).join(', ')
            const pin = people.length > 0 && xray && !flat
            const desc = [
              xray ? focus?.detail : places[i].info,
              sign && sign.description,
              amount && xray && focus ? 'R$ ' + focus.caption : '',
              names,
            ]
              .filter(Boolean)
              .join(' · ')
            return (
              <button
                key={i}
                data-stop={i}
                aria-label={tile.name}
                aria-description={desc || undefined}
                className={'spot' + (i === actor.pos ? ' here' : '') + (pin ? ' occupied' : '')}
                style={
                  flat
                    ? {
                        left: xy(i)[0] + '%',
                        top: xy(i)[1] + '%',
                        background: people.length ? colors[people[0].color] : '#156056',
                      }
                    : undefined
                }
                onClick={() => select(i)}
              >
                {flat && <b>{i + 1}</b>}
                {pin && (
                  <div
                    className={
                      'map-people' +
                      (metric === 'Jogadores' ? ' spotlight' : focus ? ' raised' : '') +
                      (people.length > 3 ? ' many' : '')
                    }
                    aria-hidden="true"
                  >
                    {people.map((p) => (
                      <b
                        key={p.id}
                        title={who(p)}
                        data-person={p.color + 1}
                        className={'pin-id' + (p.id === id ? ' self' : '')}
                        style={metric === 'Jogadores' ? { background: shade(colors[p.color]) } : undefined}
                      >
                        {p.color + 1}
                      </b>
                    ))}
                  </div>
                )}
                {xray && !flat && metric !== 'Jogadores' && focus && (
                  <b
                    className="price-tag"
                    style={{
                      background: ['Donos', 'Meus imóveis', 'Jogadores'].includes(metric)
                        ? shade(focus.color)
                        : focus.color,
                    }}
                  >
                    {focus.caption}
                    {(metric === 'Donos' || metric === 'Meus imóveis') && <Rating lot={g.lots[i]} compact />}
                  </b>
                )}
                <span>
                  {tile.short}
                  {!xray && (
                    <em>
                      {places[i].symbol} · {places[i].name}
                      {tile.price ? ' · ' + money(tile.price) : ''}
                    </em>
                  )}
                  {xray && focus && metric !== 'Jogadores' && <em>{focus.detail}</em>}
                  {sign && (
                    <em>
                      {sign.description} · {money(sign.amount)}
                    </em>
                  )}
                  {names && <em>{names}</em>}
                </span>
              </button>
            )
          })}
          {directions.map((d, i) => (
            <button
              key={i}
              aria-label={'Seguir à ' + d.toLowerCase()}
              aria-description={fork ? routeInfo(g, i as Way).description : undefined}
              data-fork={i}
              disabled={!choose || !fork}
              className={'road-choice path-' + i}
              onFocus={() => engine.current?.preview(i as Way)}
              onBlur={() => engine.current?.preview(undefined)}
              onPointerEnter={() => engine.current?.preview(i as Way)}
              onPointerLeave={() => engine.current?.preview(undefined)}
              onClick={() => choose?.(i as Way)}
            />
          ))}
          <div className="marker" style={{ backgroundColor: colors[actor.color] }} data-marker>
            {actor.name}
          </div>
        </div>
        {flat ? (
          <div className="compact-warning">Mapa simplificado · WebGL indisponível</div>
        ) : (
          <div className="panels">
            <div className="switch-camera">
              <button aria-pressed={!aerial} onClick={() => view(false)}>
                <Footprints />
                3ª pessoa
              </button>
              <button
                aria-pressed={perspective === 'above'}
                onClick={() => {
                  close()
                  changeView('above')
                }}
              >
                Superior
              </button>
              <button aria-pressed={xray} onClick={() => view(true)}>
                <Layers />
                Raio-X
              </button>
            </div>
            <div className="map-tools">
              {control('left', 'Girar à esquerda', <ChevronLeft />)}
              {control('out', 'Afastar', <Minus />)}
              {control('fit', aerial ? 'Visão geral' : 'Centralizar câmera', <Scan />)}
              {control('in', 'Aproximar', <Plus />)}
              {control('right', 'Girar à direita', <ChevronRight />)}
            </div>
            <button
              className="locate"
              title="Encontrar meu personagem"
              aria-label="Encontrar meu personagem"
              onClick={() => command('player')}
            >
              <Crosshair />
            </button>
          </div>
        )}
        {cue && (
          <button className="skip" onClick={() => engine.current?.skip()}>
            <ChevronsRight />
            Pular animação
          </button>
        )}
        {(cue === 'travel' || cue === 'event') && event && (
          <div className="adventure" role="status">
            {event.disaster ? (
              <CloudLightning />
            ) : trip?.vehicle === 'boat' ? (
              <Sailboat />
            ) : trip?.vehicle === 'balloon' ? (
              <Balloon />
            ) : trip ? (
              <Plane />
            ) : (
              <PartyPopper />
            )}
            <div>
              <h3>{event.title}</h3>
              <p>
                {event.detail}{' '}
                {!!event.amount && (
                  <b>
                    {event.amount < 0 ? '−' : '+'}
                    {money(Math.abs(event.amount))}
                  </b>
                )}
              </p>
            </div>
          </div>
        )}
        {cue && typeof cue === 'object' && cue.special && (
          <div className="rolling special-title">
            <PartyPopper />
            {attraction(cue.tile, cue.special.level).title}
          </div>
        )}
        {expanded && fork && !aerial && !inspect && (
          <div className="fork-legend">
            {directions.map((d, i) => {
              const info = routeInfo(g, i as Way)
              return (
                <div key={d} className={'path-' + i}>
                  <b>
                    {d} · {info.price}
                  </b>
                  <span>{info.length}</span>
                  <span>
                    {info.offers} · {info.rentals}
                  </span>
                </div>
              )
            })}
            <strong>Mesmos passos. O atalho aproxima o bônus de volta.</strong>
          </div>
        )}
        {cue === 'dice' && (
          <div className="rolling">
            <Dices />
            {actor.name} · {g.last?.dice.length === 1 ? 'Rolando o dado' : 'Rolando os dados'}
          </div>
        )}
        {expanded && !aerial && !inspect && !cue && g.players[g.turn].id === id && g.status === 'playing' && (
          <button className="back-choice gold" onClick={expand}>
            {fork ? 'Escolher direção' : g.stage === 'buy' ? 'Comprar ou passar' : 'Voltar ao turno'}
          </button>
        )}
      </div>
      {inspect}
    </div>
  )
}
