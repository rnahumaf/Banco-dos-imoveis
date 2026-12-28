import { circuitTiles, type Outcome } from './circuit'
import {
  clockHour, copiedPrize, events, isForest, night, riverRide, statusOf, trailing,
  type Active, type EventKey, type Table,
} from './circuit-events'
import { specialStops } from './specials'

// No circuito de 24 casas, as casas roxas sempre pertencem ao dado especial.
// A consulta, a escolha do destino e a chegada usam a mesma oferta.
function base(at: number, label: string, text: string, option = 0): Outcome {
  return { label, coins: circuitTiles[at].outcomes[option].coins, text }
}
function event(key: EventKey, coins: number, text: string, extra = 0): Outcome {
  return { event: key, label: key === 'beach' ? 'Prato do dia' : events[key], coins, text, ...(extra ? { extra } : {}) }
}

const lunch = () => base(8, 'Sanduíche de tucumã', 'A lanchonete cobra pelo sanduíche feito na hora.')
const ticket = () => base(17, 'Passagem de barco', 'O bilhete dá direito à travessia de barco.')
const guide = () => base(3, 'Guia local', 'Com o rio baixo, é preciso contratar um guia para evitar os bancos de areia.', 1)
const tour = () => base(3, 'Passeio de canoa', 'Com o rio cheio, os turistas pagam por um passeio guiado entre as árvores.')

const owl = () => event('owl', 2, 'Uma foto da coruja rende um prêmio. Na próxima jogada comum, ela escolhe o melhor valor entre os resultados da casa.')

function forestSigns(at: number) {
  const cafe = coffeePlace(at) === 5 ? 'no Quiosque de sucos' : 'no Pomar de cupuaçu'
  return [
    event('urutau', 2, 'A reserva compra a gravação do canto do urutau. Na próxima jogada comum, a casa não cobra moedas.'),
    event('matinta', 2, 'O assobio da Matinta anuncia uma encomenda de café, já paga. Sirva o café ' + cafe + ' na próxima jogada comum para avançar 3 casas.'),
    owl(),
  ]
}

export const coffeePlace = (from: number) => from === 3 ? 5 : 14

function mirante(g: Table) {
  const p = g.players[g.turn]
  const ahead = g.players.filter(q => q !== p && q.laps === p.laps && q.pos > 15).sort((a, b) => a.pos - b.pos)[0]
  const last = trailing(g, p, 15)
  const from = last === p ? 15 : last.pos
  const steps = riverRide(from)
  const chase = ahead ? 'A lancha segue o boto até alcançar o próximo peão na mesma volta.' :
    'Não há outro peão à frente nesta volta. A lancha fica no Mirante.'
  const ride = steps ? 'Se houver uma casa de água nas próximas 5 casas, o último peão ganha carona até lá.' :
    'A próxima casa de água fica a mais de 5 casas do último peão. O transporte não consegue buscá-lo.'
  return [
    event('pink', 2, 'Uma revista compra a foto do boto cor-de-rosa. ' + chase, ahead ? ahead.pos - 15 : 0),
    event('dolphin', 3, 'A foto do salto do boto é vendida no Mirante. ' + ride, last === p ? steps : 0),
  ]
}

// O reflexo copia os valores de base, nunca o evento em curso na outra margem.
function reflection(at: number, source: number) {
  const descriptions: Record<number, string[]> = {
    3: ['A foto da cidade refletida no igarapé vence o concurso do Mirante.', 'A névoa esconde a cidade. Só resta pagar pelo aluguel da câmera.'],
    15: ['Os visitantes pagam por uma visita guiada aos reflexos no rio.', 'Para ver as luzes no rio, é preciso contratar um guia.'],
    17: ['O Quiosque contrata ajuda para descarregar as frutas no Porto.'],
    18: ['Os visitantes pagam por uma visita guiada à cidade sob as águas.'],
    20: ['O restaurante serve tambaqui pelo mesmo preço do sanduíche da Lanchonete.'],
  }
  return circuitTiles[source].outcomes.map((o, i) => event('echo', o.coins, descriptions[at][i]))
}

export function currentEffect(g: Table) {
  const active = g.circuit?.city?.active
  if (active && active.until > (g.round - 1) * g.players.length + g.turn) return active
}

