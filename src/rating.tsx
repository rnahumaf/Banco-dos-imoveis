import { Star } from 'lucide-react'
import { colors, stars, starLabel, maxStars, type Lot, type Player } from '../shared/game'

export function Rating({ lot, compact = false }: { lot: Lot; compact?: boolean }) {
  const n = stars(lot)
  return (
    <i className="rating" role="img" aria-label={starLabel(lot)} title={starLabel(lot)}>
      {Array.from({ length: compact ? n : maxStars }, (_, i) => (
        <Star key={i} className={i < n ? 'lit' : ''} aria-hidden="true" />
      ))}
    </i>
  )
}

export function Ownership({ owner, lot }: { owner: Player; lot: Lot }) {
  const issues = [
    lot.mortgage ? 'Hipotecado' : '',
    lot.damage === 2 ? 'Interditado' : lot.damage ? 'Danificado' : '',
  ].filter(Boolean)
  return (
    <span className="deed">
      <b
        className="pin-id"
        style={{ backgroundColor: 'color-mix(in srgb, ' + colors[owner.color] + ' 78%, black)' }}
      >
        {owner.color + 1}
      </b>
      <strong>{owner.name}</strong>
      <Rating lot={lot} />
      {issues.length > 0 && <em>{issues.join(' · ')}</em>}
    </span>
  )
}
