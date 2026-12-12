import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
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
  ArrowUpLeft,
  ArrowUpRight,
  CloudLightning,
  ChevronsRight,
  Plane,
  Sailboat,
  Balloon,
  PartyPopper,
  Dices,
} from 'lucide-react'
import { board, colors, money, rent, tax, type Room } from '../shared/game'
import { exits, journeys, directions, type Way } from '../shared/routes'
import { stops } from './world/layout'
import type { createMap, Cue } from './world/engine'
import type { MapCommand } from './world/navigation'

export type MapHandle = { command: (key: MapCommand, position?: number) => void }
export type BoardProps = {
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
const xy = (i: number) => [((stops[i][0] + 17) * 100) / 34, ((stops[i][1] + 13) * 100) / 26]
export function Board({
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
  const [xray, setXray] = useState(false)
  const [metric, setMetric] = useState(0)
  function view(aerial: boolean) {
    close()
    setXray(aerial)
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
        engine.current = module.createMap(target, stage.current!, live.current, onCue)
        controls.current = engine.current.nav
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
  }, [controls, onCue])
  useEffect(() => {
    engine.current?.preview(hover)
  }, [hover])
  useEffect(() => {
    if (!expanded) return
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false)
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [expanded])
  const actor = (cue && g.last ? g.players.find((p) => p.id === g.last?.id) : null) ?? g.players[g.turn]
  const fork = g.stage === 'route' && !cue
  const trip = g.last?.travel !== undefined ? journeys[g.last.travel] : undefined
  const event = g.last?.event
  const flat = mode === 'flat'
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
        (xray && mode === '3d' ? ' aerial' : ' chase') +
        (fork ? ' branching' : '')
      }
    >
      <div className="map-frame">
        <div className="map-caption">
          <div>
            <small>
              {g.code === 'treino' ? 'Treino local' : 'Sala privada'} · Rodada {g.round}/{g.rounds}
            </small>
            <h2>{g.name}</h2>
          </div>
          <div className="map-tools">
            <button className="icon" aria-label="Casas do mapa" title="Casas do mapa" onClick={list}>
              <Map />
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
          <div className="metrics">
            {['Preço', 'Aluguel', 'IPTU'].map((name, i) => (
              <button key={name} onClick={() => setMetric(i)} aria-pressed={metric === i}>
                {name}
              </button>
            ))}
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
            const lot = g.lots[i],
              owner = g.players.find((p) => p.id === lot?.owner)
            const figure = [tile.price, rent(g, i), tax(g, i)][metric]
            const people = g.players.filter((p) => !p.out && p.pos === i)
            return (
              <button
                key={i}
                data-stop={i}
                aria-label={tile.name}
                className={'spot' + (i === actor.pos ? ' here' : '')}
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
                {xray && !flat && tile.price > 0 && (
                  <b
                    className={'price-tag' + (owner ? ' owned' : '')}
                    style={{ borderColor: owner ? colors[owner.color] : undefined }}
                  >
                    {lot?.mortgage ? 'H ' : lot?.damage ? '! ' : ''}
                    {figure}
                  </b>
                )}
                <span>
                  {tile.short}
                  {tile.price > 0 && <em>{money(tile.price)}</em>}
                </span>
              </button>
            )
          })}
          {directions.map((d, i) => (
            <button
              key={i}
              aria-label={'Seguir à ' + d.toLowerCase()}
              data-fork={i}
              disabled={!choose || !fork}
              className={'road-choice path-' + i}
              onClick={() => choose?.(i as Way)}
            >
              {i ? <ArrowUpRight /> : <ArrowUpLeft />}
            </button>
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
              <button aria-pressed={!xray} onClick={() => view(false)}>
                <Footprints />
                3ª pessoa
              </button>
              <button aria-pressed={xray} onClick={() => view(true)}>
                <Layers />
                Raio-X
              </button>
            </div>
            <div className="map-tools">
              {control('left', 'Girar à esquerda', <ChevronLeft />)}
              {control('out', 'Afastar', <Minus />)}
              {control('fit', xray ? 'Visão geral' : 'Centralizar câmera', <Scan />)}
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
        {cue === 'dice' && (
          <div className="rolling">
            <Dices />
            {actor.name} · Rolando os dados
          </div>
        )}
        {expanded && !inspect && !cue && g.players[g.turn].id === id && g.status === 'playing' && (
          <button className="back-choice gold" onClick={expand}>
            {fork ? 'Escolher direção' : g.stage === 'buy' ? 'Comprar ou leiloar' : 'Voltar ao turno'}
          </button>
        )}
      </div>
      {inspect}
    </div>
  )
}