// Uma dependência só existe quando o efeito realmente muda a oferta de outra casa.
export function activeOffer(g: Table, at: number, active: Active): { outcomes: Outcome[]; source?: number } | undefined {
  if (specialStops.includes(at)) return
  const source = active.from
  switch (active.event) {
    case 'low':
      if (at === 20) return { source: source ?? 3, outcomes: [event('beach', -1, 'Para atrair os banhistas, o restaurante baixou o preço do tambaqui de 2 para 1 moeda.')] }
      if (at === 3) return { outcomes: [guide()] }
      if (at === 17) return { outcomes: [ticket()] }
      break
    case 'snake':
      if (at === 2) return { outcomes: [event('crossing', 0, 'A ponte continua fechada. A Cobra Grande oferece uma travessia gratuita até o Igarapé.', 1)] }
      break
    case 'research':
    case 'cuts':
      if (at === (active.event === 'cuts' ? 12 : 11)) return { source: source ?? 11, outcomes: [
        event('help', 4, 'A segunda amostra completa a pesquisa. O INPA paga 4 moedas a cada participante.'),
      ] }
      break
    case 'flock':
      if (at === active.at) return { source: source ?? 9, outcomes: [
        at === 8
          ? event('taxi', lunch().coins, 'A lanchonete cobra pelo sanduíche de tucumã. A equipe que segue as araras oferece carona gratuita até o Jardim.', 12 - at)
          : event('taxi', 2, 'A reserva paga pelo registro da revoada. A equipe oferece carona até o Jardim.', 12 - at),
      ] }
      break
    case 'warning':
      if (at === 17) return { outcomes: [g.round === active.round
        ? event('flood', 0, 'A água cobriu o cais. A equipe de resgate leva os passageiros de graça até a Feira da Banana.', 4)
        : ticket()] }
      break
    case 'spawn':
      if ([3, 15, 18].includes(at)) return { source: source ?? 18, outcomes: [
        event('swim', 2, 'A equipe de pesquisa paga pela contagem dos peixes e oferece uma carona de 2 casas.', 2),
      ] }
      break
    case 'song':
      if (isForest(at)) return { source: source ?? 12, outcomes: [event('calm', 3, 'Todos fazem silêncio para ouvir o uirapuru. Os visitantes pagam pela caminhada guiada na mata.')] }
      break
    case 'submerged': {
      const other = copiedPrize('echo', at)
      if (other !== undefined) return { source: other, outcomes: reflection(at, other) }
      break
    }
  }
}

