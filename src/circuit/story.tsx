import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MoonStar, Sun } from 'lucide-react'
import { routeOf, type CircuitMove } from '../../shared/circuit'
import { clockHour, events, night, powers, prizeChange, type EventKey, type Power } from '../../shared/circuit-events'
import type { Room } from '../../shared/game'
import { chime } from '../audio'
import { gameKey } from '../release'
import { Scene, type Landscape } from './scene'
import { powerIcon, signed } from './city'
import { Fold, Reopen } from './compact'
import { cardEffect, coins, place, reasons, stepsText } from './explain'

const tales: Record<EventKey, [Landscape, string]> = {
  ship: ['ship', 'Um apito corta a noite. Um barco todo iluminado surge da neblina e leva quem está no Porto até o Encontro das Águas.'],
  ghost: ['ghost', 'A cortina se abriu sozinha. A sombra no palco repetiu os passos do dado e o peão andou de novo.'],
  tropical: ['ghost', 'No corredor do antigo hotel, um vulto passa pela janela. Quem está só corre mais 2 casas.'],
  matinta: ['bird', 'Um assobio atravessou as árvores. A Matinta prometeu uma carona em troca de café.'],
  urutau: ['bird', 'O galho abriu os olhos! O canto do urutau protege quem o ouviu de perder moedas na próxima vez.'],
  owl: ['bird', 'Uma coruja cruza o céu. Na próxima jogada, se a casa tiver dois resultados, ela revela qual vai sair antes da confirmação.'],
  forecast: ['bird', 'A coruja acertou. O prêmio ou o custo foi o que ela mostrou antes da jogada.'],
  coffee: ['coffee', 'O café ficou pronto. A Matinta voltou e deu uma carona de 3 casas.'],
  song: ['bird', 'Os bichos param para ouvir o uirapuru. Até a próxima vez de quem ouviu o canto, ninguém paga pelos binóculos da Torre.'],
  calm: ['bird', 'O canto do uirapuru ainda ecoa entre as folhas. O aluguel dos binóculos saiu de graça.'],
  flock: ['macaws', 'As araras pintam o céu de vermelho. Uma delas pousou no caminho para dar carona.'],
  taxi: ['macaws', 'As araras levantaram voo e levaram o peão até o próximo canto do tabuleiro.'],
  beast: ['beast', 'O chão treme e dois olhos brilham no mato. Todo mundo na floresta corre 2 casas!'],
  curupira: ['tracks', 'Pegadas ao contrário! Na próxima jogada, o Curupira troca os prêmios e os custos da primeira e da quinta casa.'],
  monkeys: ['tracks', 'Os macacos trocaram as caixas de dinheiro. Agora o Mercado paga 1 moeda e a Feira paga 2.'],
  swap: ['market', 'Os macacos trocaram os prêmios. O Mercado paga 1 moeda e a Feira paga 2.'],
  cuts: ['lab', 'Faltou dinheiro para a pesquisa no INPA.'],
  research: ['lab', 'Uma folha minúscula no Bosque esconde uma descoberta.'],
  help: ['lab', 'Juntos, os pesquisadores acharam a resposta. Cada um recebe 4 moedas.'],
  dolphin: ['dolphin', 'Um boto saltou bem perto da canoa! Ele dá carona a quem está por último se a água estiver a até 5 casas.'],
  pink: ['dolphin', 'O boto cor-de-rosa nada depressa para alcançar o próximo peão na mesma volta.'],
  spawn: ['fish', 'Os peixes sobem o rio. Quem parar no Igarapé, nos Botos, no Encontro ou na Canoa ganha 2 moedas e avança mais 2 casas.'],
  swim: ['fish', 'Os peixes nadam tão depressa que a canoa vai junto.'],
  mother: ['lily', 'A Mãe-d’Água canta baixinho. A correnteza leva a canoa até a Ponta Negra.'],
  lily: ['lily', 'As vitórias-régias abrem um caminho sobre a água até a Ponta Negra.'],
  snake: ['snake', 'A Cobra Grande se enrolou na ponte. Até amanhecer, quem parar ali segue até o Igarapé.'],
  crossing: ['snake', 'A ponte está fechada. A Cobra Grande dá uma carona até o Igarapé.'],
  submerged: ['river', 'Luzes brilham no fundo do rio. Até as 6h, seis casas mudam de prêmio. O Porto agora dá 2 moedas e o Encontro das Águas dá 3.'],
  echo: ['river', 'A cidade submersa mudou o prêmio desta parada até as 6h.'],
  low: ['lily', 'O rio baixou e uma praia apareceu perto do restaurante. Os visitantes contratam guias por 4 moedas.'],
  beach: ['lily', 'Um grupo aguardava perto do restaurante. A visita guiada à nova praia rendeu 4 moedas.'],
  warning: ['flood', 'Os bichos subiram nos galhos mais altos. Na próxima rodada, quem parar no Porto avança mais 4 casas no barco de resgate.'],
  flood: ['flood', 'O rio subiu e a água cobriu o cais. O barco de resgate leva quem chegou mais 4 casas.'],
  storm: ['storm', 'A ventania arrancou o telhado da Feira! As bancas foram para o Quiosque, que agora paga 3 moedas.'],
  repair: ['market', 'Com a ajuda dos vizinhos, cada telha voltou ao lugar. Os dois ganham 3 moedas cada.'],
  market: ['market', 'As duas bancas dividiram o mesmo teto. O Quiosque paga 3 moedas pelas vendas das duas.'],
  blackout: ['lights', 'Um bairro depois do outro fica no escuro. As casas de sorte ficam sem prêmio nem prejuízo.'],
  dark: ['lights', 'As luzes continuam apagadas. Nesta parada ninguém ganha nem perde moedas.'],
  festival: ['festival', 'Os refletores se acendem e a praça vira palco. Todo mundo no Centro ganha 3 moedas.'],
  rush: ['traffic', 'A fila de carros dobrou a esquina. Na próxima vez, andar 4 ou 5 casas custa 2 moedas.'],
}

