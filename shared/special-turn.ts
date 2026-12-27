import { nextTurn } from './circuit'
import { check, HOUR, type Action, type Game } from './game'
import { announce, credit, signed, startSeat, travel } from './special-journey'
import { autoAction, available, canRoll, cards, deck, instructions, opponents, sides, symbols, targeted, type Card } from './specials'

function next(g: Game, now: number) {
  const s = g.circuit!.specials!
  delete s.moved
  delete s.played
  do {
    s.jammed = s.jammed.filter(id => id !== g.players[g.turn].id)
    nextTurn(g, g.turn + 1, now)
    startSeat(g)
    if (canRoll(g) || available(g).length) return
    announce(g, g.players[g.turn].name + ' · Trânsito')
  } while (s.jammed.length)
}

export function specialTurn(g: Game, action: Action, now: number, pick: (count: number) => number, automatic = false) {
  const s = g.circuit!.specials!
  const actor = g.players[g.turn]
  const hand = s.hands[actor.id]
  const pending = s.pending
  const subject = pending ? g.players.find(p => p.id === pending.id)! : actor
  const only = (...keys: string[]) => Object.keys(action).every(k => k === 'type' || keys.includes(k))
  const reset = () => {
    s.notes = []
    delete s.event
    delete s.roll
    delete s.pending
  }
  if (action.type === 'throw') {
    const { motion } = action
    check(only('motion') && Number.isInteger(motion) && motion > 0 && motion <= 0xffffffff, 'Chacoalhe o dado para jogar.')
    check(pending?.kind !== 'steal' && (pending || canRoll(g)), 'O dado não está disponível.')
    const kind = pending?.kind ?? 'move'
    const count = sides(kind)
    // O dado de símbolos é sempre uniforme. Nos dados numéricos, um de oito
    // intervalos preserva a fase do giro. Os outros sete usam um deslocamento
    // privado uniforme. Mesmo repetindo o gesto, não há como fixar uma face.
    const phase = motion % count
    const uniform = automatic || kind === 'special'
    const sample = pick(uniform ? count : 8 * count)
    const offset = sample >= 7 * count ? 0 : sample % count
    const face = 1 + (offset + (automatic ? 0 : phase)) % count
    reset()
    s.roll = { kind, face, id: subject.id }
    if (kind === 'special') {
      const outcome = symbols[face - 1]
      if (outcome === 'card') {
        const pool = deck(g.round)
        s.hands[subject.id].push(pool[pick(pool.length)])
        announce(g, subject.name + ' recebeu uma carta especial.')
      } else {
        if (outcome !== 'nothing') s.pending = { kind: outcome, id: subject.id }
        announce(g, subject.name + ' · ' + instructions[outcome])
      }
    } else if (kind === 'gain' || kind === 'loss') {
      const coins = credit(subject, kind === 'gain' ? face : -face)
      announce(g, subject.name + ' · ' + signed(coins) + (Math.abs(coins) === 1 ? ' moeda' : ' moedas'))
    } else {
      if (kind === 'move') s.moved = true
      const steps = kind === 'paddle' || kind === 'back' ? -face : face
      s.rides.unshift({ id: subject.id, steps })
    }
  } else if (action.type === 'playCard') {
    const { card, target } = action
    check(only('card', 'target') && available(g).includes(card), 'Carta indisponível.')
    const other = opponents(g, card).find(q => q.id === target)
    check(targeted(card) ? other : target === undefined, 'Escolha um adversário válido.')
    reset()
    s.played = true
    hand.splice(hand.indexOf(card), 1)
    if (card === 'boat') s.rides.push({ id: actor.id, steps: 2 })
    else if (card === 'extra4' || card === 'extra6') s.pending = { kind: card, id: actor.id }
    else if (other) {
      if (card === 'paddle' || card === 'steal') s.pending = { kind: card, id: other.id }
      else if (card === 'jam') {
        s.jammed.push(other.id)
        announce(g, other.name + ' perdeu a próxima jogada comum.')
      } else {
        const victim = s.hands[other.id]
        const removed: Card[] = []
        const count = Math.ceil(victim.length / 2)
        for (let i = 0; i < count; i++) removed.push(victim.splice(pick(victim.length), 1)[0])
        announce(g, other.name + ' descartou ' + new Intl.ListFormat('pt-BR').format(removed.map(key => cards[key].name)) + '.')
      }
    }
  } else if (action.type === 'takeCard') {
    const victim = s.hands[subject.id]
    check(only('card') && pending?.kind === 'steal' && victim.includes(action.card), 'Escolha uma carta da mão revelada.')
    reset()
    hand.push(victim.splice(victim.indexOf(action.card), 1)[0])
    announce(g, actor.name + ' recebeu uma carta especial.')
  } else {
    check(action.type === 'endTurn' && only() && !pending && !canRoll(g), 'Conclua a jogada.')
    reset()
    announce(g, actor.name + ' encerrou o turno.')
    return next(g, now)
  }
  travel(g, pick, automatic)
  if (g.status !== 'playing') return
  if (!s.pending && !canRoll(g) && !available(g).length) next(g, now)
}

// Um prazo cobre o turno inteiro, mesmo com cartas ou dados adicionais.
export function expireSpecial(g: Game, deadline: number, pick: (count: number) => number) {
  // O relógio pode retomar uma sequência longa em outro ciclo.
  for (let n = 0; n < 128 && g.deadline === deadline; n++)
    specialTurn(g, autoAction(g), deadline, pick, true)
  if (g.deadline === deadline) g.deadline = deadline + g.hours * HOUR
}
