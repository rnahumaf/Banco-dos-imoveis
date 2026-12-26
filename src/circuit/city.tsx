import {
  ArrowLeftRight, Bird, Bus, CircleHelp, CloudLightning, CloudRainWind, Coffee, Eye, Fish, Flower2, Footprints, Ghost,
  Handshake, Hammer, Leaf, LightbulbOff, Microscope, MoonStar, Music, PawPrint, Sailboat, Shield,
  Ship, Sparkles, Store, Sun, Sunrise, Sunset, TrafficCone, Waves, type LucideIcon,
} from 'lucide-react'
import { routeOf, lapBonus, type CircuitMove } from '../../shared/circuit'
import {
  activeText, clockHour, events, powers, statusOf, targets, type EventKey, type Power,
} from '../../shared/circuit-events'
import type { Room } from '../../shared/game'
import { Modal } from '../common'
import { eventRule, place, signed, type Trip } from './explain'
export { signed } from './explain'

export const powerIcon = { paddle: ArrowLeftRight, boat: Sailboat, jam: TrafficCone, shield: Shield }
export const eventIcon: Record<EventKey, LucideIcon> = {
  urutau: Bird, matinta: MoonStar, owl: Eye, ghost: Ghost, ship: Ship, mother: Waves, tropical: Ghost,
  snake: Waves, submerged: Sparkles, beast: PawPrint, curupira: Footprints, song: Bird, flock: Bird,
  warning: CloudRainWind, lily: Flower2, monkeys: PawPrint, research: Microscope, dolphin: Fish, pink: Fish,
  flood: Waves, blackout: LightbulbOff, storm: CloudLightning, cuts: Microscope, spawn: Fish, rush: Bus,
  festival: Music, repair: Hammer, low: Sun, help: Handshake, coffee: Coffee, taxi: Bird, crossing: Waves,
  calm: Leaf, beach: Sun, market: Store, echo: Sparkles, swim: Waves, dark: LightbulbOff, swap: Store, forecast: Eye,
}

export function Day({ round }: { round: number }) {
  const hour = clockHour(round)
  const Icon = { 6: Sunrise, 12: Sun, 18: Sunset, 0: MoonStar }[hour]
  return <small className="city-clock" key={hour}><Icon />{hour}h
    <em> · {({ 6: 'Manhã', 12: 'Dia', 18: 'Noite', 0: 'Noite' })[hour]}</em>
  </small>
}

export function PowerBar({ room, id, selected, disabled, use, free }: {
  room: Room; id: string; selected?: Power; disabled: boolean; use: (power: Power) => void; free?: boolean
}) {
  const hand = statusOf(room, id).hand
  const dice = room.circuit?.city?.die !== undefined
  if (!hand.length) return <span>Volta <i className="circuit-coin" aria-hidden="true" /> +{lapBonus}</span>
  return <div className="city-hand" role="group" aria-label="Ações guardadas">
    {hand.map((key) => {
      const Icon = powerIcon[key]
      const blocked = key === 'jam' && !targets(room).length
      return <button key={key} data-power={key} title={blocked ? 'Todos já estão no trânsito ou protegidos.' : powers[key].help}
        disabled={disabled || (blocked && !dice)} aria-pressed={selected === key} onClick={() => use(key)}>
        <Icon /><span>{powers[key].name}{key === 'jam' && free ? ' grátis' : dice && <span className="uses" aria-hidden="true"> · 1 carta</span>}</span>
      </button>
    })}
  </div>
}

export function Aim({ room, pick, close }: { room: Room; pick: (id: string) => void; close: () => void }) {
  return <Modal title="Trânsito para quem?" close={close}>
    <div className="city-aim">
      <p>{powers.jam.help} A volta continua valendo {lapBonus}.</p>
      {targets(room).map((q) => <button key={q.id} data-target={room.players.indexOf(q)}
        onClick={() => pick(q.id)}>{room.players.indexOf(q) + 1} · {q.name}</button>)}
      <button className="text" onClick={close}>Voltar</button>
    </div>
  </Modal>
}

