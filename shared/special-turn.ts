import { isGesture, simulate } from './die'
import { nextTurn } from './circuit'
import { check, HOUR, type Action, type Game } from './game'
import { announce, award, credit, destinations, risky, signed, startSeat, travel } from './special-journey'
import { autoAction, available, canRoll, cards, instructions, opponents, optionalDie, sides, specialReasons, symbols, targeted, type Card } from './specials'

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
    delete s.payments
  }
  if (action.type === 'destination') {
    check(only('delta', 'discard') && s.deciding && s.roll?.kind === 'move', 'Destino indisponível.')
    const option = destinations(g).find(item => item.delta === action.delta)
    check(option, 'Escolha uma das casas disponíveis.')
    const discard = action.discard
    if (discard !== undefined) {
      check(s.mayDiscard && !option.fee && hand.includes(discard), 'Descarte indisponível.')
    }
    delete s.deciding
    delete s.mayDiscard
    s.notes = []
    if (discard !== undefined) {
      hand.splice(hand.indexOf(discard), 1)
      announce(g, actor.name + ' descartou ' + cards[discard].name + '.')
    } else if (option.fee) {
      credit(g, actor, -option.fee)
      announce(g, actor.name + ' · Desvio −1')
    }
    s.rides.push({ id: actor.id, steps: option.steps, activate: !option.fee && !discard })
  } else if (action.type === 'keepCard') {
    check(only() && optionalDie(pending?.kind), 'Conclua a jogada da casa.')
    delete s.pending
    return
  } else if (action.type === 'throw') {
    const { motion } = action
    check(only('motion') && isGesture(motion), 'Chacoalhe o dado para jogar.')
    check(pending?.kind !== 'steal' && (pending || canRoll(g)), 'O dado não está disponível.')
    const kind = pending?.kind ?? 'move'
    const launch = { motion, surface: pick(65536), orientation: pending?.orientation ?? 0 }
    const face = simulate(sides(kind), launch)
    check(face, 'O dado ficou na borda. Lance de novo.')
    if (optionalDie(kind)) {
      const slot = hand.indexOf(kind)
      check(slot >= 0 && !s.played, 'Carta indisponível.')
      hand.splice(slot, 1)
      s.played = true
    }
    reset()
    s.sequence = (s.sequence ?? 0) + 1
    s.roll = { kind, face, id: subject.id, launch, sequence: s.sequence }
    if (kind === 'move') {
      s.moved = true
      const options = destinations(g)
      const direct = options.find(d => d.delta === 0)!
      if (hand.length && !direct.finish && risky(g, direct.at, face)) s.mayDiscard = true
      if (options.length > 1 || s.mayDiscard) {
        s.deciding = true
        return
      }
      s.rides.push({ id: actor.id, steps: face, activate: true })
    } else if (kind === 'special') {
      const outcome = symbols[face - 1]
      const reason = specialReasons[subject.pos][outcome]
      announce(g, subject.name + ' · ' + reason + ' · ' + instructions[outcome])
      if (outcome === 'card') {
        award(g, subject, pick)
      } else if (outcome !== 'nothing') s.pending = { kind: outcome, id: subject.id }
    } else if (kind === 'gain' || kind === 'loss') {
      const coins = credit(g, subject, kind === 'gain' ? face : -face)
      announce(g, subject.name + ' · ' + specialReasons[subject.pos][kind] + ' · ' +
        signed(coins) + (Math.abs(coins) === 1 ? ' moeda' : ' moedas'))
    } else {
      const steps = kind === 'paddle' || kind === 'back' ? -face : face
      if (kind === 'forward' || kind === 'back') announce(g, subject.name + ' · ' + specialReasons[subject.pos][kind])
      s.rides.unshift({ id: subject.id, steps })
    }
  } else if (action.type === 'playCard') {
    const { card, target } = action
    check(only('card', 'target') && available(g).includes(card), 'Carta indisponível.')
    const other = opponents(g, card).find(q => q.id === target)
    check(targeted(card) ? other : target === undefined, 'Escolha um adversário válido.')
    reset()
    if (optionalDie(card)) {
      s.pending = { kind: card, id: other?.id ?? actor.id }
      return
    }
    s.played = true
    hand.splice(hand.indexOf(card), 1)
    if (card === 'boat') s.rides.push({ id: actor.id, steps: 2 })
    else if (other) {
      if (card === 'steal') s.pending = { kind: card, id: other.id }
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
    check(action.type === 'endTurn' && only() && !s.deciding && (!pending || optionalDie(pending.kind)) && !canRoll(g), 'Conclua a jogada.')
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
    specialTurn(g, autoAction(g, false, pick(0x1000000)), deadline, pick, true)
  if (g.deadline === deadline) g.deadline = deadline + g.hours * HOUR
}
