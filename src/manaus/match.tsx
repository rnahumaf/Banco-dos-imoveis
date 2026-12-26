import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { Action, Player, Room } from '../../shared/game'
import type { Show } from '../common'
import type { Visit } from './visits'
import { Hud } from './hud'
import { mountBoard } from './board'
import './board.css'

type Props = {
  room: Room
  id: string
  busy: boolean
  paused: boolean
  act: (action: Action) => Promise<boolean>
  show: Show
  kick: (player: Player) => void
  restart: () => void
  rematch: () => void
  exit: () => void
}
const panels = {
  negociar: 'proposals',
  automático: 'rules',
  convite: 'invite',
  som: 'audio',
  ajuda: 'help',
  retorno: 'recap',
} as const

export default function ManausMatch({ room, id, busy, paused, act, show, kick, restart, rematch, exit }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const map = useRef<ReturnType<typeof mountBoard> | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [routeIndex, setRouteIndex] = useState(0)
  const [visit, setVisit] = useState<Visit>()
  const me = room.players.find((p) => p.id === id)!
  const select = useCallback((tile: number | null) => {
    setVisit(undefined)
    setRouteIndex(0)
    setSelected(tile)
  }, [])
  const turn = room.players[room.turn].id
  const last = useRef(room)
  useLayoutEffect(() => {
    const previous = last.current
    last.current = room
    if (previous === room) return
    if (previous.status !== room.status || previous.round !== room.round ||
        previous.players[previous.turn].id !== turn || (previous.manaus?.journey && !room.manaus?.journey)) {
      select(null)
      if (turn === id) map.current?.camera('center')
    } else if (previous.manaus?.journey?.sequence !== room.manaus?.journey?.sequence && turn === id) {
      select(me.pos)
    }
  }, [room, turn, id, select, me.pos])
  useLayoutEffect(() => {
    const board = mountBoard(root.current!, room, id, select)
    map.current = board
    return () => {
      board.dispose()
      map.current = null
    }
  }, [id])
  useLayoutEffect(() => {
    map.current?.sync({ room, selected, routeIndex, visit, paused })
  }, [room, selected, routeIndex, visit, paused])
  return (
    <main className="manaus-match">
      <div className="manaus-city" ref={root} aria-label="Mapa de Manaus">
        <canvas tabIndex={0} aria-label="Tabuleiro de Manaus. Use as setas para deslocar e mais ou menos para ajustar o zoom." />
        <div className="manaus-signs" />
        <a className="manaus-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap
        </a>
      </div>
      <Hud
        {...{ room, id, busy, selected, select, act, routeIndex, setRouteIndex, visit, setVisit, exit }}
        show={(panel, index) => {
          if (panel === 'reiniciar') restart()
          else if (panel === 'expulsar') {
            if (index !== undefined && room.players[index]) kick(room.players[index])
          } else show(panels[panel], index)
        }}
        rematch={room.code === 'treino' ? restart : rematch}
        camera={(op) => {
          if (op === 'all' || op === 'center') select(null)
          map.current?.camera(op)
        }}
      />
    </main>
  )
}
