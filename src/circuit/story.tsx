import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MoonStar, Sun } from 'lucide-react'
import { circuitTiles, type CircuitMove } from '../../shared/circuit'
import { clockHour, events, night, powers, type EventKey, type Power } from '../../shared/circuit-events'
import type { Room } from '../../shared/game'
import { chime } from '../audio'
import { Scene, type Landscape } from './scene'
import { powerIcon, signed } from './city'

const tales: Record<EventKey, [Landscape, string]> = {
  ship: ['ship', 'Um apito corta a noite. Um barco todo iluminado surge da neblina e leva quem está no Porto até o Encontro das Águas.'],
  ghost: ['ghost', 'A cortina se abre sozinha. Lá no palco, uma sombra repete cada passo de quem chegou.'],
  tropical: ['ghost', 'No corredor do antigo hotel, um vulto passa pela janela. Quem está só corre mais 2 casas.'],
  matinta: ['bird', 'Um assobio longo atravessa as árvores. Na próxima vez, a Matinta troca uma carona por um café.'],
  urutau: ['bird', 'O galho abriu os olhos! O canto do urutau protege quem o ouviu de perder moedas na próxima vez.'],
  owl: ['bird', 'Um rasgo branco cruza o céu. Na próxima vez, a coruja revela o resultado de uma casa de sorte.'],
  forecast: ['bird', 'As asas da coruja já tinham contado como essa história ia acabar.'],
  coffee: ['coffee', 'A água ferveu e o café está pronto. A Matinta voltou para cumprir a promessa.'],
  song: ['bird', 'Os bichos param para ouvir o uirapuru. Enquanto ele canta, ninguém paga para andar na mata.'],
  calm: ['bird', 'O canto do uirapuru ainda ecoa entre as folhas. A passagem saiu de graça.'],
  flock: ['macaws', 'As araras pintam o céu de vermelho. Uma delas pousou no caminho para dar carona.'],
  taxi: ['macaws', 'A revoada levanta voo. Lá do alto, dá para ver a curva do rio!'],
  beast: ['beast', 'O chão treme e dois olhos brilham no mato. Todo mundo na floresta corre 2 casas!'],
  curupira: ['tracks', 'Pegadas ao contrário! Na próxima vez, andar 1 casa vale o efeito de andar 5, e vice-versa.'],
  monkeys: ['tracks', 'Um bando de macacos pulou entre as bancas e trocou os prêmios do Mercado e da Feira.'],
  swap: ['market', 'Os macacos deixaram aqui o prêmio da outra banca.'],
  cuts: ['lab', 'Faltou dinheiro para a pesquisa no INPA. Se alguém ajudar no Jardim, os dois ganham 4 moedas cada.'],
  research: ['lab', 'Uma folha minúscula esconde uma descoberta. Se alguém ajudar aqui, os dois ganham 4 moedas cada.'],
  help: ['lab', 'Juntos, os pesquisadores acharam a resposta. Cada um recebe 4 moedas.'],
  dolphin: ['dolphin', 'Um boto saltou bem perto da canoa! Ele dá carona a quem está por último se a água estiver a até 5 casas.'],
  pink: ['dolphin', 'O boto cor-de-rosa nada depressa para alcançar o próximo peão na mesma volta.'],
  spawn: ['fish', 'Cardumes inteiros sobem o rio. Nos passeios de barco, os peixes levam os peões mais 2 casas.'],
  swim: ['fish', 'Os peixes nadam tão depressa que a canoa vai junto.'],
  mother: ['lily', 'A Mãe-d’Água canta baixinho. A correnteza leva a canoa até a Ponta Negra.'],
  lily: ['lily', 'As vitórias-régias abrem um caminho sobre a água até a Ponta Negra.'],
  snake: ['snake', 'A Cobra Grande se enrolou na ponte. Até amanhecer, quem parar ali segue até o Igarapé.'],
  crossing: ['snake', 'A ponte está fechada. A Cobra Grande dá uma carona até o Igarapé.'],
  submerged: ['river', 'Há uma cidade brilhando no fundo do rio. Até amanhecer, cada casa na água vale a casa do lado oposto.'],
  echo: ['river', 'No espelho do rio, o prêmio veio da margem oposta.'],
  low: ['lily', 'O rio baixou tanto que apareceu um banco de areia. O restaurante virou uma praia grátis.'],
  beach: ['lily', 'Em vez da conta do almoço, um dia de praia no meio do rio.'],
  warning: ['flood', 'Os bichos sobem para os galhos mais altos. Na próxima rodada, a água vai cobrir o Porto.'],
  flood: ['flood', 'O rio subiu e a água cobriu o cais. O barco de resgate leva quem chegou mais 4 casas.'],
  storm: ['storm', 'A ventania arrancou o telhado da Feira! As bancas foram para o Quiosque. Quem parar na Feira pode ajudar.'],
  repair: ['market', 'Com a ajuda dos vizinhos, cada telha voltou ao lugar. Os dois ganham 3 moedas cada.'],
  market: ['market', 'As duas bancas dividiram o mesmo teto. Hoje o Quiosque paga pelas duas.'],
  blackout: ['lights', 'Um bairro depois do outro fica no escuro. As casas de sorte ficam sem prêmio nem prejuízo.'],
  dark: ['lights', 'As luzes continuam apagadas. Nesta parada ninguém ganha nem perde moedas.'],
  festival: ['festival', 'Os refletores se acendem e a praça vira palco. Todo mundo no Centro ganha 3 moedas.'],
  rush: ['traffic', 'A fila de carros dobrou a esquina. Na próxima vez, andar 4 ou mais custa 2 moedas.'],
}

