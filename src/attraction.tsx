import {
  Music2,
  Camera,
  TrainFront,
  ShieldCheck,
  Footprints,
  Ticket,
  Landmark,
  Sparkles,
  Stamp,
  Wrench,
  Coins,
  TreePalm,
  Wind,
  Coffee,
  Store,
  Bell,
  BookOpen,
  Building2,
  Ship,
  Pickaxe,
} from 'lucide-react'
import { activePerks, attraction } from '../shared/attractions'
import { money, rent, board, shortcutFare, travelBudget, type Player, type Room } from '../shared/game'
import { demandIndex } from '../shared/market'
import { stretch, type Way } from '../shared/routes'

const icons = {
  market: Store,
  concert: Music2,
  insurance: ShieldCheck,
  parade: Music2,
  lap: Coins,
  wind: Wind,
  tax: BookOpen,
  repair: Wrench,
  exhibit: Landmark,
  gardens: TreePalm,
  bells: Bell,
  bridge: Ticket,
  flats: Building2,
  sunday: Footprints,
  tram: TrainFront,
  view: Camera,
  cargo: Ship,
  fort: ShieldCheck,
  debt: Coins,
  craft: Pickaxe,
  race: Footprints,
  trail: Stamp,
  coffee: Coffee,
  express: Ticket,
}
const cityIcons = { ...icons, trail: Footprints, bridge: Wrench, express: Coins }
type AttractionProps = { tile: number; level: number; city: boolean; complete?: boolean }
export function Attraction({ tile, level, city, complete }: AttractionProps) {
  const { kind, title, description } = attraction(tile, level, city)
  const Icon = (city ? cityIcons : icons)[kind]
  return (
    <div className="attraction">
      <strong>
        <Icon />
        {title}
      </strong>
      <p>
        <b>{complete ? 'Na 3ª estrela' : level ? 'Ao melhorar' : 'Na compra'}</b> · {description}
      </p>
    </div>
  )
}
export function PerkList({ player }: { player: Player }) {
  const items = activePerks(player.perks)
  if (!items.length) return null
  return (
    <ul className="active-perks" aria-label="Efeitos ativos">
      {items.map((item) => (
        <li key={item}>
          <Sparkles />
          {item}
        </li>
      ))}
    </ul>
  )
}

// Compara os dois trechos completos. Nunca simula o restante da jogada.
export function routeInfo(g: Room, way: Way) {
  const p = g.players[g.turn]
  const { tiles, distance } = stretch(p.pos, way)
  const sale = tiles.filter((i) => board[i].price && !g.lots[i]).length
  const risk = tiles.filter((i) => g.lots[i] && g.lots[i].owner !== p.id && rent(g, i) > 0).length
  const pass = (p.perks?.passes ?? 0) > travelBudget(g).passes
  const price = way ? (pass ? 'Passe grátis' : money(shortcutFare)) : 'Grátis'
  const length = distance + ' passos até a praça'
  const offers = sale + ' à venda'
  const rentals = risk ? risk + ' ' + (risk === 1 ? 'cobra' : 'cobram') + ' aluguel' : 'Sem aluguel'
  const demand = g.market ? tiles.filter((i) => board[i].price).map((i) => demandIndex(g, i)) : []
  const min = Math.min(...demand)
  const max = Math.max(...demand)
  const market = demand.length ? 'Demanda ' + (min === max ? min + '%' : min + '% a ' + max + '%') : ''
  const description = [price, length, offers, rentals, market].filter(Boolean).join('. ')
  return { price, length, offers, rentals, market, description }
}
