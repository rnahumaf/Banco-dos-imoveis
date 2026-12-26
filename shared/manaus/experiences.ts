import { check, log, money, type Game, type Player } from '../game'
import { places } from './map'
import type { CityAction, Experience, Journal } from './model'

type Choice = {
  title: string
  detail: string
  cost?: number
  reward?: number
  reputation: number
  delivery?: { destination: string; reward: number }
}
type Activity = { name: string; description: string; choices: [Choice, Choice] }
export type Offer = Omit<Choice, 'cost' | 'reward' | 'delivery'> & {
  cost: number
  reward: number
  contract?: Journal['contract']
  disabled?: string
}

export const activities: Record<Experience, Activity> = {
  teatro: {
    name: 'Bastidores do Teatro Amazonas',
    description: 'A plateia começa a chegar e a equipe prepara o palco para o ensaio aberto.',
    choices: [
      {
        title: 'Orientar a plateia',
        detail: 'Mostre o caminho dos camarotes e receba pelo turno de trabalho.',
        reward: 40,
        reputation: 1,
      },
      {
        title: 'Reservar lugares para uma escola',
        detail: 'Ajude a pagar o transporte da turma para o ensaio.',
        cost: 15,
        reputation: 4,
      },
    ],
  },
  botos: {
    name: 'Botos à distância',
    description: 'O barco fica parado. Observe os botos de longe, sem tocar nem oferecer alimento.',
    choices: [
      {
        title: 'Contar avistamentos',
        detail: 'Anote a hora e o local em que os botos vêm à superfície.',
        reward: 30,
        reputation: 1,
      },
      {
        title: 'Gravar sons do rio',
        detail: 'Alugue um microfone subaquático e leve as gravações à equipe de pesquisa.',
        cost: 25,
        reputation: 2,
        delivery: { destination: 'musa', reward: 170 },
      },
    ],
  },
  igapó: {
    name: 'Vitórias-régias no igapó',
    description: 'No trecho de mata alagada, as folhas dividem espaço com as canoas.',
    choices: [
      {
        title: 'Fotografar as flores',
        detail: 'Registre as flores para o guia local sem sair da passarela.',
        reward: 35,
        reputation: 1,
      },
      {
        title: 'Mapear a passagem das canoas',
        detail: 'Vá a remo com uma guia e leve ao porto o mapa do canal livre de plantas.',
        cost: 20,
        reputation: 2,
        delivery: { destination: 'porto', reward: 120 },
      },
    ],
  },
  encontro: {
    name: 'Passeio no Encontro das Águas',
    description: 'A embarcação segue a linha entre as águas do Negro e do Solimões.',
    choices: [
      {
        title: 'Guiar o passeio',
        detail: 'Mostre aos visitantes onde as duas cores se encontram.',
        reward: 45,
        reputation: 1,
      },
      {
        title: 'Filmar a travessia',
        detail: 'Alugue a câmera de bordo e entregue as imagens para uma exposição.',
        cost: 20,
        reputation: 2,
        delivery: { destination: 'largo', reward: 130 },
      },
    ],
  },
  pesquisa: {
    name: 'Conservação da floresta',
    description: 'A equipe da reserva prepara o inventário das árvores e cuida do viveiro.',
    choices: [
      {
        title: 'Conferir o inventário',
        detail: 'Compare as fotos da trilha com as fichas de campo.',
        reward: 30,
        reputation: 1,
      },
      {
        title: 'Apoiar o viveiro',
        detail: 'Doe ferramentas e ajude a equipe a cuidar das mudas nativas.',
        cost: 10,
        reputation: 3,
      },
    ],
  },
  arena: {
    name: 'Dia de jogo na Arena',
    description: 'A torcida ocupa as arquibancadas e as barracas já recebem os primeiros pedidos.',
    choices: [
      {
        title: 'Organizar a entrada',
        detail: 'Ajude a torcida a encontrar o setor de cada ingresso.',
        reward: 45,
        reputation: 1,
      },
      {
        title: 'Recolher os copos retornáveis',
        detail: 'Separe os copos por barraca e devolva os engradados na feira.',
        reputation: 1,
        delivery: { destination: 'feira', reward: 105 },
      },
    ],
  },
  feira: {
    name: 'Banca de frutas',
    description: 'Chegaram o tucumã e o cupuaçu. A banca também aceita encomendas para viagem.',
    choices: [
      {
        title: 'Atender na banca',
        detail: 'Pese as frutas dos fregueses e receba pelas vendas.',
        reward: 40,
        reputation: 1,
      },
      {
        title: 'Preparar uma encomenda',
        detail: 'Compre embalagens e leve a polpa de cupuaçu às barracas da Arena.',
        cost: 15,
        reputation: 1,
        delivery: { destination: 'arena', reward: 115 },
      },
    ],
  },
  orla: {
    name: 'Orla do Rio Negro',
    description: 'Os barcos passam diante do calçadão. Há trabalho no quiosque e na margem do rio.',
    choices: [
      {
        title: 'Servir sucos no quiosque',
        detail: 'Prepare a jarra de taperebá e receba pelas vendas.',
        reward: 35,
        reputation: 1,
      },
      {
        title: 'Participar do mutirão',
        detail: 'Ajude os moradores a recolher e separar o lixo da margem.',
        reputation: 3,
      },
    ],
  },
}

