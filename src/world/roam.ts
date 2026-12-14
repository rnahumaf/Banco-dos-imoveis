import * as T from 'three'
import type { Room } from '../../shared/game'
import { doorsteps, halfWidth, link, nodes, plaza, waiting, streetYaw } from './streets'
import { padHeight } from './seals'
import { pos } from './model'

const margin = 0.51
export const reach = 3.55
export const viewpoint = (i: number) => streetYaw(i) + Math.PI
export const distance = (a: T.Vector3, b: T.Vector3) => Math.hypot(a.x - b.x, a.z - b.z)
export function direction(x: number, y: number, angle: number) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  return pos(c * x + s * y, 0, c * y - s * x).divideScalar(Math.max(1, Math.hypot(x, y)))
}

// União das praças e das faixas que ligam duas casas liberadas consecutivas.
// A projeção deixa o personagem deslizar na borda e acompanha a altura das pontes.
export function constrain(point: T.Vector3, tiles: number[]) {
  let best = Infinity
  const result = point.clone()
  function project(center: T.Vector3, r: number, y: number) {
    const d = distance(center, point)
    const gap = Math.max(0, d - r)
    if (gap >= best) return
    best = gap
    result
      .copy(center)
      .lerp(point, d > r ? r / d : 1)
      .setY(y)
  }
  for (let n = 0; n < tiles.length; n++) {
    const i = tiles[n],
      a = nodes[i]
    project(a, plaza - margin, a.y + padHeight)
    if (n === 0) continue
    const path = link(tiles[n - 1], i)
    const along = T.MathUtils.clamp(
      (point.x - path.a.x) * path.forward.x + (point.z - path.a.z) * path.forward.z,
      0,
      path.length,
    )
    const near = Math.min(along, path.length - along)
    project(
      path.point(along),
      halfWidth - margin,
      path.level(along) + padHeight * T.MathUtils.clamp((plaza + 0.08 - near) / 0.24, 0, 1),
    )
  }
  return result
}
export function slide(start: T.Vector3, delta: T.Vector3, tiles: number[], others: T.Vector3[]) {
  const n = Math.max(1, Math.ceil(delta.length() / 0.145))
  let here = start
  for (let j = 0; j < n; j++) {
    let next = constrain(here.clone().addScaledVector(delta, 1 / n), tiles)
    for (const other of others) {
      const d = distance(next, other)
      if (d < 0.94) {
        const push = next.clone().sub(other).setY(0).normalize()
        next = constrain(next.addScaledVector(push, 0.94 - d), tiles)
      }
    }
    if (others.some((other) => distance(next, other) < 0.935)) break
    here = next
  }
  return here
}

export class Roam {
  point = new T.Vector3()
  heading = 0
  bearing = 0
  stride = 0
  walking = false
  near = true
  index = 0
  requested?: number
  private path: number[] = []
  private target?: number
  private next?: number
  private blocked: T.Vector3[] = []
  private key = ''
  private lastStep = 0
  reset(room: Room) {
    const player = room.players[room.turn],
      walk = room.walk
    const key = [player.id, room.last?.n, room.stage, walk?.tiles.length].join('/')
    if (!walk || key !== this.key) {
      this.index = walk?.index ?? 0
      this.requested = this.target = this.next = undefined
      this.point.copy(nodes[player.pos]).y += padHeight
      this.heading = this.bearing = viewpoint(player.pos)
      this.walking = false
      this.near = true
    } else if (walk.index === this.requested) {
      this.requested = undefined
    } else if (walk.index !== this.index && this.requested === undefined && this.target === undefined) {
      this.go(walk.index)
    }
    this.key = key
    this.path = walk?.tiles ?? []
    this.blocked = []
    for (const i of new Set(this.path)) {
      this.blocked.push(doorsteps[i])
      room.players
        .filter((q) => q !== player && !q.out && q.pos === i)
        .forEach((_, j) => this.blocked.push(waiting[i][j]))
    }
  }
  go(index: number) {
    if (this.path[index] === undefined) return
    this.target = index
    this.next = this.index
    this.near = false
  }
  get travelling() {
    return this.target !== undefined
  }
  get tile() {
    return this.path[this.index]
  }
  step(dt: number, axis: T.Vector3) {
    this.walking = false
    if (!this.path.length) return false
    if (axis.lengthSq() > 0.001) {
      this.next = this.target = undefined
    }
    const auto = this.next !== undefined
    const drive = auto ? nodes[this.path[this.next!]].clone().sub(this.point).setY(0) : axis
    if (auto && drive.length() < 0.095) {
      if (this.next === this.target) {
        this.heading = this.bearing = viewpoint(this.tile)
        this.next = this.target = undefined
      } else this.next! += Math.sign(this.target! - this.next!)
    } else if (drive.lengthSq() > 0.00001) {
      const delta = auto
        ? drive.setLength(Math.min(drive.length(), dt * 7.4))
        : drive.clone().multiplyScalar(dt * 5.1)
      const to = slide(this.point, delta, this.path, this.blocked)
      const length = distance(to, this.point)
      if (length > 0.00001) {
        this.walking = true
        this.heading = Math.atan2(to.x - this.point.x, to.z - this.point.z)
        this.point.copy(to)
        this.stride += length * 3.9
        if (auto) this.bearing = this.heading
      }
    }
    for (const n of [this.index - 1, this.index + 1]) {
      const i = this.path[n]
      if (i !== undefined && distance(this.point, nodes[i]) < plaza - 0.06) {
        this.index = n
        break
      }
    }
    this.near =
      !this.travelling &&
      distance(this.point, doorsteps[this.tile]) <= reach &&
      distance(this.point, nodes[this.tile]) <= plaza
    const foot = Math.floor(this.stride / Math.PI)
    const changed = foot !== this.lastStep
    this.lastStep = foot
    return changed
  }
}