export const landscape = (key: EventKey) => tales[key][0]

const actions: Record<Power, Landscape> = { shield: 'shield', jam: 'traffic', boat: 'ship', paddle: 'paddle' }

export function storyRound(room: Room) {
  if (room.circuit?.specials) return room.circuit.last?.round ?? room.round
  return room.round - Number(room.turn === 0 && room.status === 'playing')
}

function storyKey(room: Room) {
  const last = room.circuit?.last
  // O lançamento seguinte muda a versão da sala, mas não cria outra história.
  return last?.n + '/' + (room.version - Number(!!room.circuit?.city?.die))
}

export function useStory(room: Room, id: string, moving: boolean) {
  const [story, setStory] = useState<Room>()
  const seen = useRef<string>('')
  const key = gameKey('historia:' + room.code + ':' + id)
  useLayoutEffect(() => {
    const last = room.circuit?.last
    if (moving || story || !last || !(room.circuit?.specials?.event || last.result.event || last.power || last.target || last.granted)) return
    if (seen.current === storyKey(room)) return
    try {
      if (localStorage.getItem(key) === storyKey(room)) return
    } catch { /* Leitura disponível mesmo sem armazenamento local. */ }
    setStory(room)
  }, [key, room, moving, story])
  function dismiss() {
    seen.current = storyKey(story!)
    try { localStorage.setItem(key, seen.current) } catch { /* O marcador continua em memória. */ }
    setStory(undefined)
  }
  return { story, dismiss }
}

function outcome(last: CircuitMove, room: Room) {
  const { bonus, result, id } = last
  const player = room.players.find(p => p.id === id)!
  const before = player.cash - result.coins - bonus
  return [
    signed(result.coins) + (Math.abs(result.coins) === 1 ? ' moeda' : ' moedas'),
    bonus && '+' + bonus + ' pela volta',
    before === player.cash ? 'Saldo continua em ' + player.cash : 'Saldo de ' + before + ' para ' + player.cash,
  ].filter(Boolean).join(' · ')
}

