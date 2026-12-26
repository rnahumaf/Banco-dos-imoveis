import { Vector3 } from 'three'
import { colors, type Room } from '../../shared/game'
import { land, islands, forest, solimoes, places } from '../../shared/manaus/map'
import type { Point } from '../../shared/manaus/model'
import { avenues } from './art'
import type { Framing } from './framing'
import type { Visit } from './visits'

// Sem WebGL, desenha os mesmos pontos e mantém as fichas e decisões da partida.
export function flatMap(canvas: HTMLCanvasElement, initial: Room, id: string, frame: Framing) {
  const ctx = canvas.getContext('2d')!
  let game = initial
  let dirty = true
  const centers = places.map((p) => new Vector3(p.x, 0, p.z))
  const heights = places.map(() => 0.6)
  canvas.dataset.map = 'simples'
  function resize() {
    canvas.width = frame.view.width
    canvas.height = frame.view.height
    dirty = true
  }
  function shape(points: Point[], color: string, width?: number) {
    ctx.beginPath()
    for (const point of points) {
      const p = frame.screen(point)
      ctx.lineTo(p.x, p.y)
    }
    ctx.fillStyle = ctx.strokeStyle = color
    if (width) {
      ctx.lineWidth = width
      ctx.stroke()
    } else ctx.fill()
  }
  function draw(dt: number, reduced: boolean, snap: boolean) {
    if (!frame.frame(dt, snap || reduced) && !dirty) return false
    ctx.fillStyle = '#14516a'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    shape(solimoes, '#c78643')
    shape(land, '#acd677')
    for (const woods of [forest, ...islands]) shape(woods, '#419157')
    for (const road of avenues) shape(road.path, '#ffe7ae', Math.max(4, 1.36 / frame.u))
    function dot(p: Point, color: string, radius: number) {
      const { x, y } = frame.screen(p)
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, Math.PI * 2)
      ctx.fill()
      ctx.lineWidth = 2
      ctx.strokeStyle = '#fff9de'
      ctx.stroke()
    }
    for (const p of places) dot(p, p.price ? '#176356' : '#de782f', 7)
    for (const p of game.players) dot(places[p.pos], colors[p.color], p.id === id ? 14 : 10)
    dirty = false
    return true
  }
  return {
    centers, heights, draw, resize, dispose() {},
    sync(room: Room, _visit?: Visit) { game = room; dirty = true },
    position: () => frame.screen(places[game.players.find((p) => p.id === id)!.pos]),
  }
}
