import { useState, type ReactNode } from 'react'
import {
  ArrowRight,
  Check,
  ChevronRight,
  CirclePlus,
  Crown,
  History,
  LogOut,
  Mail,
  Send,
  Star,
  Trash2,
  Trophy,
  UserPlus,
  UserRoundMinus,
  Users,
  X,
} from 'lucide-react'
import type { Contact, Home, Summary } from '../shared/api'
import { avatarOf, duration, type Player, type Room } from '../shared/game'
import { circuitLaps, lapBonus } from '../shared/circuit'
import { Share, type Show } from './common'
import { CharacterPicker, CharacterPortrait } from './characters'

export function Lobby({
  g,
  id,
  show,
  kick,
  start,
  choose,
  busy,
}: {
  g: Room
  id: string
  show: Show
  kick: (p: Player) => void
  start: () => void
  choose: (avatar: number) => void
  busy: boolean
}) {
  const owner = g.admin === id
  const me = g.players.find((p) => p.id === id)!
  return (
    <main className="waiting">
      <section className="card stack">
        <div>
          <small>Sala privada · {g.circuit ? 'Circuito de Manaus' : g.manaus ? 'Legado de Manaus' : 'Tabuleiro anterior'}</small>
          <h2>{g.name}</h2>
          <p>
            {g.circuit ? circuitLaps + ' voltas' : g.manaus ? 'Sem limite de ciclos' : g.rounds + ' rodadas'} · {duration(g.hours)} por turno
          </p>
          {g.circuit && <p>{g.circuit.specials ? 'Jogue um dado e use até uma carta por turno.' : g.circuit.city?.die !== undefined ? 'Jogue o dado de 1 a 6.' : 'Avance de 1 a 5 casas.'} Cada volta vale {lapBonus} moedas{g.circuit.specials && ' e uma carta especial'}. Quem tiver mais moedas no fim vence.</p>}
          {g.manaus && <p>O legado exige um projeto reconhecido em Cultura, Natureza, Comunidade e Desenvolvimento.
            A cidade avalia os projetos depois que todos jogam. Quem concluir no mesmo ciclo divide a vitória.</p>}
        </div>
        <Share code={g.code} />
        <div className="spread">
          <h3>Jogadores ({g.players.length}/6)</h3>
          <button className="text" disabled={g.players.length === 6} onClick={() => show('invite')}>
            <UserPlus />
            Convidar
          </button>
        </div>
        <div className="list">
          {g.players.map((p) => (
            <div key={p.id} className="row">
              <CharacterPortrait player={p} />
              <b>
                {p.name}
                {p.id === id ? ' (você)' : ''}
              </b>
              {p.id === g.admin ? (
                <Crown className="crown" aria-label="Administrador" />
              ) : (
                owner && (
                  <button className="icon quiet red" aria-label={'Remover ' + p.name} onClick={() => kick(p)}>
                    <UserRoundMinus />
                  </button>
                )
              )}
            </div>
          ))}
        </div>
        <CharacterPicker selected={avatarOf(me)} choose={choose} busy={busy} />
        {owner ? (
          <>
            <button className="gold" disabled={busy || g.players.length < 2} onClick={start}>
              {g.players.length < 2 ? 'Aguardando mais um jogador' : 'Iniciar partida'}
              <ArrowRight />
            </button>
            <button className="text red" onClick={() => show('close')}>
              <Trash2 />
              Encerrar sala
            </button>
          </>
        ) : (
          <p className="notice">
            Assim que {g.players[0].name} iniciar a partida, o tabuleiro vai aparecer aqui.
          </p>
        )}
        {!g.circuit && (
          <button className="text" onClick={() => show('rules')}>
            Minhas regras automáticas
          </button>
        )}
      </section>
    </main>
  )
}
const date = (time: number) => new Date(time).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
export function RoomList({
  home,
  enter,
  show,
  decline,
}: {
  home: Home
  enter: (c: string) => void
  show: Show
  decline: (c: string) => void
}) {
  const current = home.rooms.filter((r) => r.status !== 'finished')
  return (
    <div className="stack">
      {home.invites.length > 0 && (
        <>
          <h3>Convites</h3>
          {home.invites.map((i) => (
            <div className="row" key={i.code}>
              <Mail />
              <div>
                <b>{i.name}</b>
                <p>Convite de {i.sender}{i.world === 'circuit' && ' · Circuito de Manaus'}</p>
              </div>
              <button onClick={() => enter(i.code)} className="mint">
                Entrar
              </button>
              <button className="icon quiet" aria-label="Recusar convite" onClick={() => decline(i.code)}>
                <X />
              </button>
            </div>
          ))}
        </>
      )}
      <h3>Em aberto</h3>
      {current.length === 0 ? (
        <p>Você não tem partidas abertas.</p>
      ) : (
        <div className="list">
          {current.map((r) => (
            <button className="row jump" key={r.code} onClick={() => enter(r.code)}>
              <div>
                <b>{r.name}</b>
                <p>
                  {r.world === 'circuit' && 'Circuito · '}
                  {r.status === 'lobby'
                    ? 'Sala de espera · ' + r.players.length + '/6'
                    : (r.current.id === home.user.id ? 'Sua vez' : 'Vez de ' + r.current.name) +
                      (r.world === 'circuit'
                        ? ' · Voltas ' + r.laps + '/' + circuitLaps
                        : r.rounds ? ' · Rodada ' + r.round + '/' + r.rounds : ' · Ciclo ' + r.round)}
                </p>
                {!!r.pendingProposals && (
                  <p>
                    <b>
                      {r.pendingProposals === 1
                        ? '1 proposta recebida'
                        : r.pendingProposals + ' propostas recebidas'}
                    </b>
                  </p>
                )}
              </div>
              {r.status === 'playing' && r.current.id === home.user.id && <span className="dot" />}
              <ChevronRight />
            </button>
          ))}
        </div>
      )}
      <button className="green" onClick={() => show('create')}>
        <CirclePlus />
        Criar sala
      </button>
      <button className="text" onClick={() => show('profile')}>
        <History />
        Histórico e amigos
      </button>
    </div>
  )
}
export function Contacts({ people, children }: { people: Contact[]; children: (c: Contact) => ReactNode }) {
  if (!people.length) return <p>Quando você jogar com outras pessoas, elas aparecerão aqui.</p>
  return (
    <div className="list">
      {[...people]
        .sort((a, b) => Number(b.friend) - Number(a.friend))
        .map((c) => (
          <div className="row" key={c.id}>
            <b className="avatar">{c.name[0].toUpperCase()}</b>
            <div>
              <b>{c.name}</b>
              <p>
                {c.games} {c.games === 1 ? 'partida' : 'partidas'} em comum
              </p>
            </div>
            {children(c)}
          </div>
        ))}
    </div>
  )
}
export function Profile({
  home,
  enter,
  signout,
  friend,
  rematch,
  show,
  verify,
}: {
  home: Home
  enter: (c: string) => void
  signout: () => void
  friend: (c: Contact) => void
  rematch: (ids: string[]) => void
  show: Show
  verify: () => void
}) {
  const [tab, setTab] = useState(0)
  const past = home.rooms.filter((r) => r.status === 'finished')
  const wins = past.filter((r) => r.winner?.id === home.user.id || r.winners?.some(p => p.id === home.user.id)).length
  return (
    <div className="stack">
      <div className="row profile">
        <b className="avatar">{home.user.name[0].toUpperCase()}</b>
        <div>
          <h3>{home.user.name}</h3>
          <p>{home.user.email}</p>
        </div>
      </div>
      {!home.user.verified && (
        <button className="mint" onClick={verify}>
          <Mail />
          Confirmar meu e-mail
        </button>
      )}
      <button className="spread notice" onClick={() => show('rooms')}>
        <span>
          Minhas salas{' '}
          {home.invites.length
            ? '· ' + home.invites.length + (home.invites.length === 1 ? ' convite' : ' convites')
            : ''}
        </span>
        <ChevronRight />
      </button>
      <div className="tabs">
        <button aria-pressed={!tab} onClick={() => setTab(0)}>
          <History />
          Histórico
        </button>
        <button aria-pressed={!!tab} onClick={() => setTab(1)}>
          <Users />
          Amigos
        </button>
      </div>
      {tab === 0 ? (
        <>
          <p>
            {past.length} {past.length === 1 ? 'partida concluída' : 'partidas concluídas'} · {wins}{' '}
            {wins === 1 ? 'vitória' : 'vitórias'}
          </p>
          {past.map((r) => (
            <div key={r.code} className="past">
              <button className="row jump" onClick={() => enter(r.code)}>
                <Trophy />
                <div>
                  <b>{r.name}</b>
                  <p>
                    {date(r.updated)} · {r.winner
                      ? (r.world === 'circuit' && (r.winners?.length ?? 0) > 1 ? 'Empate entre ' : 'Vitória de ') +
                        (r.winners?.map(p => p.name).join(' e ') || r.winner.name)
                      : 'Partida encerrada'}
                  </p>
                  <p>{r.players.map((p) => p.name).join(', ')}</p>
                </div>
                <ChevronRight />
              </button>
              <button
                className="text"
                onClick={() => rematch(r.players.filter((p) => p.id !== home.user.id).map((p) => p.id))}
              >
                <UserPlus />
                Convidar para outra partida
              </button>
            </div>
          ))}
        </>
      ) : (
        <>
          <p>Marque com a estrela os amigos que quer encontrar primeiro nos convites.</p>
          <Contacts people={home.contacts}>
            {(c) => (
              <>
                <button
                  className="icon quiet"
                  aria-label={(c.friend ? 'Desmarcar ' : 'Adicionar ') + c.name}
                  aria-pressed={c.friend}
                  onClick={() => friend(c)}
                >
                  <Star color={c.friend ? '#b47300' : 'currentColor'} fill={c.friend ? '#ffc62b' : 'none'} />
                </button>
                <button className="mint" onClick={() => rematch([c.id])}>
                  Convidar
                </button>
              </>
            )}
          </Contacts>
        </>
      )}
      <button className="text red" onClick={signout}>
        <LogOut />
        Sair da conta
      </button>
    </div>
  )
}
export function InvitePanel({
  home,
  g,
  verify,
  send,
  busy,
}: {
  home: Home
  g: Room
  verify: () => void
  send: (target: { email: string } | { target: string }) => Promise<boolean>
  busy: boolean
}) {
  const [tab, setTab] = useState(0)
  const [sent, setSent] = useState<string[]>([])
  const people = home.contacts.filter((c) => !g.players.some((p) => p.id === c.id))
  const invite = async (id: string) => {
    if (await send({ target: id })) setSent((prev) => [...prev, id])
  }
  const action = (id: string) => (
    <button className="mint" disabled={busy || sent.includes(id)} onClick={() => invite(id)}>
      {sent.includes(id) ? (
        <>
          <Check />
          Enviado
        </>
      ) : (
        'Convidar'
      )}
    </button>
  )
  function history(r: Summary) {
    return r.players.filter((p) => people.some((c) => c.id === p.id))
  }
  const past = home.rooms.filter((r) => r.status === 'finished' && history(r).length)
  return (
    <div className="stack">
      <Share code={g.code} />
      <div className="tabs">
        {['E-mail', 'Amigos', 'Histórico'].map((s, i) => (
          <button key={s} aria-pressed={i === tab} onClick={() => setTab(i)}>
            {s}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        home.user.verified ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const form = e.currentTarget
              if (await send({ email: String(new FormData(form).get('email')) })) form.reset()
            }}
          >
            <label>
              E-mail de quem vai jogar
              <input required name="email" type="email" placeholder="amigo@exemplo.com" />
            </label>
            <button disabled={busy} className="green">
              <Send />
              Enviar convite
            </button>
          </form>
        ) : (
          <>
            <p>
              Confirme seu e-mail para enviar convites por e-mail. Você já pode compartilhar o link ou
              convidar pelo jogo.
            </p>
            <button className="green" onClick={verify}>
              <Mail />
              Enviar confirmação
            </button>
          </>
        )
      ) : tab === 1 ? (
        <Contacts people={people}>{(c) => action(c.id)}</Contacts>
      ) : past.length ? (
        past.map((r) => (
          <div key={r.code}>
            <h3>
              {r.name} · {date(r.updated)}
            </h3>
            {history(r).map((p) => (
              <div className="row" key={p.id}>
                <b>{p.name}</b>
                {action(p.id)}
              </div>
            ))}
          </div>
        ))
      ) : (
        <p>Nenhum outro jogador no histórico de partidas concluídas.</p>
      )}
    </div>
  )
}
