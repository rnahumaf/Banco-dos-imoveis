import { Luggage, Undo2 } from 'lucide-react'
import { money } from '../shared/game'
import type { Setting, workAt } from '../shared/venues'

export type Puzzle = NonNullable<ReturnType<typeof workAt>>
type Props = {
  game: Puzzle
  picks: number[]
  setting: Setting
  city: boolean
  choose: (option: number | 'undo') => void
}

export const activities: Record<Setting, [title: string, summary: string, citySummary?: string]> = {
  theater: ['Luzes do palco', 'Escolha entre o cachê agora e um bônus no próximo aluguel recebido.'],
  coffee: ['Pedido no balcão', 'Venda a bebida ou leve o café para ganhar mais passos.'],
  agency: ['Uma sala para cada cliente', 'Escolha um desconto no IPTU ou na próxima melhoria.'],
  station: [
    'Malas para o trem',
    'Compre passes ou ganhe mais na volta.',
    'Pague por um desconto na próxima melhoria ou ganhe mais na volta.',
  ],
  market: ['Encomenda da feira', 'Receba pela entrega ou aumente o ganho do próximo Passeio.'],
  atelier: ['Luzes da oficina', 'Receba pelo serviço ou reserve material para uma melhoria.'],
  harbor: [
    'Embarque das malas',
    'Receba pelo frete ou ganhe um passe para o atalho.',
    'Receba pelo frete ou ganhe desconto na próxima melhoria.',
  ],
  gallery: ['Monte a exposição', 'Receba pela montagem ou ganhe mais no próximo aluguel.'],
  plaza: ['Luzes da festa', 'Receba pela festa ou contrate cobertura para o próximo aluguel.'],
}

function lightName(setting: Setting) {
  return setting === 'theater' ? 'os refletores' : 'as lâmpadas'
}

function task({ game, picks, setting, choose }: Props) {
  const available = (i: number) => game.available.includes(i)
  if (game.kind === 'lights')
    return (
      <>
        <p>Acenda {lightName(setting)}. Cada botão também troca a luz dos números vizinhos.</p>
        <div className="venue-keys">
          {game.lit.map((lit, i) => (
            <button key={i} aria-pressed={lit} onClick={() => choose(i)} disabled={game.done}>
              {i + 1} · {lit ? 'Aceso' : 'Apagado'}
            </button>
          ))}
        </div>
      </>
    )
  if (game.kind === 'pour')
    return (
      <>
        <p>
          Prepare {game.volume} ml com {game.ratio}. Comece pelo café e termine com {game.foam} ml de
          espuma.
        </p>
        <div className="venue-keys">
          {['Café', 'Leite', 'Espuma'].map((name, i) => (
            <button key={i} onClick={() => choose(i)} disabled={!available(i)}>
              <span>
                {name} <b>+{game.sizes[i]} ml</b>
              </span>
            </button>
          ))}
        </div>
        <div className="venue-dose" aria-hidden="true">
          {picks.map((n, i) => (
            <span key={i} data-dose={n} style={{ width: (game.sizes[n] * 100) / game.volume + '%' }} />
          ))}
        </div>
      </>
    )
  if (game.kind === 'match')
    return (
      <>
        <p>
          {setting === 'agency'
            ? 'Distribua as salas na ordem dos clientes.'
            : 'Escolha uma parede para cada obra, na ordem da lista.'}
        </p>
        <ol className="venue-order">
          {game.requests.map((text, i) => (
            <li key={text} aria-current={picks.length === i ? 'step' : undefined}>
              {text}
              {picks[i] !== undefined && <strong> · {game.spaces[picks[i]].split(' · ')[0]}</strong>}
            </li>
          ))}
        </ol>
        <div className="venue-keys">
          {game.spaces.map((space, i) => (
            <button
              key={space}
              aria-pressed={picks.includes(i)}
              disabled={!available(i)}
              onClick={() => choose(i)}
            >
              <span>
                {space.split(' · ').map((part) => (
                  <b key={part}>{part}</b>
                ))}
              </span>
            </button>
          ))}
        </div>
      </>
    )
  if (game.kind === 'route')
    return (
      <>
        <p>
          Leve as duas malas {setting === 'station' ? 'ao trem' : 'ao portão'} sem repetir casas nem andar
          na diagonal.
        </p>
        <div className="venue-keys venue-track">
          {Array.from({ length: 9 }, (_, i) => {
            const step = game.path.indexOf(i)
            const here = game.path.at(-1) === i
            const bag = game.bags.includes(i)
            const label =
              step === 0
                ? 'Saída'
                : step > 0
                  ? step + 'º passo'
                  : bag
                    ? 'Mala'
                    : i === game.finish
                      ? setting === 'station'
                        ? 'Trem'
                        : 'Portão'
                      : String(i + 1)
            return (
              <button
                key={i}
                aria-label={'Casa ' + (i + 1) + ' · ' + label}
                disabled={!available(i)}
                aria-current={here ? 'step' : undefined}
                aria-pressed={step >= 0}
                onClick={() => choose(i)}
              >
                {bag && <Luggage aria-hidden="true" />}
                {label}
              </button>
            )
          })}
        </div>
      </>
    )
  return (
    <>
      <p>
        Escolha três caixas com {game.weight} kg no total. A encomenda pode custar até {money(game.limit)}.
      </p>
      <div className="venue-keys">
        {game.crates.map(({ name, kg, price }, i) => (
          <button
            key={name}
            aria-pressed={picks.includes(i)}
            disabled={!available(i)}
            onClick={() => choose(i)}
          >
            <span>
              {name}
              <b>
                {kg} kg · {money(price)}
              </b>
            </span>
          </button>
        ))}
      </div>
    </>
  )
}

function progress(game: Puzzle) {
  if (game.done) return 'Tudo pronto! Abra os ganhos para escolher sua recompensa.'
  switch (game.kind) {
    case 'pour':
      return (
        game.current +
        ' ml · Café ' +
        game.used[0] +
        ' ml · Leite ' +
        game.used[1] +
        ' ml · Espuma ' +
        game.used[2] +
        ' ml'
      )
    case 'route':
      return game.bags.filter((i) => game.path.includes(i)).length + ' de 2 malas'
    case 'pack':
      return game.kg + ' kg · ' + money(game.price)
    case 'match':
      return 3 - game.available.length + ' de 3 reservas'
    case 'lights':
      return ''
  }
}

export function VenueGame(props: Props) {
  const { game, setting, city, picks, choose } = props
  const [, summary, citySummary] = activities[setting]
  const stuck = !game.done && !game.available.length
  const status = progress(game)
  const explain = !game.done && (!picks.length || game.kind === 'lights')
  return (
    <>
      {task(props)}
      <div className="venue-info" role="status">
        <p>
          {!explain && <strong>{status} </strong>}
          {stuck
            ? 'Confira o pedido e desfaça a última escolha.'
            : explain && <>{city && citySummary ? citySummary : summary} Só a confirmação encerra o passeio.</>}
        </p>
        {game.kind !== 'lights' && !game.done && picks.length > 0 && (
          <button className="venue-undo" onClick={() => choose('undo')}>
            <Undo2 />
            Desfazer
          </button>
        )}
      </div>
    </>
  )
}
