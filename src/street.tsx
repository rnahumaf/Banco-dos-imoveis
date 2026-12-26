import { useEffect, useState } from 'react'
import {
  Backpack,
  Menu,
  MapPin,
  MessageCircle,
  X,
  Map,
  Hand,
  Layers,
  Crosshair,
  Footprints,
  Dices,
  Dice5,
  ScrollText,
  Landmark,
  Music2,
  Store,
  Calculator,
  PartyPopper,
  KeyRound,
  Navigation,
  BookOpen,
  Volume2,
  Settings2,
  LogOut,
  Building2,
  TriangleAlert,
  ArrowUpLeft,
  ArrowUpRight,
  Clock3,
  Sparkles,
  Users,
  ChevronDown,
  Handshake,
  History,
  DoorOpen,
} from 'lucide-react'
import {
  board,
  festival,
  isCity,
  money,
  regionOf,
  rent,
  tax,
  strollReward,
  travelBudget,
  rentDue,
  type Action,
  type Room,
  type Player,
} from '../shared/game'
import {
  activityNames,
  offersFor,
  itemCost,
  residents,
  interventions,
  prize,
  taskReward,
  pendingTurn,
  type Visit,
} from '../shared/neighborhood'
import { adjustedSteps, activePerks } from '../shared/attractions'
import { journeys, totalSteps } from '../shared/routes'
import { venueAt } from '../shared/venues'
import { Modal, type Show } from './common'
import { Ownership } from './rating'
import { Attraction, PerkList, routeInfo } from './attraction'
import type { Perspective } from './board'
import { Itinerary, TripCosts } from './itinerary'
import { onArrival } from '../shared/market'
import { MarketDetails } from './market'
import { received } from './recap'
import './street.css'

type Props = {
  greet: (title: string, text: string) => void
  talking: boolean
  near: boolean
  flat: boolean
  unread: number
  go: (index: number) => void
  center: () => void
  perspective: Perspective
  changeView: (p: Perspective) => void
  g: Room
  busy: boolean
  move: (action: Action) => void
  show: Show
  map: () => void
  exit: () => void
  panel: string | null
}
const kinds = { market: Store, notes: Music2, sums: Calculator, square: PartyPopper }
const range = (dice: number, p: Player) => {
  const a = adjustedSteps(dice, p.perks),
    b = adjustedSteps(6 * dice, p.perks)
  return (a === b ? String(a) : a + ' a ' + b) + ' casas'
}
export function Mission({ p }: { p: Player }) {
  const m = p.mission
  return m ? (
    <div className="attraction">
      <strong>
        <ScrollText />
        {residents[m.from][3]}
      </strong>
      <p>
        Pare em {board[m.target].name} para entregar a missão e receber {money(taskReward)}.
      </p>
    </div>
  ) : (
    <p>Converse com um morador para aceitar uma missão.</p>
  )
}
type Dialog =
  'menu' | 'bag' | 'list' | 'talk' | 'special' | 'buy' | 'event' | 'deal' | 'fork' | 'visit' | 'pass'
