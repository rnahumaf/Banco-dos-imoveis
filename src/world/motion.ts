import * as T from 'three'
import { journeys } from '../../shared/routes'
import type { Player } from '../../shared/game'
import type { Special } from '../../shared/attractions'
import { nodes, link, plaza, waiting } from './streets'
import { pos } from './model'
import { padHeight } from './seals'

const unit = (n: number) => Math.min(1, Math.max(0, n))
const smooth = (n: number) => unit(n) ** 2 * (3 - 2 * unit(n))
const angle = (a: T.Vector3, b: T.Vector3) => Math.atan2(b.x - a.x, b.z - a.z)
const floor = (point: T.Vector3) => point.clone().setY(point.y + padHeight)

// O relógio da cena continua medindo tempo real. Manter o próximo instante
// previsto evita perder um quadro a cada pequena oscilação do requestAnimationFrame.
export function frameCadence() {
  let next = 0,
    period = 0
  return (now: number, active: boolean, reduced: boolean) => {
    const interval = 1000 / (active ? 60 : reduced ? 15 : 30)
    if (interval >= period && now < next - 1) return false
    if (interval !== period || now - next >= interval) next = now
    next += interval
    period = interval
    return true
  }
}

// Acelera nos primeiros passos e freia perto do destino, sem mudar a duração
// nem interromper a passada ao cruzar as praças intermediárias.
export function pathProgress(steps: number, count: number) {
  const t = T.MathUtils.clamp(steps, 0, count)
  const remaining = Math.min(t, count - t)
  const a = unit(remaining / 0.27)
  const offset = remaining * (1 - a) ** 2
  return t < count / 2 ? t - offset : t + offset
}

export function roadPoint(from: number, to: number, fraction: number) {
  const road = link(from, to) ?? link(to, from)
  const s = (road.i === from ? fraction : 1 - fraction) * road.length
  const point = road.point(s)
  point.y += padHeight * unit((plaza + 0.08 - Math.min(s, road.length - s)) / 0.24)
  return point
}

// O grupo abre espaço no centro para quem passa. Na última praça, contorna o
// anfitrião por dentro das vagas. O raio das vagas é 2,48 e o do arco é 1,30.
function track(from: number, path: number[], start: T.Vector3, end: T.Vector3) {
  const points = [floor(start)]
  const distances = [0]
  const add = (point: T.Vector3) => {
    const length = point.distanceTo(points.at(-1)!)
    if (length < 0.0001) return
    distances.push(distances.at(-1)! + length)
    points.push(point)
  }
  add(floor(nodes[from]))
  for (const [n, to] of path.entries()) {
    const road = link(from, to) ?? link(to, from)
    const last = n === path.length - 1
    const center = nodes[to]
    const arc = last && end.distanceTo(center) > 0.01
    const distance = road.length - (arc ? 1.3 : 0)
    for (const at of [
      plaza - 0.16,
      plaza + 0.08,
      road.length - plaza - 0.08,
      road.length - plaza + 0.16,
      distance,
    ]) {
      add(roadPoint(from, to, at / road.length))
    }
    if (arc) {
      const heading = angle(center, nodes[from])
      const turn = angle(center, end) - heading
      const delta = Math.atan2(Math.sin(turn), Math.cos(turn))
      const count = Math.ceil(Math.abs(delta) / 0.18)
      for (let i = 1; i <= count; i++) {
        const a = heading + (delta * i) / count
        add(pos(center.x + 1.3 * Math.sin(a), center.y + padHeight, center.z + 1.3 * Math.cos(a)))
      }
      add(floor(end))
    }
    from = to
  }
  const length = distances.at(-1)!
  function at(distance: number) {
    let lo = 0,
      hi = distances.length - 1
    while (hi - lo > 1) {
      const mid = (hi + lo) >> 1
      if (distances[mid] < distance) lo = mid
      else hi = mid
    }
    const t = unit((distance - distances[lo]) / (distances[hi] - distances[lo]))
    return points[lo].clone().lerp(points[hi], t)
  }
  return { length, at, delay: 0 }
}

type Track = ReturnType<typeof track>
// Reserva os cruzamentos no tempo, inclusive na volta pela contramão.
// A margem absorve o movimento entre duas amostras e o balanço dos braços.
function overlaps(a: Track, b: Track) {
  const finish = Math.max(a.delay + a.length, b.delay + b.length)
  for (let s = Math.min(a.delay, b.delay); s < finish; s += 0.12) {
    if (a.at(s - a.delay).distanceToSquared(b.at(s - b.delay)) < 1.1 ** 2) return true
  }
  return false
}