export function Mark({ trip }: { trip: Trip }) {
  const { grant, title, canJam, tile } = trip
  const key = tile.outcomes[0].event
  const Icon = title ? key ? eventIcon[key] : Sparkles : grant ? powerIcon[grant] : canJam ? TrafficCone : CircleHelp
  return <span className="city-mark"><Icon />{title ?? (grant ? '+ ' + powers[grant].name : 'Trânsito')}</span>
}

export function condition(room: Room) {
  const { tiles } = routeOf(room)
  const state = statusOf(room, room.players[room.turn].id)
  if (state.jam) return state.jam + ' mandou Trânsito. Seu prêmio cai em até 2 moedas só nesta jogada.'
  switch (state.omen) {
    case 'matinta': return 'Pare ' + place(state.coffee!, routeOf(room)) + ' para ganhar 2 moedas e avançar mais 3 casas.'
    case 'urutau': return 'O urutau impede perdas nesta jogada.'
    case 'owl': return 'Se houver dois resultados, a coruja revela qual vai sair.'
    case 'curupira': return 'O Curupira trocou os efeitos de ' + tiles[(room.players[room.turn].pos + 1) % tiles.length].short + ' e ' + tiles[(room.players[room.turn].pos + 5) % tiles.length].short + '.'
    case 'rush': return room.circuit?.city?.die !== undefined ? 'Na Djalma Batista, tirar 4, 5 ou 6 custa 2 moedas.' : 'Na Djalma Batista, andar 4 ou 5 casas custa 2 moedas.'
  }
  return activeText(room)
}

export function describe(trip: Trip) {
  const { tile, grant, canJam } = trip
  const rewards = tile.outcomes.map((o) => (o.event ? events[o.event] + '. ' + eventRule(o.event, trip.source, o, trip) : o.label ?? tile.action)
    + ' ' + signed(o.coins) + ' moedas' + (o.extra ? ', avance mais ' + o.extra : ''))
  return rewards.join(' ou ') + (grant ? '. Guarde ' + powers[grant].name : '') +
    (canJam ? '. Pode enviar trânsito' : '')
}

export function CityInfo({ room, trip, power, victim }: { room: Room; trip?: Trip; power?: Power; victim?: string }) {
  const who = room.players.find((q) => q.id === victim)
  const action = who ? 'Trânsito para ' + who.name : power && powers[power].name
  const detail = trip && (trip.title || trip.grant || trip.canJam || action)
  const message = action || (!trip && condition(room))
  if (!detail && !message) return null
  return <aside className="city-overlay" aria-live="polite">
    <div className="city-info">
      {action && <b>{who ? <><span className="city-target-name">{action}</span>
        <span className="city-target-seat">Trânsito · Peão {room.players.indexOf(who) + 1}</span></> : action}</b>}
      {!detail && !action && message}
      {!trip && power && <span>{powers[power].help}</span>}
      {detail && trip.title && trip.tile.outcomes.map((o, i) =>
        <span key={i}>{i > 0 && 'ou '}
          {trip.tile.outcomes.some((r) => r.coins !== o.coins) &&
            <strong className={o.coins < 0 ? 'circuit-loss' : 'circuit-gain'}>{signed(o.coins)} · </strong>}
          {o.event === 'rush' ? 'Na próxima jogada, andar 4 ou 5 casas custa 2 moedas.' :
            o.event ? eventRule(o.event, trip.source, o, trip) : o.label ?? trip.tile.action}
        </span>)}
      {detail && trip.grant && <b>Guarde {powers[trip.grant].name}</b>}
      {detail && trip.canJam && !who && <span>Se quiser, mande trânsito de graça.</span>}
      {detail && trip.freeJam && who && <span>Trânsito grátis.</span>}
      {detail && !trip.title && !trip.grant && power && !who && <span>{powers[power].help}</span>}
    </div>
  </aside>
}

export function detailOf(last: CircuitMove) {
  const line = last.result.event ? events[last.result.event] : ''
  return [line, last.notice].filter(Boolean).join(' · ')
}
