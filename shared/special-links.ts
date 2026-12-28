import { circuitTiles, type CircuitMove } from './circuit'
import { events, statusOf, type Active, type EventKey, type Table } from './circuit-events'
import { activeOffer, currentEffect } from './special-events'

export type Dependency = { from: number; to: number; event: EventKey; detail: string }

export function effectDeadline(g: Table, active: Active) {
  if (active.event === 'snake' || active.event === 'submerged') return 'Até as 6h'
  if (active.event === 'warning') return active.round === g.round ? 'Até o fim desta rodada' : 'Na próxima rodada'
  const owner = g.players.find(p => p.id === active.owner)
  return owner ? 'Até ' + (owner.name === 'Você' ? 'você' : owner.name) + ' voltar a jogar' : 'Até o próximo turno de quem começou'
}

// Para os dois extremos da ligação, a ficha identifica a mesma causa e o mesmo prazo.
export function dependencies(g: Table) {
  const list: Dependency[] = []
  const active = currentEffect(g)
  if (active) {
    const until = effectDeadline(g, active)
    for (const [to, tile] of circuitTiles.entries()) {
      const from = activeOffer(g, to, active)?.source
      if (from === undefined || from === to) continue
      const origin = circuitTiles[from].name
      const detail = active.event === 'submerged'
        ? 'Cidade submersa · ' + tile.name + ' segue os preços de ' + origin
        : active.event === 'low' ? 'Vazante no Igarapé · prato do dia por 1 moeda no restaurante'
        : active.event === 'flock' ? 'Araras do Mindu · ponto de embarque · ' + tile.name
        : active.event === 'cuts' ? 'Pesquisa do Bosque · falta uma coleta no Jardim'
        : events[active.event] + ' · ' + origin + ' e ' + tile.name
      list.push({ from, to, event: active.event, detail: detail + ' · ' + until })
    }
  }
  for (const p of g.players) {
    const { coffeeFrom: from, coffee: to, omen } = statusOf(g, p.id)
    if (omen !== 'matinta' || from === undefined || to === undefined || from === to) continue
    list.push({ from, to, event: 'matinta', detail: 'Café da Matinta · ' + circuitTiles[from].short +
      ' e ' + circuitTiles[to].short + ' · ' + p.name + ' precisa servir o café na próxima jogada comum.' })
  }
  return list
}

// Uma carona é um trecho percorrido. Nunca use a posição atual do último colocado
// para reconstruir uma viagem que pode ter mudado a ordem dos jogadores.
export function ridesOf(last: CircuitMove) {
  const rides = (last.effects ?? []).filter(e => e.steps).map(({ id, from, steps }) => ({ id, from, steps }))
  if (last.result.extra) rides.unshift({ id: last.id, from: last.to, steps: last.result.extra })
  return rides.map(({ id, from, steps }) => ({ id, from, to: (from + steps + circuitTiles.length) % circuitTiles.length }))
}
