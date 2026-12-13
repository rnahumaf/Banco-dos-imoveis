import {
  ArrowUpLeft,
  ArrowUpRight,
  BadgeDollarSign,
  Building2,
  Dices,
  Dice5,
  Gavel,
  HandCoins,
  HousePlus,
  Landmark,
  MapPin,
  Pickaxe,
  Signpost,
  Stamp,
  Ticket,
  TriangleAlert,
  Wallet,
} from 'lucide-react'
import {
  arrears,
  bill,
  nextTaxRound,
  board,
  shortcutFare,
  strollReward,
  festivalReward,
  wonFestival,
  festival,
  islandNames,
  money,
  operations,
  redemption,
  regionOf,
  rent,
  stamps,
  tax,
  value,
  worth,
  type Action,
  type Room,
  type Player,
  stars,
  maxStars,
} from '../shared/game'
import { Ownership, Rating } from './rating'
import { places } from './places'
import { Seal } from './seal'
import { directions, remaining, type Way } from '../shared/routes'

type Props = { g: Room; move: (a: Action) => void; busy: boolean }
export function PropertyOps({ g, move, busy, tile }: Props & { tile: number }) {
  const p = g.players[g.turn]
  const lot = g.lots[tile]
  const choices = operations(g, tile)
  const loan = choices.find((o) => o.type === 'mortgage')
  return (
    <div className="operations">
      {stars(lot) === maxStars && <p className="max-rating">O imóvel já tem o máximo de 3 estrelas.</p>}
      {choices.map((o) => {
        const Icon = { redeem: BadgeDollarSign, mortgage: Landmark, improve: HousePlus, repair: Pickaxe }[
          o.type
        ]
        return (
          <button
            key={o.type}
            className={o.type === 'mortgage' ? 'ivory' : 'green'}
            onClick={() => move({ type: o.type, tile })}
            disabled={busy || o.price > p.cash}
          >
            <Icon />
            <span>
              {o.label}
              {o.type === 'improve' && (
                <small className="upgrade-preview">
                  {stars(lot) + 1} estrelas · Aluguel {money(rent(g, tile, { ...lot, level: lot.level + 1 }))}
                </small>
              )}
            </span>
            <b>
              {o.price < 0 ? '+ ' : ''}
              {money(Math.abs(o.price))}
            </b>
          </button>
        )
      })}
      {loan ? (
        <p>
          A hipoteca suspende o aluguel até você quitar {money(redemption(-loan.price))}. O IPTU continua.
        </p>
      ) : lot.mortgage ? (
        <p>Quite a hipoteca para voltar a administrar o imóvel.</p>
      ) : null}
    </div>
  )
}
export function DirectionButtons({
  g,
  move,
  busy,
  mine,
  preview,
}: Props & { mine: boolean; preview: (w?: Way) => void }) {
  const left = remaining(g.last!)
  return (
    <div className="route-picker">
      <strong>
        <Signpost />
        {mine ? 'Escolha a direção' : 'Escolhendo a direção'} · {left} {left === 1 ? 'passo' : 'passos'}
      </strong>
      <div className="split">
        {directions.map((name, i) => {
          const way = i as Way
          return (
            <button
              className={'path-' + i}
              aria-description={
                way ? 'Atalho, quatro casas por ' + money(shortcutFare) : 'Via principal, seis casas, grátis'
              }
              key={i}
              disabled={!mine || busy}
              onPointerEnter={() => preview(way)}
              onPointerLeave={() => preview()}
              onFocus={() => preview(way)}
              onBlur={() => preview()}
              onClick={() => {
                preview()
                move({ type: 'route', way })
              }}
            >
              {i ? <ArrowUpRight /> : <ArrowUpLeft />}
              {name}
            </button>
          )
        })}
      </div>
      <div className="ways">
        <span>6 casas · Grátis</span>
        <span>4 casas · {money(shortcutFare)}</span>
      </div>
      {mine && g.players[g.turn].cash < shortcutFare && (
        <p>A parte da tarifa que faltar sai do próximo bônus de volta.</p>
      )}
    </div>
  )
}
export function Decision({
  g,
  move,
  busy,
  mine,
  demo,
  preview,
}: Props & { mine: boolean; demo: boolean; preview: (w?: Way) => void }) {
  const p = g.players[g.turn],
    i = p.pos,
    t = board[i],
    lot = g.lots[i]
  const owner = g.players.find((o) => o.id === lot?.owner)
  const amount = rent(g, i, lot ?? { owner: p.id, level: 0 })
  if (g.stage === 'route' && g.last) return <DirectionButtons {...{ g, move, busy, mine, preview }} />
  if (g.stage === 'roll')
    return mine ? (
      <>
        <div className="location-line">
          <Seal index={i} />
          <div>
            <strong>{t.name}</strong>
            <p>
              {places[i].name} · {islandNames[regionOf(i)]}
            </p>
            {owner && <Ownership owner={owner} lot={lot} />}
          </div>
        </div>
        <div className="roll-modes">
          <button
            className="gold"
            aria-label="Lançar dados"
            aria-description="Dois dados, de 2 a 12 casas"
            disabled={busy}
            onClick={() => move({ type: 'roll' })}
          >
            <span>
              <Dices />
              Lançar dados
            </span>
            <small>2 a 12 casas</small>
          </button>
          <button
            className="ivory"
            aria-label="Passeio"
            aria-description={'Um dado, de 1 a 6 casas. Receba ' + money(strollReward)}
            disabled={busy}
            onClick={() => move({ type: 'roll', dice: 1 })}
          >
            <span>
              <Dice5 />
              Passeio
            </span>
            <small>1 dado · +{money(strollReward)}</small>
          </button>
        </div>
      </>
    ) : (
      <p>
        {demo
          ? 'O computador está jogando…'
          : p.name + ' está em ' + t.name + '. A vez passa quando a jogada terminar ou o prazo acabar.'}
      </p>
    )
  return (
    <>
      <div className="offering" style={{ borderLeftColor: places[i].tint }}>
        <small>
          {g.stage === 'buy'
            ? t.city
            : g.stage === 'manage'
              ? mine
                ? 'Seu imóvel'
                : 'Visita do proprietário'
              : 'Aluguel devido'}
        </small>
        <h3 className="offer-title">
          <Seal index={i} />
          {t.name}
        </h3>
        <p>
          Par {places[i].symbol} · {board[places[i].pair!].short}
        </p>
        <p>
          {owner ? (
            <Ownership owner={owner} lot={lot} />
          ) : (
            <>
              <b>{money(t.price)}</b> · <Rating lot={{ level: 0, owner: p.id }} />
            </>
          )}
        </p>
        <p>
          Aluguel <b>{money(amount)}</b>
          {!lot && amount > rent(g, i) && ' com o par'}
        </p>
        <p>IPTU {money(tax(g, i))} a cada 2 rodadas</p>
      </div>
      {mine && g.stage === 'buy' && (
        <div className="split">
          <button className="gold" disabled={busy} onClick={() => move({ type: 'buy' })}>
            <Building2 />
            Comprar
          </button>
          <button className="ivory" disabled={busy} onClick={() => move({ type: 'pass' })}>
            <Gavel />
            Leiloar
          </button>
        </div>
      )}
      {mine && g.stage === 'manage' && (
        <>
          <PropertyOps {...{ g, move, busy }} tile={i} />
          <button className="text" disabled={busy} onClick={() => move({ type: 'pass' })}>
            Manter como está
          </button>
        </>
      )}
      {mine && g.stage === 'rent' && (
        <>
          <button className="gold" disabled={busy || p.cash < amount} onClick={() => move({ type: 'pay' })}>
            <HandCoins />
            Pagar {money(amount)}
          </button>
          <p className="delinquency">
            {p.cash < amount ? 'Saldo insuficiente. ' : ''}Se não pagar, um desastre{' '}
            {lot.damage ? 'interdita o imóvel' : 'reduz o aluguel pela metade'} e você assume uma dívida de{' '}
            {money(arrears(amount, i))}. O seguro paga o aluguel ao dono. A dívida inclui o reparo.
          </p>
          <button className="ivory" disabled={busy} onClick={() => move({ type: 'default' })}>
            <TriangleAlert />
            Não pagar
          </button>
        </>
      )}
    </>
  )
}
export function Portfolio({ g, me }: { g: Room; me: Player }) {
  const taxes = bill(g, me.id)
  const next = nextTaxRound(g, me)
  const owned = Object.keys(g.lots)
    .map(Number)
    .filter((i) => g.lots[i].owner === me.id)
  const estimate = owned.reduce((s, i) => s + value(g, i), 0)
  return (
    <>
      <section className="portfolio">
        <div>
          <span>Patrimônio líquido</span>
          <strong>{money(worth(g, me))}</strong>
        </div>
        <div>
          <span>Saldo</span>
          <b>{money(me.cash)}</b>
        </div>
        <div>
          <span>Imóveis após danos e hipotecas</span>
          <b>{money(estimate)}</b>
        </div>
        <div>
          <span>Dívidas de aluguel e atalhos</span>
          <b>{money(me.debt ?? 0)}</b>
        </div>
        {g.status !== 'finished' && next <= g.rounds && (
          <div>
            <span>IPTU estimado · rodada {next}</span>
            <b>{money(taxes)}</b>
          </div>
        )}
      </section>
      <div className="passport">
        <p>
          Festival em {islandNames[festival(g.round)]} · Rodadas {g.round - (g.round % 2 === 0 ? 1 : 0)} e{' '}
          {g.round + (g.round % 2)}.{' '}
          {wonFestival(me, g.round)
            ? 'Você já recebeu o prêmio desta edição.'
            : 'Termine uma jogada na ilha para ganhar ' + money(festivalReward) + ' uma vez por edição.'}
        </p>
        <h3>
          <Stamp />
          Passaporte das ilhas
        </h3>
        <div>
          {islandNames.map((name, i) => (
            <span key={i} className={stamps(me).includes(i) ? 'stamped' : ''}>
              <Ticket />
              {name}
            </span>
          ))}
        </div>
        <p>
          {stamps(me).length === 4
            ? 'Passaporte completo. Você recebeu R$ 240.'
            : 'Termine uma jogada em cada ilha para receber R$ 240.'}
        </p>
      </div>
    </>
  )
}
export function EconomyBar({ g, me, open }: { g: Room; me: Player; open: () => void }) {
  const next = nextTaxRound(g, me)
  return (
    <button className="economy" onClick={open} aria-label="Ver patrimônio e passaporte">
      <span>
        <Ticket />
        Festival · {islandNames[festival(g.round)]}
        <b>Aluguel +25%</b>
      </span>
      <span>
        <MapPin /> {wonFestival(me, g.round) ? 'Festival visitado' : '1ª visita ao festival'}
        <b>{wonFestival(me, g.round) ? 'Prêmio recebido' : '+' + money(festivalReward)}</b>
      </span>
      <span>
        <Stamp />
        {stamps(me).length}/4 ilhas{' '}
        <b>
          {me.debt ? (
            <>
              <Wallet />
              Dívida {money(me.debt)}
            </>
          ) : next <= g.rounds ? (
            'IPTU ' + money(bill(g, me.id)) + ' · Rod. ' + next
          ) : (
            'Sem outro IPTU'
          )}
        </b>
      </span>
    </button>
  )
}