export function parade(special: Special, players: Player[]) {
  const moves = special.moves ?? []
  // O próximo turno pode ter chegado na mesma atualização. A atração termina
  // na última casa do percurso dela, nunca na posição da jogada posterior.
  const participants = players
    .filter((p) => !p.out || p.id === special.owner)
    .map((p) => {
      const stop = moves.find((m) => m.id === p.id)?.path.at(-1)
      return stop === undefined ? p : { ...p, pos: stop }
    })
  const before = (player: Player) => moves.find((m) => m.id === player.id)?.from ?? player.pos
  // Reserve primeiro os lugares de quem não sai da praça. O anfitrião também
  // libera o centro quando o bondinho passa pela casa onde ele está.
  const moving = new Set(moves.map((m) => m.id))
  const order = [...participants].sort((a, b) => Number(moving.has(a.id)) - Number(moving.has(b.id)))
  const host = participants.find((p) => p.id === special.owner)
  const center =
    host &&
    !moving.has(host.id) &&
    moves.some((m) => m.from === host.pos || m.path.slice(0, -1).includes(host.pos))
      ? undefined
      : host
  function seat(p: Player, initial: boolean) {
    const position = (q: Player) => (initial ? before(q) : q.pos)
    const tile = position(p)
    if (p === center) return nodes[tile]
    const peers = order.filter((q) => q !== center && position(q) === tile)
    // Com seis pessoas no embarque, a que vai sair já está no centro.
    return waiting[tile][peers.indexOf(p)] ?? nodes[tile]
  }
  const rest = new Map<string, T.Vector3>()
  const tracks = new Map<string, Track>()
  for (const p of participants) {
    const m = moves.find((m) => m.id === p.id)
    if (m) tracks.set(p.id, track(m.from, m.path, seat(p, true), seat(p, false)))
    else rest.set(p.id, floor(seat(p, false)))
  }
  let length = 0
  const placed: Track[] = []
  for (const current of [...tracks.values()].sort((a, b) => a.length - b.length)) {
    while (current.delay < length + 1.5 && placed.some((other) => overlaps(current, other)))
      current.delay += 0.75
    placed.push(current)
    length = Math.max(length, current.delay + current.length)
  }
  return (id: string, progress: number) => {
    const path = tracks.get(id)
    if (!path) {
      const point = rest.get(id)
      if (point) return { point, walking: false, yaw: 0, stride: 0 }
      return
    }
    const s = progress * length - path.delay
    const point = path.at(s)
    return {
      point,
      walking: s > 0 && s < path.length,
      yaw: angle(path.at(s - 0.16), path.at(s + 0.16)),
      stride: Math.max(0, s) * 3.4,
    }
  }
}

// O trecho de mar aberto é um plano entre embarque e desembarque. Não há
// interpolação da embarcação por terra. A travessia aérea só começa em altitude.
export function journeyPose(tile: number, fraction: number) {
  const { vehicle, to } = journeys[tile]
  const start = nodes[tile],
    end = nodes[to]
  const t = unit(fraction)
  const wave = Math.sin(Math.PI * t)
  if (vehicle === 'boat') {
    const crossing = smooth(t)
    const arc = tile === 25 ? 1.4 : 4.6
    const x = T.MathUtils.lerp(start.x, end.x, crossing)
    const z = 40 + Math.sin(crossing * Math.PI) * arc
    const yaw = Math.atan2(end.x - start.x, Math.cos(crossing * Math.PI) * Math.PI * arc)
    return {
      point: pos(x, 0.035 + 0.042 * Math.sin(t * 21), z),
      yaw,
      roll: 0.041 * Math.sin(t * 17),
      pitch: 0.028 * Math.sin(t * 9),
    }
  }
  const horizontal = smooth((t - 0.21) / 0.58)
  const lift = Math.min(smooth(t / 0.25), smooth((1 - t) / 0.25))
  const point = start.clone().lerp(end, horizontal)
  point.y = T.MathUtils.lerp(point.y + 2.58, 13.5 + wave, lift)
  return {
    point,
    yaw: angle(start, end),
    roll: 0.13 * Math.sin(t * 2 * Math.PI),
    pitch: -0.16 * Math.sin(t * 2 * Math.PI),
  }
}