const actions: Record<Power, Landscape> = { shield: 'shield', jam: 'traffic', boat: 'ship', paddle: 'paddle' }

export function storyRound(room: Room) {
  return room.round - Number(room.turn === 0 && room.status === 'playing')
}

function storyKey(room: Room) {
  const last = room.circuit?.last
  // O lançamento seguinte muda a versão da sala, mas não cria outra história.
  return last?.n + '/' + (room.version - Number(!!room.circuit?.city?.die))
}

export function useStory(room: Room, id: string, moving: boolean, setReading: (value: boolean) => void) {
  const [story, setStory] = useState<Room>()
  const seen = useRef<string>('')
  const key = 'bdi:historia:' + room.code + ':' + id
  useLayoutEffect(() => {
    const last = room.circuit?.last
    if (moving || story || !last || !(last.result.event || last.power || last.target || last.granted)) return
    if (seen.current === storyKey(room)) return
    try {
      if (localStorage.getItem(key) === storyKey(room)) return
    } catch { /* Leitura disponível mesmo sem armazenamento local. */ }
    setStory(room)
  }, [key, room, moving, story])
  useLayoutEffect(() => {
    if (!story) return
    setReading(true)
    return () => setReading(false)
  }, [story, setReading])
  function dismiss() {
    seen.current = storyKey(story!)
    try { localStorage.setItem(key, seen.current) } catch { /* O marcador continua em memória. */ }
    setStory(undefined)
  }
  return { story, dismiss }
}

function outcome(last: CircuitMove) {
  const { bonus, result } = last
  const extra = (result.extra ?? 0) - (last.power === 'boat' ? 2 : 0)
  return [
    signed(result.coins) + (Math.abs(result.coins) === 1 ? ' moeda' : ' moedas'),
    bonus && 'Volta +' + bonus,
    extra && '+' + extra + (extra === 1 ? ' casa' : ' casas'),
  ].filter(Boolean).join(' · ')
}

export function Story({ room, id, dismiss }: { room: Room; id: string; dismiss: () => void }) {
  const last = room.circuit!.last!
  const { result, granted, power, target, to } = last
  const event = result.event
  const action = power ?? (target ? 'jam' : granted!)
  const [scene, body] = event ? tales[event] : [actions[action], last.id === id ? result.text : '']
  const round = storyRound(room)
  const Hour = night(round) ? MoonStar : Sun
  const Icon = action && powerIcon[action]
  const dialog = useRef<HTMLElement>(null)
  useLayoutEffect(() => { dialog.current?.focus({ preventScroll: true }) }, [])
  const title = event ? event === 'ship' ? 'O navio encantado' : events[event] :
    powers[action].name + (power || target ? ' em ação' : ' para guardar')
  useEffect(() => {
    if (event === 'urutau' || event === 'owl' || event === 'matinta' || event === 'song') chime(event)
    else if (scene === 'storm' || scene === 'flood') chime('rain')
    else if (scene === 'ship') chime('boat')
  }, [scene, event])
  return <>
    <Scene scene={scene} event={event} />
    <section role="dialog" tabIndex={-1} ref={dialog} aria-labelledby="story-title" aria-describedby="story-body"
      className="play-card story-card" data-effect={event ?? action} data-result={last.n}>
      <small><Hour />{last.id !== id && last.name + ' · '}{circuitTiles[to].name} · {clockHour(round)}h</small>
      <h2 id="story-title">{title}</h2>
      <div id="story-body">
        {body && <p>{body}</p>}
        {last.notice && <p className="story-action" data-award={granted}>
          {Icon && <Icon />}{last.notice}
        </p>}
        <p className="story-coins"><i className="circuit-coin" />{outcome(last)}</p>
      </div>
      <button className="gold" onClick={dismiss}>Continuar</button>
    </section>
  </>
}
