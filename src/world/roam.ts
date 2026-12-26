import * as T from 'three'
import type { Room } from '../../shared/game'
import { doorsteps, halfWidth, link, nodes, plaza, waiting, streetYaw } from './streets'
import { padHeight } from './seals'
import { pos } from './model'

const margin = 0.51
// Inclui o bico do boto e as abas dos chapéus quando os dois se encaram.
const separation = 1.22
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
      if (d < separation) {
        const push = next.clone().sub(other).setY(0).normalize()
        next = constrain(next.addScaledVector(push, separation - d), tiles)
      }
    }
    if (others.some((other) => distance(next, other) < separation - 0.005)) break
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
  private confirmed = 0
  private outgoing?: number
  private replay = false
  private path: number[] = []
  private target?: number
  private next?: number
  private blocked: T.Vector3[] = []
  private key = ''
  private lastStep = 0
  private speed = 0
  reset(room: Room) {
    const player = room.players[room.turn],
      walk = room.status === 'playing' && room.stage === 'explore' ? room.walk : undefined
    const key = [room.code, player.id, room.last?.n, walk?.tiles.join(',')].join('/')
    this.path = walk?.tiles ?? []
    if (!walk || key !== this.key) {
      this.confirmed = walk?.index ?? 0
      this.restore(player.pos)
    } else if (walk.inside) {
      this.confirmed = walk.index
      if (this.index !== walk.index) this.restore(player.pos)
      this.stop()
    } else if (walk.index === this.requested) {
      // Pode haver outra casa já alcançada enquanto a primeira era gravada.
      this.confirmed = walk.index
      this.requested = undefined
    } else if (walk.index !== this.confirmed) {
      // Outra aba pode controlar o mesmo jogador. Acompanhar a atualização
      // da sala não autoriza gravar as casas intermediárias do percurso.
      this.confirmed = walk.index
      this.requested = this.outgoing = undefined
      if (!this.replay || this.next === undefined) this.next = this.index
      this.replay = true
      this.target = walk.index
      this.near = false
    }
    this.key = key
    this.blocked = []
    for (const i of new Set(this.path)) {
      this.blocked.push(doorsteps[i])
      room.players
        .filter((q) => q !== player && !q.out && q.pos === i)
        .forEach((_, j) => this.blocked.push(waiting[i][j]))
    }
  }
  private stop() {
    this.requested = this.outgoing = this.target = this.next = undefined
    this.replay = this.walking = false
    this.speed = 0
  }
  private restore(tile: number) {
    this.index = this.confirmed
    this.stop()
    this.point.copy(nodes[tile]).y += padHeight
    this.heading = this.bearing = viewpoint(tile)
    this.near = true
  }
  submit(arrive: (index: number) => boolean) {
    if (this.requested !== undefined || this.outgoing === undefined) return
    if (this.outgoing !== this.confirmed) {
      if (!arrive(this.outgoing)) return
      this.requested = this.outgoing
    }
    this.outgoing = undefined
  }
  reconcile(index: number) {
    if (this.requested !== index) return false
    this.restore(this.path[this.confirmed])
    return true
  }
  go(index: number) {
    if (this.path[index] === undefined) return
    this.replay = false
    if (index === this.index) this.outgoing = index
    const onward = this.next !== undefined && this.next - this.index === Math.sign(index - this.index)
    this.target = index
    if (!onward) this.next = this.index
    this.near = false
  }
  get travelling() {
    return this.target !== undefined
  }
  get following() {
    return this.travelling && this.replay
  }
  get rightFoot() {
    return this.lastStep % 2 === 0
  }
  get tile() {
    return this.path[this.index]
  }
  get onBridge() {
    for (const end of [this.index, this.index + 1]) {
      if (end < 1 || end >= this.path.length) continue
      const road = link(this.path[end - 1], this.path[end])
      if (!road.bridge) continue
      const dx = this.point.x - road.a.x,
        dz = this.point.z - road.a.z
      const along = dx * road.forward.x + dz * road.forward.z
      if (
        Math.min(along, road.length - along) > plaza &&
        Math.abs(dx * road.side.x + dz * road.side.z) <= halfWidth
      )
        return true
    }
    return false
  }
  step(dt: number, axis: T.Vector3) {
    this.walking = false
    if (!this.path.length || !dt) return false
    if (axis.lengthSq() > 0.001) {
      this.replay = false
      this.next = this.target = undefined
    }
    const auto = this.next !== undefined
    let drive = axis
    if (this.next !== undefined && this.target !== undefined) {
      drive = nodes[this.path[this.next]].clone().sub(this.point).setY(0)
      if (drive.length() < 0.095) {
        if (this.next === this.target) {
          this.heading = this.bearing = viewpoint(this.tile)
          this.next = this.target = undefined
          drive.setScalar(0)
        } else {
          this.next += Math.sign(this.target - this.next)
          drive.copy(nodes[this.path[this.next]]).sub(this.point).setY(0)
        }
      }
    }
    if (drive.lengthSq() > 0.00001) {
      // Acelera a partir do repouso e freia antes do destino. Soltar o dedo
      // interrompe o deslocamento sem avançar até a casa seguinte.
      const limit = auto
        ? this.next === this.target
          ? Math.min(7.4, Math.sqrt(50 * drive.length()))
          : 7.4
        : 5.1
      this.speed = Math.min(limit, this.speed + dt * 33)
      const delta = auto
        ? drive.setLength(Math.min(drive.length(), dt * this.speed))
        : drive.clone().multiplyScalar(dt * this.speed)
      const to = slide(this.point, delta, this.path, this.blocked)
      const length = distance(to, this.point)
      if (length > 0.00001) {
        this.walking = true
        this.heading = Math.atan2(to.x - this.point.x, to.z - this.point.z)
        this.point.copy(to)
        this.stride += length * 3.9
        if (auto) this.bearing = this.heading
      }
    } else this.speed = 0
    for (const n of [this.index - 1, this.index + 1]) {
      const i = this.path[n]
      if (i !== undefined && distance(this.point, nodes[i]) < plaza - 0.06) {
        this.index = n
        if (!this.replay && this.walking) this.outgoing = n
        break
      }
    }
    this.near =
      !this.travelling &&
      distance(this.point, doorsteps[this.tile]) <= reach &&
      distance(this.point, nodes[this.tile]) <= plaza
    const foot = Math.floor(this.stride / Math.PI + 0.5)
    const changed = foot !== this.lastStep
    this.lastStep = foot
    return changed
  }
}