function storyText(room: Room, last: CircuitMove, id: string) {
  const route = routeOf(room)
  const { result, to, name, granted } = last
  const { active, die } = room.circuit!.city!
  const key = result.event
  if (!key) {
    if (last.id !== id) return last.result.label ?? reasons[route.ids[to]]
    const gain = granted && !last.power && !last.target ? ' ' + cardEffect(granted, die !== undefined) : ''
    return (last.power === 'shield' && result.coins === 0 ? 'O Escudo evitou o custo desta parada.' : result.text) + gain
  }
  if (key === 'echo') return result.text.startsWith('Até amanhecer') ? result.text : prizeChange('echo', route.ids[to]) || tales.echo[1]
  if (key === 'rush' && die !== undefined)
    return 'A fila de carros dobrou a esquina. Na próxima jogada, tirar 4, 5 ou 6 no dado custa 2 moedas.'
  if (key === 'curupira') {
    const pos = room.players.find(p => p.id === last.id)!.pos
    const first = route.tiles[(pos + 1) % route.length].short
    const fifth = route.tiles[(pos + 5) % route.length].short
    return tales.curupira[1] + ' Parar em ' + first + ' dá o efeito de ' + fifth + ' e parar em ' + fifth + ' dá o de ' + first + '.'
  }
  const turn = (last.id === id ? 'você' : name) + ' jogar de novo'
  if (key === 'storm' || key === 'research' || key === 'cuts') {
    const site = key === 'storm' ? 'na Feira de artesanato' : key === 'research' ? 'no Bosque' : 'no Jardim'
    return tales[key][1] + ' Se alguém parar ' + site + ' antes de ' + turn + ', os dois ganham ' + (key === 'storm' ? 3 : 4) + ' moedas cada.'
  }
  if (['monkeys', 'blackout', 'low', 'spawn'].includes(key))
    return tales[key][1] + ' Isso vale até ' + turn + '.'
  if ((key === 'submerged' || key === 'snake') && active?.event !== key)
    return 'A noite terminou. A partir das 6h, as casas voltam a ter os prêmios e os custos de dia.'
  if (key === 'flock' && active?.at !== undefined)
    return 'As araras pousaram ' + place(active.at, route) + '. A primeira pessoa que parar lá antes de ' + turn +
      ' ganha 2 moedas e uma carona até o próximo canto.'
  if (key === 'tropical') return (result.extra ?? 0) > (last.power === 'boat' ? 2 : 0) ?
    'Um vulto passou pela janela. Como estava só na praia, ' + name + ' correu mais 2 casas.' :
    'Um vulto passou pela janela. Como havia companhia na praia, ninguém precisou correr.'
  if (key === 'pink' && (result.extra ?? 0) === (last.power === 'boat' ? 2 : 0))
    return 'O boto procurou outro peão à frente na mesma volta. Não encontrou ninguém para alcançar.'
  if (key === 'dolphin' && !last.effects?.some(e => e.steps !== (e.id === last.target ? last.shift ?? 0 : 0)) &&
    (result.extra ?? 0) === (last.power === 'boat' ? 2 : 0))
    return 'O boto não conseguiu dar carona. A próxima casa de água estava a mais de 5 casas do último peão.'
  return tales[key][1]
}

export function Story({ room, id, dismiss }: { room: Room; id: string; dismiss: () => void }) {
  const last = room.circuit!.last!
  const { result, granted, power, target, to } = last
  const event = result.event
  const action = power ?? (target ? 'jam' : granted!)
  const scene = event ? tales[event][0] : actions[action]
  const body = storyText(room, last, id)
  const actor = room.players.find(p => p.id === last.id)!
  const round = storyRound(room)
  const Hour = night(round) ? MoonStar : Sun
  const Icon = action && powerIcon[action]
  const dialog = useRef<HTMLElement>(null)
  const [folded, fold] = useState(false)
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
      className="play-card story-card" data-folded={folded || undefined} data-effect={event ?? action} data-result={last.n}>
      {folded && <Reopen title={title} open={() => fold(false)} />}
      <small><Hour />{last.id !== id && last.name + ' · '}{routeOf(room).tiles[to].name} · {clockHour(round)}h<Fold close={() => fold(true)} /></small>
      <h2 id="story-title">{title}</h2>
      <div id="story-body">
        {body && <p>{body}</p>}
        {last.notice && <p className="story-action" data-award={granted}>
          {Icon && <Icon />}{last.notice}
        </p>}
        {!!result.extra && <p className="space-detail">{last.name} {power === 'boat' ?
          'terminou a jogada ' : 'avançou mais ' + stepsText(result.extra) + ' e parou '}{place(actor.pos, routeOf(room))}.</p>}
        {last.effects?.map(effect => {
          const q = room.players.find(p => p.id === effect.id)!
          if (!effect.steps && !effect.coins) return <p className="space-detail" key={q.id}>{q.name} voltou à casa de onde saiu.</p>
          return <p className="space-detail" key={q.id}>{q.name} {effect.steps ? 'parou ' + place(q.pos, routeOf(room)) : ''}
            {!!effect.coins && (effect.steps ? ' e ganhou ' : 'ganhou ') + coins(effect.coins)}.</p>
        })}
        <p className="story-coins"><i className="circuit-coin" />{outcome(last, room)}</p>
      </div>
      <button className="gold" onClick={dismiss}>Continuar</button>
    </section>
  </>
}
