import { useMemo } from 'react'
import type { Action, Room } from '../../../shared/game'
import { cityEvent, travelOptions, turnError } from '../../../shared/manaus/economy'
import { places } from '../../../shared/manaus/map'
import { training } from '../../client'
import type { Visit } from '../visits'

export type HudProps = {
  room: Room
  id: string
  busy: boolean
  selected: number | null
  select: (tile: number | null) => void
  act: (action: Action) => Promise<boolean>
  show: (panel: 'negociar' | 'automático' | 'convite' | 'reiniciar' | 'som' | 'expulsar' | 'ajuda' | 'retorno', index?: number) => void
  exit: () => void
  rematch: () => void
  routeIndex: number
  setRouteIndex: (index: number) => void
  visit?: Visit
  setVisit: (activity?: Visit) => void
  camera: (op: 'in' | 'out' | 'center' | 'all') => void
}
export type Page = 'Explorar' | 'Imóveis' | 'Eventos' | 'Contratos' | 'Carteira' | 'Menu' | 'Legado'

export function useHud(props: HudProps) {
  const { room, id } = props
  const me = room.players.find((p) => p.id === id)!
  const turn = room.players[room.turn]
  const city = room.manaus!
  const mine = !turnError(room, id)
  const event = cityEvent(room.round)
  const budget = mine ? city.remaining : 0
  const paths = useMemo(() => travelOptions(me.pos, budget, event.flood), [me.pos, budget, event.flood])
  const journal = city.journals[id]
  const contract = journal?.contract && journal.contract.due >= room.round ? journal.contract : undefined
  const pending = room.proposals?.filter((p) => p.to === id).length ?? 0
  return {
    ...props, me, turn, city, mine, ready: mine, event, paths, journal, contract, pending,
    here: places[me.pos], demo: room.code === training, finished: room.status === 'finished',
  }
}

export type Board = ReturnType<typeof useHud>
export type Navigation = { board: Board; choose: (tile: number) => void }
export const points = (n: number) => n + (n === 1 ? ' ponto' : ' pontos')
