import { board, isCity, money, rentDue, rent, starLabel, type Room } from '../shared/game'
import { attraction, type Special } from '../shared/attractions'
import { journeys, totalSteps } from '../shared/routes'
import { residents } from '../shared/neighborhood'
import { changeInProperty, transfers } from './ownership'

export type Card = { title: string; text: string; speaker?: string }
export type Shot = {
  kind:
    'talk' | 'dice' | 'walk' | 'departure' | 'travel' | 'event' | 'report' | 'deed' | 'attraction' | 'settle'
  actor: string
  tile: number
  duration: number
  card?: Card
  path?: number[]
  special?: Special
  fire?: boolean
  subtitle?: string
}
export type Cue = {
  shot: Shot
  clock: { ms: number }
  ready: boolean
  page: number
  pages: number
  reduced: boolean
}
export const stepTime = 1140

export function voice(tile: number) {
  const [name, work] = residents[tile]
  return name + ' · ' + work
}

// O morador apresenta a atração. Os números da conclusão vêm do resultado da partida.
function welcome(special: Special, own: boolean, owner: string, city: boolean) {
  const { tile, level } = special
  const { kind, title, amount: n } = attraction(tile, level, city)
  const lines: Record<typeof kind, string> = {
    market: city
      ? 'A fila do açaí dobrou a esquina! Já separei a parte do dono da feira.'
      : 'O primeiro açaí do dia já saiu! Vamos contar as ilhas do passaporte para dividir a renda da feira.',
    concert: 'A plateia já está aplaudindo! Todos podem avançar ou voltar até ' + n + ' casas para chegar ao teatro.',
    insurance:
      'Vou acender o farol. Quando chegar a próxima cobrança de aluguel, uma parte fica por nossa conta.',
    parade: 'A bateria já dobrou a esquina. Até quem ficou do outro lado da cidade entra no bloco!',
    lap: 'O bloco de frevo espera você na largada. Na próxima volta, tem um bônus por lá!',
    wind: 'Olha a areia subindo! Esse vento vai dar um empurrão na próxima jogada.',
    tax: 'Vendemos a primeira edição da feira. O recibo dá desconto no próximo IPTU.',
    repair: 'O pessoal do mutirão chegou com as ferramentas. Vamos conferir se há algo para consertar.',
    exhibit: 'Acenderam as luzes da exposição. A próxima cobrança de aluguel vem com a renda da bilheteria.',
    gardens: city
      ? 'Trouxe uma caixa de mudas por bairro onde o dono tem imóveis. Vamos contar?'
      : 'Trouxe mudas para plantar nas outras ilhas. Vamos ver em quantas delas há imóveis do mesmo dono.',
    bells: 'Ouviu os sinos? A doação de hoje vai ser dividida entre todos na praça.',
    bridge: city
      ? 'Terminamos a ponte! Negociei um desconto com a equipe para a próxima melhoria.'
      : 'A ponte está aberta. Separei o passe para a próxima travessia pelo atalho.',
    flats: 'Olhe para as janelas acesas! Cada imóvel em atividade ajudou a lotar o prédio esta noite.',
    sunday: 'Domingo a avenida fica livre para passear. Quem abrir a rua ganha um extra no próximo Passeio.',
    tram: 'O bondinho já vai sair. Ele traz quem tem o maior patrimônio entre os rivais para mais perto dos Arcos.',
    view: 'Espere um pouquinho para a foto. A vista é tão bonita que a próxima caminhada vai ser mais curta.',
    cargo: city
      ? 'O barco atracou com as especiarias. Cada rival no bairro rende um extra pela entrega.'
      : 'O barco atracou com as especiarias. Quanto mais gente na ilha, maior a renda da entrega.',
    fort: 'A muralha está de pé. A guarnição vai proteger os imóveis do dono contra danos.',
    debt: 'Achei um cofre na mina! Vamos abrir o livro de contas e ver quanto dá para quitar.',
    craft: 'Reservei as pedras da oficina para a próxima reforma. O desconto vale na hora de pagar.',
    race: 'As emas já estão na pista! A próxima rolagem tem um número mínimo de passos garantido.',
    trail: city
      ? 'A trilha passa atrás da cachoeira. Esse banho gelado dá fôlego para a próxima rolagem!'
      : 'Chegamos à última cachoeira. Vou conferir qual carimbo falta no passaporte.',
    coffee: 'O café acabou de passar. Uma xícara tira a lentidão e dá fôlego para a próxima caminhada.',
    express: city
      ? 'O trem saiu cheio de encomendas. O pagamento do frete chega na próxima volta.'
      : 'Guarde este bilhete. Ele dá uma passagem pelo atalho e um bônus na próxima volta.',
  }
  const intro = level
    ? 'Ganhamos mais uma estrela!'
    : own
      ? tile === 2
        ? 'O teatro é seu!'
        : 'O imóvel é seu!'
      : owner + ' comprou o imóvel.'
  return { speaker: voice(tile), title, text: intro + ' ' + lines[kind] }
}

