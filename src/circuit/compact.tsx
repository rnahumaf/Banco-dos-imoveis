import { createContext, useContext, useSyncExternalStore } from 'react'
import { ChevronDown, ChevronUp, Dice1, Dice2, Dice3, Dice4, Dice5, Dice6, Dices } from 'lucide-react'

export const VerticalBoard = createContext(false)
const portrait = window.matchMedia('(orientation: portrait) and (max-width: 859px)')
export const isPortrait = () => portrait.matches

function subscribe(listener: () => void) {
  portrait.addEventListener('change', listener)
  return () => portrait.removeEventListener('change', listener)
}

export function useCompact() {
  const narrow = useSyncExternalStore(subscribe, isPortrait)
  return useContext(VerticalBoard) && narrow
}

const smallHand = window.matchMedia('(max-width: 859px), (max-height: 530px)')
function subscribeHand(listener: () => void) {
  smallHand.addEventListener('change', listener)
  return () => smallHand.removeEventListener('change', listener)
}
export function useSmallHand() {
  return useSyncExternalStore(subscribeHand, () => smallHand.matches)
}

export const faces = [Dice1, Dice2, Dice3, Dice4, Dice5, Dice6]

export function Fold({ close, face }: { close: () => void; face?: number }) {
  if (!useCompact()) return null
  const Icon = face ? faces[face - 1] : Dices
  return <button className="card-fold" onClick={close} aria-label="Recolher cartão">
    {face !== undefined && <span><Icon />{face ? 'Dado ' + face : 'Dado'}</span>}
    <ChevronDown />
  </button>
}

export function Reopen({ title, open, face }: { title: string; open: () => void; face?: number }) {
  if (!useCompact()) return null
  const Icon = face ? faces[face - 1] : Dices
  return <button className="card-reopen" onClick={open}>
    <b>{title}</b>
    {face !== undefined && <span><Icon />{face ? 'Dado ' + face : 'Jogar dado'}</span>}
    <span>Ver detalhes</span><ChevronUp />
  </button>
}