export function Street({
  greet,
  talking,
  g,
  move,
  busy,
  show,
  map,
  exit,
  panel,
  near,
  flat,
  unread,
  go,
  center,
  perspective,
  changeView,
}: Props) {
  const p = g.players[g.turn],
    w = g.walk,
    t = p.pos,
    lot = g.lots[t],
    place = board[t]
  const owner = g.players.find((q) => q.id === lot?.owner)
  const city = isCity(g)
  const offers = offersFor(city)
  const journeyTo = journeys[t]?.to ?? t
  const [name, role, kind, task, destination, line] = residents[t],
    Icon = kinds[kind]
  const game = kind === 'notes' || kind === 'sums'
  const [dialog, set] = useState<Dialog | null>(null),
    [option, choose] = useState(0),
    [open, reveal] = useState(true)
  const aerial = !flat && perspective !== 'third'
  const extension = !!(w && g.last && pendingTurn(w, g.last))
  const funds = travelBudget(g, dialog === 'visit')
  const end = dialog === 'visit' ? journeyTo : t
  const due = g.lots[end] && g.lots[end].owner !== p.id ? rentDue(g, { ...p, pos: end }) : 0
  const festivalRent = city && festival(g.round) === regionOf(end)
  const pass = !!(!lot && place.price)
  const pending = received(g, p.id).length
  const venue = venueAt(t)
  useEffect(() => {
    if (!pass && (dialog === 'buy' || dialog === 'pass')) set('talk')
  }, [pass, dialog])
  const action = pass
    ? 'Comprar · ' + money(place.price)
    : owner?.id === p.id
      ? 'Administrar'
      : journeys[t]
        ? 'Viajar'
        : due
          ? 'Aluguel · ' + money(due)
          : 'Parar aqui'
  const first = () => {
    if (dialog || busy || panel) return
    if (w && !near) {
      go(w.index)
      return
    }
    reveal(true)
    if (w) {
      if (p.mission?.target === t)
        greet('Você chegou!', 'Confirme a parada para concluir a missão e receber ' + money(taskReward) + '.')
      else if (p.completed?.includes(t))
        greet(
          'Que bom ver você!',
          'Obrigado por concluir a missão ' + task + '. Hoje temos outra atividade por aqui.',
        )
      else if (p.mission)
        greet(
          place.name,
          'Sua missão continua em ' +
            board[p.mission.target].name +
            '. Se quiser ficar por aqui, veja o que temos hoje.',
        )
      else greet(task, line)
    }
    set(w ? 'talk' : 'list')
  }
  const submit = (a: Action) => {
    if (!busy) {
      set(null)
      reveal(true)
      move(a)
    }
  }
  const visit = (mode: Visit) => submit({ type: 'visit', mode, option })
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.repeat ||
        panel ||
        dialog ||
        document.querySelector('dialog[open]')
      )
        return
      if (e.code === 'KeyF') first()
      if (e.code === 'KeyV' && !flat) changeView(aerial ? 'third' : 'above')
      if (e.key === 'Escape') reveal(!open)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const title = {
    menu: g.name,
    bag: 'Minha mochila',
    list: 'Casas liberadas',
    talk: name + ' · ' + role,
    special: activityNames[kind],
    event: interventions[option]?.name,
    deal: offers[option]?.name,
    buy: place.name,
    visit: place.name,
    pass: 'Passar a vez',
    fork: 'Escolha a direção',
  }
  const hint =
    p.mission?.target === t
      ? 'Missão · +R$ 60 na parada'
      : due
        ? 'Aluguel devido · ' + money(due)
        : place.price
          ? 'Aluguel ' + money(rent(g, t)) + ' · IPTU ' + money(tax(g, t))
          : journeys[t]
            ? 'Viagem para ' + board[journeys[t].to].short
            : 'Escolha uma atividade'
  const menu: Show = (key, tile) => {
    set(null)
    show(key, tile)
  }
  const enter = () => {
    changeView('third')
    submit({ type: 'door', tile: t, enter: true })
  }
  const home = () => {
    set(null)
    map()
  }
  const effects = activePerks(p.perks)
  const lock = busy
  const planning = dialog === 'list' && w && g.last
  const deciding = dialog && ['special', 'event', 'deal', 'talk', 'visit', 'pass', 'buy'].includes(dialog)
  const wallet = money(p.cash)
  return (
    <section className="street-view" aria-label="Na calçada">
      <header className="street-head">
        <button onClick={() => set('bag')} aria-label={'Minha mochila · ' + wallet}>
          <Backpack />
          {wallet}
        </button>
        <span>
          Rodada {g.round}/{g.rounds}
        </span>
        <button
          onClick={() => set('menu')}
          aria-label="Menu da partida"
          aria-description={unread ? 'Você tem novas propostas.' : undefined}
        >
          <Menu />
          {unread > 0 && (
            <b className="new-proposals" role="status">
              {unread}
            </b>
          )}
        </button>
      </header>
      <div className="street-label">
        <MapPin />
        Casa {t + 1} · {place.name}
      </div>
      {!flat && (
        <button className="vision" onClick={() => changeView(aerial ? 'third' : 'above')}>
          <Layers />
          {aerial ? '3ª pessoa' : 'Superior'}
        </button>
      )}
      {aerial && (
        <button
          className="scan"
          aria-pressed={perspective === 'xray'}
          onClick={() => changeView(perspective === 'xray' ? 'above' : 'xray')}
        >
          Raio-X
        </button>
      )}
      {w && !flat && !aerial && near && (
        <button
          aria-label={'Conversar com ' + name}
          data-npc=""
          className="npc-touch"
          disabled={busy}
          onClick={first}
        >
          <MessageCircle />
          {name} · {role}
        </button>
      )}
      {!w && open && !aerial && (
        <div className="speech" aria-live="polite">
          <div className="who">
            <b>Sua vez</b>

            <button aria-label="Fechar conversa" onClick={() => reveal(false)}>
              <X />
            </button>
          </div>
          <>
            <p>{effects[0] ?? 'Os dados liberam casas da rua.'}</p>
            <button
              aria-label="Lançar dados"
              className="main-choice"
              disabled={busy}
              onClick={() => submit({ type: 'roll', free: true })}
            >
              <Dices />
              Lançar dados
            </button>
            <button
              aria-label="Passeio"
              className="buy-choice"
              disabled={busy}
              onClick={() => submit({ type: 'roll', dice: 1, free: true })}
            >
              <Dice5 />
              Passeio · +{money(strollReward + (p.perks?.stroll ?? 0))}
            </button>
          </>
        </div>
      )}
      {w && g.last ? (
        <div className="walk-rail">
          <button disabled={busy} onClick={() => set('list')} aria-label="Casas liberadas">
            <Footprints />
            {w.tiles.length} {w.tiles.length === 1 ? 'liberada' : 'liberadas'}
          </button>
          {extension && near && (
            <button onClick={() => set('fork')} disabled={busy}>
              <ArrowUpRight />
              Escolher caminho
            </button>
          )}
        </div>
      ) : (
        !aerial && (
          <button className="street-tip" onClick={() => set('list')}>
            <Footprints />
            Dois dados · {range(2, p)}
            <ChevronDown />
          </button>
        )
      )}
      <footer className="street-foot">
        {!flat && (
          <button aria-label="Centralizar câmera" onClick={center}>
            <Crosshair />
          </button>
        )}
        <button
          className="focus"
          onClick={() => {
            if (!w && aerial) changeView('third')
            else if (!w && !open) reveal(true)
            else first()
          }}
          disabled={lock}
        >
          <Hand />
          {w ? (near ? 'Interagir' : 'Aproximar') : aerial || !open ? 'Ver dados' : 'Como andar'}
        </button>
        <button aria-label="Mochila" onClick={() => set('bag')}>
          <Backpack />
        </button>
      </footer>
      {planning && !talking && (
        <Modal guide close={() => set(null)} title={title.list}>
          <Itinerary
            {...{ g, busy, near, go, enter }}
            show={menu}
            close={() => set(null)}
            pass={pass && near ? () => set('pass') : undefined}
            fork={extension && near ? () => set('fork') : undefined}
          />
        </Modal>
      )}
      {dialog && !planning && !talking && (
        <Modal key={dialog} close={() => set(null)} title={title[dialog]}>
          <div className="stack street-actions">
            {deciding && (
              <>
                <TripCosts budget={funds} direct={dialog === 'visit'} />
                {due > 0 && (
                  <p>
                    <TriangleAlert />A parada também cobra {money(due)} de aluguel.
                    {festivalRent && ' O festival do bairro aumenta o aluguel em 25%.'}
                  </p>
                )}
                {p.mission?.target === end && (
                  <p>
                    <Sparkles />A missão rende {money(taskReward)} nesta parada.
                  </p>
                )}
              </>
            )}
            {dialog === 'menu' && (
              <>
                <p>
                  <Users />
                  {p.name} · Rodada {g.round}/{g.rounds}
                </p>
                {g.deadline && g.code !== 'treino' && (
                  <p>
                    <Clock3 />
                    Turno até {new Date(g.deadline).toLocaleString('pt-BR')}
                  </p>
                )}
                <button className="green" onClick={home}>
                  <Map />
                  Painel da partida
                </button>
                <button className="ivory" onClick={() => menu('proposals')}>
                  <Handshake />
                  Propostas{pending > 0 && ' · ' + pending}
                  {unread > 0 && (
                    <b className="new-proposals">
                      {unread} {unread === 1 ? 'nova' : 'novas'}
                    </b>
                  )}
                </button>
                <button className="ivory" onClick={() => menu('recap')}>
                  <History />
                  Desde sua vez
                </button>
                <button className="ivory" onClick={() => menu('assets')}>
                  <Building2 />
                  Meus imóveis
                </button>
                <button className="ivory" onClick={() => menu('rules')}>
                  <Settings2 />
                  Regras automáticas
                </button>
                <button className="ivory" onClick={() => menu('audio')}>
                  <Volume2 />
                  Som e música
                </button>
                <button className="ivory" onClick={() => menu('help')}>
                  <BookOpen />
                  Como jogar
                </button>
                <button className="text" onClick={exit}>
                  <LogOut />
                  Voltar ao início
                </button>
              </>
            )}
            {dialog === 'bag' && (
              <>
                <b>
                  {p.name} · {wallet}
                </b>
                <Mission p={p} />
                {!!p.completed?.length && <p>Missões concluídas · {p.completed.length}</p>}
                <PerkList player={p} />
                {g.report && (!g.report.personal || g.report.personal === p.id) && (
                  <p>
                    Última atividade · {g.report.title} · {g.report.detail}
                  </p>
                )}
                <button className="green" onClick={() => menu('assets')}>
                  <Landmark />
                  {city ? 'Meus imóveis' : 'Meus imóveis e passaporte'}
                </button>
              </>
            )}
            {dialog === 'list' && (
              <>
                <p>
                  Lance os dados e escolha a direção. Em Casas liberadas, toque no endereço para consultar a
                  ficha. Use Caminhar até lá para chegar e Interagir ou F para conversar.
                </p>
                {!flat && (
                  <p>
                    Arraste o personagem ou o lado esquerdo da tela para andar. Solte para parar. Arraste à
                    direita para girar a câmera. No teclado, use WASD ou as setas para andar e V para mudar a
                    vista.
                  </p>
                )}
                <p>
                  Dois dados · {range(2, p)}. Passeio · {range(1, p)} e +
                  {money(strollReward + (p.perks?.stroll ?? 0))}.
                </p>
                <p>
                  Converse com um morador para receber uma missão. A compra, a missão ou outra atividade
                  confirma a parada.
                </p>
                <button
                  className="green"
                  onClick={() => {
                    set(null)
                    reveal(true)
                  }}
                >
                  Voltar à rua
                </button>
              </>
            )}
            {dialog === 'talk' && (
              <>
                <strong>
                  {place.name} · Casa {t + 1}
                </strong>
                <p>{hint}</p>
                <button className="gold" disabled={lock} onClick={() => set(pass ? 'buy' : 'visit')}>
                  {pass ? <KeyRound /> : <Navigation />}
                  {action}
                </button>
                <button className="green" disabled={lock} onClick={enter}>
                  <DoorOpen />
                  Entrar · {venue.name}
                </button>
                <button className="ivory" onClick={() => set('special')}>
                  <Icon />
                  {activityNames[kind]}
                </button>
                {owner && owner.id !== p.id && (
                  <button className="ivory" disabled={lock} onClick={() => menu('proposals', t)}>
                    <Handshake />
                    Propor troca a {owner.name}
                  </button>
                )}
                {p.mission ? (
                  <>
                    <Mission p={p} />
                    {p.mission.target === t && (
                      <button className="green" onClick={() => set('visit')}>
                        Concluir na parada
                      </button>
                    )}
                  </>
                ) : p.completed?.includes(t) ? (
                  <p>Obrigado por concluir a missão {task}!</p>
                ) : (
                  <>
                    <strong>
                      {task} · {money(taskReward)}
                    </strong>
                    <p>
                      Aceitar confirma esta parada. Em outro turno, interaja em {board[destination].name} para
                      receber a recompensa.
                    </p>
                    <button
                      className="green"
                      onClick={() => visit('mission')}
                      disabled={busy || !!funds.shortfall}
                    >
                      <ScrollText />
                      Aceitar missão
                    </button>
                  </>
                )}

                {pass && (
                  <button className="text" onClick={() => set('pass')}>
                    Passar a vez
                  </button>
                )}
              </>
            )}
            {dialog === 'special' &&
              (game ? (
                <>
                  <p>
                    {kind === 'notes'
                      ? '“Misturei as notas do bis! Pode tocar de 1 a 6?”'
                      : '“Tenho nove peças. Encontre três que somem o número sorteado.”'}
                  </p>
                  <b>
                    {kind === 'notes' ? 15 : 24} segundos · Prêmio de {money(prize)}
                  </b>
                  <p>
                    Todos podem competir. A primeira solução correta ganha. Começar o desafio confirma sua
                    parada.
                  </p>
                  <button className="green" disabled={busy} onClick={() => visit('race')}>
                    <Clock3 />
                    Começar desafio
                  </button>
                </>
              ) : kind === 'market' ? (
                <>
                  <p>
                    São R$ 25 por uma tentativa. Cada item tem 30% de chance de funcionar. Se falhar, você
                    perde um passo no próximo turno.
                  </p>
                  {offers.map((item, i) => (
                    <button
                      key={i}
                      className="ivory"
                      onClick={() => {
                        choose(i)
                        set('deal')
                      }}
                    >
                      <Store />
                      <span>
                        {item.name}
                        <small>{item.info}</small>
                      </span>
                    </button>
                  ))}
                </>
              ) : (
                <>
                  <p>O evento acontece agora e confirma sua parada. Os efeitos também podem atingir você.</p>
                  {interventions.map((item, i) => (
                    <button
                      className="ivory"
                      key={i}
                      onClick={() => {
                        choose(i)
                        set('event')
                      }}
                    >
                      <PartyPopper />
                      {item.name} · {money(item.price)}
                    </button>
                  ))}
                </>
              ))}
            {dialog === 'deal' && (
              <>
                <p>{offers[option].info}.</p>
                <p>
                  Se o item falhar, você perde o valor e anda um passo a menos no próximo turno. Chance de
                  falha de 70%.
                </p>
                <button
                  className="green"
                  disabled={busy || funds.cash < itemCost}
                  onClick={() => visit('deal')}
                >
                  Tentar por {money(itemCost)}
                </button>
              </>
            )}
            {dialog === 'event' && (
              <>
                <p>{interventions[option].detail}</p>
                {option === 0 && !Object.values(g.lots).some((l) => (l.damage ?? 0) < 2) ? (
                  <p>Aguarde até haver ao menos um imóvel comprado e sem interdição.</p>
                ) : (
                  <button
                    className="green"
                    disabled={busy || !!funds.shortfall || funds.cash < interventions[option].price}
                    onClick={() => visit('event')}
                  >
                    Ativar por {money(interventions[option].price)}
                  </button>
                )}
              </>
            )}
            {dialog === 'buy' && pass && (
              <>
                <p>
                  {place.city} · Aluguel {money(rent(g, t, { owner: p.id, level: 0 }))} · IPTU{' '}
                  {money(tax(g, t))}
                  {festivalRent && ' · Aluguel com 25% a mais pelo festival do bairro'}
                </p>
                <p>
                  {funds.cash >= place.price
                    ? 'Após pagar o preço, sobram ' + money(funds.cash - place.price) + ' antes da atração.'
                    : 'Faltam ' + money(place.price - funds.cash) + ' para a compra.'}
                </p>
                <MarketDetails g={onArrival(g, t)} tile={t} />
                <Attraction tile={t} level={0} city={city} />
                <button
                  className="gold"
                  disabled={busy || funds.cash < place.price}
                  onClick={() => visit('buy')}
                >
                  <KeyRound />
                  Comprar por {money(place.price)}
                </button>
                <button className="text" onClick={() => set('pass')}>
                  Passar a vez
                </button>
              </>
            )}
            {dialog === 'visit' && (
              <>
                {owner ? (
                  <Ownership owner={owner} lot={lot} />
                ) : (
                  <p>{journeys[t]?.story ?? 'Ao confirmar, o jogo aplica o efeito desta casa.'}</p>
                )}
                {journeys[t] && !g.lots[journeyTo] && (
                  <p>
                    No destino, {board[journeyTo].name} está à venda por {money(board[journeyTo].price)}.
                  </p>
                )}
                <button className="green" disabled={busy} onClick={() => visit('enter')}>
                  {action}
                </button>
              </>
            )}
            {dialog === 'pass' && (
              <>
                <p>{place.name} continua à venda. Você encerra sua jogada nesta casa.</p>
                <button className="green" onClick={() => visit('pass')} disabled={busy}>
                  Passar
                </button>
              </>
            )}
            {dialog === 'fork' && w && g.last && (
              <>
                <p>
                  {totalSteps(g.last) - w.tiles.length === 1
                    ? 'Resta 1 passo'
                    : 'Restam ' + (totalSteps(g.last) - w.tiles.length) + ' passos'}
                  . O atalho encurta a volta em 2 passos. Você só paga se parar depois da bifurcação.
                </p>
                {([0, 1] as const).map((way) => {
                  const info = routeInfo(g, way)
                  return (
                    <button
                      key={way}
                      className={'path-' + way}
                      onClick={() => submit({ type: 'extend', way })}
                      disabled={busy}
                    >
                      {way ? <ArrowUpRight /> : <ArrowUpLeft />}
                      <span>
                        {way ? 'Direita' : 'Esquerda'} · {info.price}
                        <small>
                          {info.length} · {info.offers} · {info.rentals}
                        </small>
                        {info.market && <small>{info.market}</small>}
                      </span>
                    </button>
                  )
                })}
              </>
            )}
            {!funds.shortfall &&
              ((dialog === 'deal' && funds.cash < itemCost) ||
                (dialog === 'event' && funds.cash < interventions[option].price)) && (
                <p>Saldo insuficiente. Você terá {money(funds.cash)} ao parar aqui.</p>
              )}
            {deciding && (
              <button className="ivory" onClick={() => set(null)}>
                <Footprints />
                Continuar andando
              </button>
            )}
          </div>
        </Modal>
      )}
    </section>
  )
}
