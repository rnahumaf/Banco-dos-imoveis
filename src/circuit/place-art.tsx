import {
  Anchor, Bird, Bike, BookOpen, Church, Coffee, FlaskConical, IceCreamCone, Shell, Sun, Turtle,
  Banana, Binoculars, Bus, Camera, Citrus, CupSoda, Fish, Flower2, Gem, Kayak, Landmark, Music,
  Plane, Sailboat, Sandwich, Ship, ShoppingBasket, Sprout, Store, TreePalm, Trees, Trophy, Utensils, Waves,
} from 'lucide-react'
import type { EventKey } from '../../shared/circuit-events'

export const icons = [
  Landmark, ShoppingBasket, Bus, Sailboat, Gem, CupSoda,
  TreePalm, Plane, Sandwich, Trees, Trophy, Fish,
  Flower2, Binoculars, Citrus, Camera, Sprout, Ship,
  Waves, Kayak, Utensils, Banana, Music, Store,
  Church, BookOpen, Shell, Coffee, IceCreamCone, Bike, Bird, FlaskConical, Turtle, TreePalm, Sun, Anchor,
]

// A mesma silhueta da casa reaparece no cartão, em uma paisagem de Manaus.
export function PlaceArt({ id, event }: { id: number; event?: EventKey }) {
  const Icon = icons[id]
  const forest = [9, 11, 12, 13, 14, 16, 30, 31, 32, 33].includes(id)
  return <svg className="place-art" width="64" height="58" viewBox="0 0 80 72" aria-hidden="true">
    <rect width="80" height="72" className="place-sky" />
    <circle cx="55" cy="17" r="11" fill="#ffe6a6"/>
    <path fill="#12345d" d="M0 33L11 19 24 31 37 26 45 32 73 20 80 30V59H0Z"/>
    <path fill={forest ? '#60b879' : '#36bec4'} d="M0 38L80 34V72H0Z"/>
    <path stroke="#d9fff3" strokeWidth="2" d="M4 53h19m36 2h13M45 64h20M8 68h23"/>
    {event === 'submerged' || event === 'echo' ? <>
      <path fill="#112b66" d="M17 45V25H39V45H47V16H56V45H68V34H80V72H0V37Z"/>
      <path d="M5 48Q16 37 28 48T51 48T75 48M8 58Q18 47 29 58T50 58T70 58"
        fill="none" stroke="#9eecff" strokeWidth="5"/>
    </> : id === 20 ? <>
      <path d="M11 38L23 28H60L70 38V58H11Z" fill="#fff8d4"/>
      <path d="M7 36L23 23H60L73 36Z" fill="#ff7446"/>
      <path d="M8 36H72L64 43L59 38L53 43L45 38L40 43L33 38L26 43L20 38L14 43Z" fill="#ffad4e"/>
      <path d="M23 48h33M14 57h53" stroke="#613c36" strokeWidth="6"/>
      <path d="M8 56H72L61 63H19Z" fill="#f05337"/>
    </> : id === 0 ? <>
      <path d="M22 30Q22 15 40 8Q58 15 58 30Z" fill="#00896b"/>
      <path d="M24 23L31 18 39 23 47 18 56 23" fill="none" stroke="#ffe655" strokeWidth="4"/>
      <path d="M9 38L40 25 71 38V60H9Z" fill="#ef7b65" stroke="#fff4cb" strokeWidth="3"/>
      <path d="M18 53v-9m11 9v-9m11 9v-9m11 9v-9m11 9v-9" stroke="#203755" strokeWidth="6" strokeLinecap="round"/>
    </> : <>
      <circle cx="40" cy="38" r="24" fill="#0a2f4c" opacity=".89"/>
      <Icon x="22" y="20" size={36} color="#fff5cb" strokeWidth={2.2} />
    </>}
  </svg>
}
