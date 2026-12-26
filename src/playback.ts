import type { Room } from '../shared/game'
import { script, type Cue, type Shot } from './story'

type Part = { room: Room; shots: Shot[] }

// A versão mais recente continua recebendo o relógio do servidor enquanto a vista
// consome os resultados em ordem. Caminhadas sem fala não acumulam quadros na fila.
export class Playback {
  private pending: Part[] = []
  private latest: Room | null = null
  private part?: Part
  private index = 0
  private reduced = false
  room: Room | null = null
  cue: Cue | null = null

  setReduced(reduced: boolean) {
    this.reduced = reduced
    const cue = this.cue
    if (!reduced || !cue || cue.ready) return
    if (!cue.shot.card) return this.advance(cue)
    cue.clock.ms = cue.shot.duration
    this.cue = { ...cue, ready: true, reduced: true }
  }
  receive(next: Room | null, id: string, reduced: boolean) {
    this.setReduced(reduced)
    const previous = this.latest
    if (previous === next) return
    this.latest = next
    if (!next || !previous || previous.code !== next.code || previous.status === 'lobby') {
      this.room = next
      this.cue = null
      this.part = undefined
      this.pending = []
      return
    }
    const shots = script(previous, next, id)
    if (shots.length) {
      const part = { room: next, shots }
      if (this.cue) this.pending.push(part)
      else this.start(part)
    } else if (!this.cue) this.room = next
  }
  greet(shot: Shot, reduced: boolean) {
    this.setReduced(reduced)
    if (this.room && !this.cue) this.start({ room: this.room, shots: [shot] })
  }
  private start(part: Part) {
    this.part = part
    this.index = 0
    this.open()
  }
  private open() {
    // A preferência pode mudar enquanto há resultados esperando pela leitura.
    // Decida quais trechos exibir só quando cada cena for realmente aberta.
    const reduced = this.reduced
    while (this.part) {
      const { shots } = this.part
      if (reduced) while (this.index < shots.length && !shots[this.index].card) this.index++
      if (this.index < shots.length) break
      this.part = this.pending.shift()
      this.index = 0
    }
    if (!this.part) {
      this.cue = null
      this.room = this.latest
      return
    }
    this.room = this.part.room
    const { shots } = this.part
    const shot = shots[this.index]
    const count = shots.filter((s) => s.card).length
    const page = shots.slice(0, this.index + 1).filter((s) => s.card).length
    this.cue = {
      shot,
      clock: { ms: reduced ? shot.duration : 0 },
      ready: reduced,
      reduced,
      page,
      pages: count,
    }
  }
  tick(delta: number) {
    const cue = this.cue
    if (!cue || cue.ready) return
    cue.clock.ms = Math.min(cue.shot.duration, cue.clock.ms + delta)
    if (cue.clock.ms === cue.shot.duration) this.advance(cue)
  }
  advance(expected: Cue) {
    if (this.cue !== expected) return
    if (!expected.ready && expected.shot.card) {
      expected.clock.ms = expected.shot.duration
      this.cue = { ...expected, ready: true }
      return
    }
    this.index++
    this.open()
  }
}