// A prévia e a ação confirmada usam a mesma cotação. A descoberta é da atividade,
// mesmo quando mais de um lugar oferece a visita.
export function offers(
  g: Pick<Game, 'round' | 'manaus'>,
  p: Player,
  activity: Experience,
): Offer[] {
  const journal = g.manaus?.journals[p.id]
  if (!journal || !places[p.pos]?.experiences.includes(activity)) return []
  const repeat = journal.discoveries.includes(activity)
  return activities[activity].choices.map(({ title, detail, cost = 0, reward = 0, reputation, delivery }) => {
    const offer: Offer = {
      title,
      detail,
      cost,
      reward: repeat ? Math.floor(reward / 10) * 5 : reward,
      reputation: repeat ? Math.floor(reputation / 2) : reputation,
    }
    if (delivery) {
      const destination = places.find((place) => place.key === delivery.destination)
      check(destination && destination.id !== p.pos, 'Confira o destino da encomenda.')
      offer.contract = {
        target: destination.id,
        due: g.round + 2,
        reward: repeat ? Math.round(delivery.reward * 0.6) : delivery.reward,
      }
      if (journal.contract && journal.contract.due >= g.round)
        offer.disabled = 'Conclua o contrato em andamento primeiro.'
    }
    if (p.cash < cost) offer.disabled = 'Falta dinheiro para esta atividade.'
    return offer
  })
}

export function experience(g: Game, p: Player, action: Extract<CityAction, { type: 'experience' }>) {
  const city = g.manaus
  check(city && !city.visited, 'Você já fez uma atividade neste turno.')
  const { activity, choice } = action
  const options = offers(g, p, activity)
  check(options.length, 'Essa atividade não está disponível aqui.')
  check(Number.isInteger(choice) && choice >= 0 && choice < options.length, 'Escolha uma das atividades.')
  const offer = options[choice]
  if (offer.disabled) check(false, offer.disabled)

  const journal = city.journals[p.id]
  const effects: string[] = []
  if (!journal.discoveries.includes(activity)) {
    journal.discoveries.push(activity)
    effects.push('Nova descoberta')
  }
  if (journal.contract && journal.contract.due < g.round) delete journal.contract
  if (offer.contract) {
    journal.contract = offer.contract
    effects.push(`Entrega em ${places[offer.contract.target].name} até o ciclo ${offer.contract.due}`)
  }
  p.cash += offer.reward - offer.cost
  journal.reputation += offer.reputation
  city.visited = activity
  if (offer.cost) effects.push('− ' + money(offer.cost))
  if (offer.reward) effects.push('+ ' + money(offer.reward))
  if (offer.reputation) effects.push(`+${offer.reputation} de reputação`)
  log(g, [p.name, offer.title, ...effects].join(' · '))
}

/** Chamar apenas na parada escolhida. Passar pelo destino no meio da rota não conclui o contrato. */
export function arrival(g: Game, p: Player) {
  const journal = g.manaus?.journals[p.id]
  const contract = journal?.contract
  if (!journal || !contract || contract.target !== p.pos || contract.due < g.round) return
  p.cash += contract.reward
  delete journal.contract
  log(g, `${p.name} concluiu o contrato em ${places[p.pos].name} e recebeu ${money(contract.reward)}.`)
}
