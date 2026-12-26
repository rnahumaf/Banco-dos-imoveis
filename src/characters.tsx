import { Check } from 'lucide-react'
import { avatarOf, colors, type Player } from '../shared/game'
import { animals } from './world/layout'
import './characters.css'

const labels = ['Capivara', 'Arara', 'Onça', 'Tartaruga', 'Macaco', 'Boto']

// As colunas são os modelos 3D e as linhas, as cores dos lenços de cada jogador.
function portrait(avatar: number, color: number) {
  return { backgroundPosition: `${avatar * 20}% ${color * 20}%` }
}

export function CharacterPortrait({ player, numbered = false }: { player: Player; numbered?: boolean }) {
  const avatar = avatarOf(player)
  return (
    <span
      className={numbered ? 'avatar portrait' : 'avatar'}
      aria-hidden={numbered || undefined}
      style={{ backgroundColor: colors[player.color] }}
    >
      <span className="character-art" role="img" aria-label={animals[avatar]} style={portrait(avatar, player.color)} />
      {numbered && <b className="pin-id">{player.color + 1}</b>}
    </span>
  )
}

export function CharacterPicker({
  selected,
  choose,
  busy,
}: {
  selected: number
  choose: (index: number) => void
  busy: boolean
}) {
  return (
    <div className="characters" role="group" aria-label="Seu personagem" aria-busy={busy}>
      <h3>Seu personagem</h3>
      <div>
        {labels.map((label, i) => (
          <button
            type="button"
            key={label}
            aria-pressed={selected === i}
            aria-disabled={busy}
            onClick={() => {
              if (!busy && selected !== i) choose(i)
            }}
          >
            <span className="character-art" aria-hidden="true" style={portrait(i, i)} />
            {label}
            {selected === i && <Check aria-hidden="true" />}
          </button>
        ))}
      </div>
    </div>
  )
}