export function specialOffers(g: Table, at: number, steps?: number, normal = true): Outcome[] {
  if (specialStops.includes(at)) return []
  const p = g.players[g.turn]
  const state = statusOf(g, p.id)
  if (normal && state.omen === 'matinta' && at === state.coffee)
    return [event('coffee', 2, 'Além do café já pago, a Matinta compra um doce e oferece uma carona de 3 casas.', 3)]
  const active = currentEffect(g)
  const changed = active && activeOffer(g, at, active)
  if (changed) return changed.outcomes
  const dark = night(g.round)
  const hour = clockHour(g.round)
  const nextTurn = 'até ' + (p.name === 'Você' ? 'você' : p.name) + ' voltar a jogar'
  switch (at) {
    case 0: {
      const show = base(at, 'Apresentação', 'O teatro paga o cachê pelo espetáculo. O público aplaude de pé!')
      if (!dark) return [event('festival', 3, 'O festival contrata artistas em todo o Centro. Cada jogador na região recebe 3 moedas pela apresentação.'), show]
      const ghost = event('ghost', 1, 'O público deixa uma gorjeta. Uma sombra sai do palco e repete os passos do dado.', steps)
      if (g.circuit?.specials?.blackout) return [ghost, show]
      return [ghost, event('blackout', 3, 'A luz acaba durante o ensaio, mas o teatro paga as horas trabalhadas. As oito casas roxas ficam sem efeito ' + nextTurn + '.'), show]
    }
    case 2: {
      const bus = base(at, 'Passagem de ônibus', 'A passagem dá direito a cruzar a Ponte Rio Negro de ônibus.')
      if (!dark) return [event('rush', 4, 'Uma entrega do outro lado da ponte rende 4 moedas. Com o trânsito na Djalma Batista, tirar 4, 5 ou 6 no próximo dado comum custa 2 de mototáxi.'), bus]
      if (active) return [bus]
      return [event('snake', 1, 'O barqueiro paga pela ajuda na amarração. Até as 6h, a Cobra Grande fecha a ponte e leva quem parar aqui até o Igarapé.', 1)]
    }
    case 3:
      if (hour === 18) return [event('mother', 1, 'Os passageiros pagam pela travessia. Ao som da Mãe-d’Água, a correnteza leva a canoa até a Ponta Negra.', 3)]
      if (hour === 12 && !active) return [
        event('lily', 1, 'Os turistas pagam pelo passeio de canoa entre as vitórias-régias até a Ponta Negra.', 3),
        event('low', 3, 'O rio baixou. Os turistas pagam pelo passeio até a nova praia. Para atraí-los, o restaurante oferece o prato do dia por 1 moeda ' + nextTurn + '.'),
      ]
      if (dark) return forestSigns(at)
      if (active?.event === 'warning' && active.round === g.round) return [tour()]
      return [tour(), guide()]
    case 5: return [base(at, 'Suco de cupuaçu', 'Os banhistas compram suco gelado no quiosque.')]
    case 6: {
      const prize = base(at, 'Vôlei de praia', 'A dupla vence o torneio na areia e recebe o prêmio.')
      if (!dark) return [prize]
      const alone = !g.players.some(q => q !== p && q.pos === at)
      return [event('tropical', 2, 'Um jornal compra a foto do vulto na janela do antigo hotel. ' +
        (alone ? 'Sem companhia, o fotógrafo corre 2 casas.' : 'Com gente por perto, o fotógrafo fica na praia.'), alone ? 2 : 0), prize]
    }
    case 8: return [lunch()]
    case 9:
      if (!dark && !active) return [
        event('curupira', 3, 'O parque paga pela sinalização da trilha. O Curupira promete mais 2 moedas se sair 1 ou 5 no próximo dado comum.'),
        event('flock', 2, 'A reserva compra a foto das araras. Quem encontrar o bando primeiro ganha carona até o Jardim. A oferta vale ' + nextTurn + '.'),
      ]
      return [base(at, 'Reflorestamento', 'O parque paga pelo plantio de mudas nativas.')]
    case 11:
      if (dark) return forestSigns(at)
      if (!active) return [
        event('cuts', 3, 'O INPA paga pela primeira coleta. Sem verba para outra viagem, a equipe pede ajuda. Se alguém parar no Jardim ' + nextTurn + ', os dois recebem 4 moedas cada.'),
        event('research', 3, 'O INPA paga pela descoberta de uma planta. Se outro jogador confirmar a descoberta aqui no Bosque ' + nextTurn + ', os dois recebem 4 moedas cada.'),
      ]
      return [base(at, 'Peixes-bois', 'O Bosque paga pela preparação da comida dos peixes-bois.')]
    case 12: {
      const orchid = base(at, 'Orquídea rara', 'A foto de uma orquídea rara vence o concurso do Jardim.')
      if (dark) return [owl(), orchid]
      if (active) return [orchid]
      return [
        event('beast', 2, 'A equipe da trilha paga pelo turno de vigia. O rugido do Mapinguari faz todos na mata correrem 2 casas.', 2),
        event('song', 3, 'O passeio para ouvir o uirapuru rende 3 moedas. As paradas comuns na mata rendem o mesmo valor ' + nextTurn + '.'),
      ]
    }
    case 14: return [base(at, 'Colheita de cupuaçu', 'O quiosque compra a colheita para fazer suco.')]
    case 15:
      if (hour === 12 || hour === 0) return mirante(g)
      return [base(at, 'Foto premiada', 'O salto do boto rende a foto vencedora do concurso.'),
        base(at, 'Aluguel da câmera', 'O boto mergulhou antes da foto. O aluguel da câmera ainda precisa ser pago.', 1)]
    case 17: {
      if (dark) return [event('ship', 3, 'O capitão paga pela carga embarcada. Ao apito do navio encantado, todos no Porto seguem para o Encontro das Águas.', 1), ticket()]
      const rescue = event('flood', 1, 'A equipe paga pela ajuda com os coletes. O barco de resgate segue até a Feira da Banana.', 4)
      if (active) return [rescue]
      return [rescue, event('warning', 3, 'Os bichos sobem aos galhos mais altos. O Porto paga pelo aviso de cheia. Na próxima rodada, o resgate gratuito leva quem parar aqui até a Feira da Banana.')]
    }
    case 18:
      if (!active && dark) return [event('submerged', 4, 'Os turistas pagam para ver as luzes da cidade submersa. Até as 6h, as paradas comuns no rio copiam os valores normais da margem oposta.')]
      if (!active && hour === 12) return [event('spawn', 4, 'Os peixes sobem o rio. A equipe paga pelo registro. Contar peixes no Igarapé, no Mirante dos botos ou no Encontro das Águas rende 2 moedas e uma carona de 2 casas ' + nextTurn + '.')]
      return [base(at, 'Barco lotado', 'O passeio guiado pelo encontro dos rios vende todos os lugares.'),
        base(at, 'Um passageiro', 'Só um turista embarca e paga pelo passeio guiado.', 1)]
    case 20: return [base(at, 'Tambaqui assado', 'O restaurante cobra pela refeição a bordo do flutuante.')]
    case 21: return [base(at, 'Venda de bananas', 'Uma freguesa compra um cacho de bananas na feira.')]
    case 23: return [base(at, 'Cartão-postal', 'Um visitante compra um cartão com a vista do Teatro Amazonas.')]
    default: return circuitTiles[at].outcomes
  }
}