function travelSince(before: Room, after: Room, fresh: boolean) {
  const trip = after.last
  if (!trip) return { from: 0, path: [] }
  // Entre duas consultas a pessoa pode ter andado, voltado e confirmado uma
  // ação. A confirmação local não repete o trajeto já percorrido na rua.
  if (trip.free && before.walk && !fresh) {
    const { index, tiles } = before.walk
    const from = tiles[index]
    if (after.walk?.tiles.length === tiles.length) return { from, path: [] }
    const next = after.walk ? after.walk.tiles.slice(0, after.walk.index + 1) : (trip.path ?? [])
    if (!next.length) return { from, path: [] }
    return {
      from,
      path: next.length > index ? next.slice(index + 1) : tiles.slice(next.length - 1, index).reverse(),
    }
  }
  if (after.walk) return { from: trip.from, path: after.walk.tiles.slice(0, after.walk.index + 1) }
  const previous = fresh ? 0 : (before.last?.path?.length ?? 0)
  return { from: trip.path?.[previous - 1] ?? trip.from, path: trip.path?.slice(previous) ?? [] }
}

export function script(before: Room, after: Room, id: string): Shot[] {
  if (before.code !== after.code || before.status !== 'playing' || after.stage === 'challenge') return []
  const city = isCity(after)
  const shots: Shot[] = []
  const trip = after.last
  const actor = trip?.id ?? before.players[before.turn].id
  const person = after.players.find((p) => p.id === actor)
  if (!person) return []
  const fresh = !!trip && trip.n !== before.last?.n
  const { from, path } = travelSince(before, after, fresh)
  const change = changeInProperty(before, after)
  const moves = change?.special?.moves
  const priorDeed = fresh && change && after.lots[change.tile].owner !== actor
  const stop = priorDeed ? person.pos : (moves?.find((m) => m.id === actor)?.from ?? person.pos)
  const own = actor === id
  const speaker = own ? 'Sua vez' : 'Vez de ' + person.name
  if (trip && fresh) {
    const n = totalSteps(trip)
    const lead =
      trip.dice.length === 1
        ? 'No dado saiu ' + trip.dice[0] + '.'
        : 'Os dados marcaram ' + trip.dice.join(' e ') + '.'
    const next =
      after.stage === 'route'
        ? ' Escolha o caminho na bifurcação.'
        : after.walk
          ? ' Explore as casas liberadas antes de escolher onde parar.'
          : ''
    shots.push({
      kind: 'dice',
      actor,
      tile: trip.from,
      duration: 1820,
      card: {
        speaker,
        title: n + (n === 1 ? ' passo' : ' passos'),
        text: lead + (trip.modifier ? ' ' + trip.modifier + '.' : '') + (own ? next : ''),
      },
    })
  }
  if (path.length) {
    shots.push({ kind: 'walk', actor, tile: from, path, duration: stepTime * path.length + 540 })
  }
  const event = trip?.event
  const newEvent =
    !!event &&
    (fresh || event.title !== before.last?.event?.title || event.detail !== before.last?.event?.detail)
  if (newEvent && trip?.travel !== undefined && !event.disaster) {
    const route = journeys[trip.travel]
    shots.push({
      kind: 'departure',
      actor,
      tile: trip.travel,
      duration: 1280,
      card: {
        speaker: voice(trip.travel),
        title: board[trip.travel].name,
        text: own ? route.story : person.name + ' embarca rumo a ' + board[route.to].city + '.',
      },
    })
    shots.push({
      kind: 'travel',
      actor,
      tile: route.to,
      duration: route.vehicle === 'boat' ? 6350 : 5650,
      card: {
        speaker: voice(route.to),
        title:
          'Chegada' + (board[route.to].city === 'Rio de Janeiro' ? ' ao ' : ' a ') + board[route.to].city,
        text: own
          ? 'Pode desembarcar! Vamos conhecer a casa ' + (route.to + 1) + '?'
          : person.name + ' desembarcou na casa ' + (route.to + 1) + '.',
      },
    })
  } else if (newEvent) {
    const amount = event.amount ? (event.amount > 0 ? '+' : '−') + money(Math.abs(event.amount)) : undefined
    shots.push({
      kind: 'event',
      actor,
      tile: stop,
      duration: event.disaster ? 3860 : 1930,
      subtitle: amount,
      card: {
        speaker: voice(stop),
        title: event.title,
        text: change?.special
          ? event.detail.split(' ' + attraction(change.tile, change.special.level, city).title + ' · ')[0]
          : event.detail,
      },
    })
  } else if (before.stage === 'rent' && after.stage !== 'rent' && !fresh && before.last?.n === trip?.n) {
    const tenant = before.players[before.turn],
      tile = tenant.pos
    const owner = before.players.find((p) => p.id === before.lots[tile]?.owner)
    const debt = (person.debt ?? 0) - (tenant.debt ?? 0)
    if (owner && after.players.some((p) => p.id === owner.id))
      shots.push({
        kind: 'settle',
        actor,
        tile,
        duration: 1500,
        card: {
          speaker: voice(tile),
          title: debt > 0 ? 'Imóvel protegido' : 'Aluguel pago',
          text:
            debt > 0
              ? 'A muralha evitou o dano. O seguro pagou o aluguel e ' +
                tenant.name +
                ' assumiu uma dívida de ' +
                money(debt) +
                '.'
              : tenant.name +
                ' pagou ' +
                money(rentDue(before, tenant)) +
                ' de aluguel para ' +
                owner.name +
                '.',
        },
      })
  }
  if (!city && trip?.prize && (fresh || !before.last?.prize)) {
    shots.push({
      kind: 'settle',
      actor,
      tile: stop,
      duration: 1390,
      card: {
        speaker: voice(stop),
        title: 'Festival da ilha',
        text: person.name + ' ganhou ' + money(trip.prize) + ' pela primeira visita ao festival.',
      },
    })
  }
  const report = after.report
  const changedReport =
    report &&
    (report.turn !== before.report?.turn ||
      report.title !== before.report?.title ||
      report.detail !== before.report?.detail)
  if (changedReport && (!report.personal || report.personal === id)) {
    const tile = report.tile ?? stop
    shots.push({
      kind: 'report',
      actor,
      tile,
      duration: report.fire ? 4260 : 1390,
      fire: report.fire,
      card: { speaker: voice(tile), title: report.title, text: report.detail },
    })
  }
  const exchanged = transfers(before, after).filter((t) => t.from === id || t.owner.id === id)
  if (exchanged.length) {
    const { tile, owner } = exchanged.find((t) => t.owner.id === id) ?? exchanged[0]
    const oneEntry = after.logSeq !== undefined && after.logSeq === (before.logSeq ?? before.log.length) + 1
    shots.push({
      kind: 'deed',
      actor: owner.id,
      tile,
      duration: 1920,
      card: {
        speaker: voice(tile),
        title: 'Negócio fechado',
        text: oneEntry
          ? after.log[0]
          : exchanged.map((t) => t.owner.name + ' recebeu ' + board[t.tile].name + '.').join(' '),
      },
    })
  }
  if (change) {
    const start = shots.length
    const { tile, special, title } = change
    const lot = after.lots[tile]
    const owner = after.players.find((p) => p.id === lot.owner)!
    const detail = owner.name + ' · ' + starLabel(lot) + ' · Aluguel ' + money(rent(after, tile))
    if (special) {
      shots.push({
        kind: 'deed',
        actor: owner.id,
        tile,
        duration: 1650,
        special,
        card: welcome(special, id === owner.id, owner.name, city),
      })
      const length = Math.max(0, ...(moves ?? []).map((m) => m.path.length))
      const full = tile === 2 && after.players.every((p) => p.out || p.pos === 2)
      let result = special.detail
      if (full && moves?.length && moves.length <= 2) {
        const arrivals = moves.map((m) => after.players.find((p) => p.id === m.id)?.name).join(' e ')
        if (arrivals.length <= 34)
          result =
            arrivals +
            (moves.length === 1 ? ' chegou! ' : ' chegaram! ') +
            'A plateia está completa. Que comece o espetáculo!'
      }
      shots.push({
        kind: 'attraction',
        actor: owner.id,
        tile,
        duration: length ? length * 1060 + Math.max(0, (moves?.length ?? 0) - 1) * 600 + 1480 : 2260,
        special,
        subtitle: detail,
        card: { speaker: voice(tile), title: full ? 'Casa cheia' : title, text: result },
      })
    } else
      shots.push({
        kind: 'deed',
        actor: owner.id,
        tile,
        duration: 1920,
        subtitle: detail,
        card: { speaker: voice(tile), title, text: board[tile].name + ' · ' + owner.name },
      })
    if (priorDeed) shots.unshift(...shots.splice(start))
  }
  if (
    !shots.length &&
    !changedReport &&
    before.players[before.turn].id === actor &&
    (before.turn !== after.turn || before.round !== after.round || after.status === 'finished') &&
    (before.stage === 'buy' || before.stage === 'manage' || before.stage === 'explore') &&
    board[stop].price &&
    !after.lots[stop]
  ) {
    shots.push({
      kind: 'settle',
      actor,
      tile: stop,
      duration: 1140,
      card: {
        speaker: voice(stop),
        title: 'À venda',
        text: board[stop].name + ' continua disponível por ' + money(board[stop].price) + '.',
      },
    })
  }
  return shots
}
