import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Info, Mail, X } from 'lucide-react'
import { type Action, type Options, type Player, type Room } from '../shared/game'
import { codePattern, cleanCode, link, type Home } from '../shared/api'
import { credential } from '../shared/password'
import { api, ApiError, listenPractice, playDemo, practice, training } from './client'
import { chime, listenToAudio } from './audio'
import { usePlayback } from './usePlayback'
import { Challenge } from './challenge'
import {
  Auth,
  Create,
  Guide,
  Header,
  Hero,
  Join,
  Modal,
  Settings,
  SoundSettings,
  type AuthMode,
  type Panel,
} from './common'
import { InvitePanel, Lobby, Profile, RoomList } from './social'
import { Match } from './match'
import { Proposals } from './proposals'
import { Recap, useReturn } from './recap'
import { keepViewport, topOfApp } from './viewport'
import './styles.css'
import './guide.css'

const titles: Record<Panel, string> = {
  help: 'Como jogar',
  audio: 'Som e música',
  create: 'Criar sala',
  join: 'Entrar com código',
  rooms: 'Minhas salas',
  login: 'Entrar',
  signup: 'Criar conta',
  forgot: 'Recuperar senha',
  reset: 'Nova senha',
  profile: 'Meu perfil',
  invite: 'Convidar para jogar',
  rules: 'Regras automáticas',
  close: 'Encerrar sala?',
  kick: 'Remover jogador?',
  assets: 'Meus imóveis',
  proposals: 'Propostas',
  recap: 'Desde sua última vez',
  verify: 'Confirmar e-mail',
}
const initialCode = cleanCode(location.pathname.match(/^\/sala\/([^/]+)/)?.[1] ?? '')
const proof = location.hash.match(/^#(reset|verify)=([0-9a-f]{64})$/)
if (proof) history.replaceState(null, '', '/')
const route = (path: string) => {
  history.replaceState(null, '', path)
  topOfApp()
}

function App() {
  useEffect(keepViewport, [])
  useEffect(listenToAudio, [])
  const [home, setHome] = useState<Home | null>(null)
  const [room, setRoom] = useState<Room | null>(null)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [proposalTile, setProposalTile] = useState<number>()
  const [pending, setPending] = useState(initialCode)
  const [intention, setIntention] = useState<'create' | null>(null)
  const [remove, setRemove] = useState<Player | null>(null)
  const [notice, setNotice] = useState('')
  const [offline, setOffline] = useState(false)
  const [invitees, setInvitees] = useState<string[]>([])
  const serial = useRef(0)
  const timer = useRef<number | undefined>(undefined)
  const demo = room?.code === training
  const id = demo ? training : (home?.user.id ?? '')
  const liveRace = room?.stage === 'challenge' && room.race && !room.race.closed ? room.race : null
  const { unread, onRead } = useReturn(room, id, panel, show)
  const { cue, showing, advance, greet } = usePlayback(room, id, !!panel || !!liveRace)
  const presenting = showing?.code === room?.code && showing?.status !== 'lobby' ? showing : null
  useEffect(() => {
    if (!cue && presenting?.status === 'finished') chime('win')
  }, [presenting?.status, !!cue])
  function notify(message: string) {
    setNotice(message)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setNotice(''), 5500)
  }
  function show(p: Panel | null, tile?: number) {
    setNotice('')
    setProposalTile(p === 'proposals' ? tile : undefined)
    if (p === 'create' && !home) {
      setIntention('create')
      setPanel('signup')
    } else setPanel(p)
    if (!p) {
      setPending('')
      setIntention(null)
      setInvitees([])
      if (!room) route('/')
    }
  }
  function exit(toList = true) {
    serial.current++
    setBusy(false)
    setOffline(false)
    setRoom(null)
    show(null)
    route('/')
    if (home && toList && !demo) setPanel('rooms')
  }
  function enter(g: Room) {
    route(g.code === training ? '/treino' : link(g.code))
    setRoom(g)
    setPending('')
    setIntention(null)
    setPanel(null)
    setNotice('')
  }
  function updatePractice(next: Room) {
    setRoom((current) => (current?.code === training && next.version > current.version ? next : current))
  }
  useEffect(() => {
    if (!demo) return
    return listenPractice(updatePractice)
  }, [demo])
  async function startPractice(fresh = false) {
    const n = serial.current
    const next = await practice(fresh, fresh ? room?.version : undefined)
    if (n === serial.current) enter(next)
  }
  async function run(job: () => Promise<void>) {
    if (busy) return false
    setBusy(true)
    setNotice('')
    const n = ++serial.current
    try {
      await job()
      if (n !== serial.current) return false
      setOffline(false)
      return true
    } catch (e) {
      if (n !== serial.current) return false
      if (e instanceof ApiError && e.status === 401 && home) {
        setHome(null)
        if (!demo) {
          setPending(room?.code ?? '')
          setRoom(null)
        }
        setPanel('login')
      }
      if (e instanceof ApiError && e.status === 409 && room) {
        const refreshed = await (demo ? practice() : api<Room>('room', { code: room.code })).catch(() => null)
        if (n !== serial.current) return false
        if (refreshed) {
          if (demo) updatePractice(refreshed)
          else setRoom(refreshed)
          if (refreshed.status !== room.status) show(null)
        }
      }
      notify(e instanceof Error ? e.message : 'Tente novamente.')
      return false
    } finally {
      if (n === serial.current) setBusy(false)
    }
  }
  async function refresh() {
    const n = serial.current
    const data = await api<Home | null>('me')
    if (n !== serial.current) return null
    setHome(data)
    return data
  }
  async function openRoom(code: string, user = home) {
    if (!user) {
      setPending(code)
      route(link(code))
      show('login')
      return
    }
    const n = serial.current
    const result = await api<Room>('join', { code }).catch((e) => {
      if (n === serial.current && !room && pending) {
        setPending('')
        route('/')
      }
      throw e
    })
    if (n !== serial.current) return
    enter(result)
    await refresh()
  }
  useEffect(() => {
    void run(async () => {
      const n = serial.current
      if (location.pathname === '/treino') await startPractice()
      if (n !== serial.current) return
      const user = await refresh()
      if (n !== serial.current) return
      if (proof) setPanel(proof[1] as Panel)
      else if (initialCode) {
        if (codePattern.test(initialCode)) await openRoom(initialCode, user)
        else {
          route('/')
          show('join')
          notify('Confira o código do convite.')
        }
      }
    }).finally(() => setReady(true))
  }, [])
  // Uma atualização iniciada antes de outra ação nunca substitui a versão nova.
  useEffect(() => {
    if (!ready || busy || !home || demo) return
    let active = true,
      running = false
    async function poll() {
      if (document.hidden || running) return
      running = true
      const n = serial.current
      try {
        const next = room ? await api<Room>('room', { code: room.code }) : null
        const account =
          !room ||
          panel === 'profile' ||
          panel === 'rooms' ||
          panel === 'invite' ||
          next?.status !== room.status
            ? await api<Home | null>('me')
            : undefined
        if (!active || n !== serial.current) return
        if (next && room && next.version > room.version) {
          setRoom(next)
          if (next.status !== room.status || (next.stage === 'challenge' && !next.race?.closed)) show(null)
          if (!cue && next.players[next.turn].id === id && room.players[room.turn].id !== id) chime()
        }
        if (account !== undefined) setHome(account)
        setOffline(false)
      } catch (e) {
        if (!active || n !== serial.current) return
        if (e instanceof ApiError && [401, 403, 404].includes(e.status)) {
          if (e.status === 401) setHome(null)
          exit(false)
          notify(e.status === 401 ? 'Entre novamente.' : 'A sala foi encerrada ou você foi removido.')
        } else setOffline(true)
      } finally {
        running = false
      }
    }
    const handle = window.setInterval(
      poll,
      room?.stage === 'challenge' ? 850 : room && room.status !== 'finished' ? 2200 : 15000,
    )
    document.addEventListener('visibilitychange', poll)
    window.addEventListener('focus', poll)
    return () => {
      active = false
      clearInterval(handle)
      document.removeEventListener('visibilitychange', poll)
      window.removeEventListener('focus', poll)
    }
  }, [ready, busy, home?.user.id, room?.code, room?.version, panel, !!cue])
  useEffect(() => {
    if (
      !room ||
      !demo ||
      cue ||
      busy ||
      room.status !== 'playing' ||
      room.players[room.turn].id === training ||
      panel
    )
      return
    let handle: number | undefined
    const play = async () => {
      const n = serial.current
      try {
        const next = await playDemo(undefined, room.version)
        if (n === serial.current) updatePractice(next)
      } catch (e) {
        if (n === serial.current)
          notify(e instanceof Error ? e.message : 'Não foi possível atualizar o treino.')
      }
    }
    const schedule = () => {
      clearTimeout(handle)
      if (!document.hidden) handle = window.setTimeout(play, room.stage === 'route' ? 1550 : 1810)
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    return () => {
      clearTimeout(handle)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [room, demo, panel, cue, busy])
  async function auth(form: FormData) {
    const email = String(form.get('email')).trim().toLowerCase()
    if (panel === 'forgot') {
      await api('forgot', { email })
      show('login')
      notify('Se houver uma conta, o link de recuperação chegará por e-mail.')
      return
    }
    const password = await credential(email, String(form.get('password')))
    if (panel === 'reset') {
      await api('confirm', { kind: 'reset', code: proof?.[2], email, password })
      setHome(null)
      show('login')
      notify('Senha atualizada. Entre com a nova senha.')
      return
    }
    await api(panel!, { name: form.get('name'), email, password })
    const account = await refresh()
    if (!account) throw new Error('Ative os cookies para entrar.')
    setPanel(null)
    if (pending) await openRoom(pending, account)
    else if (intention) {
      setPanel(intention)
      setIntention(null)
    } else if (!demo) setPanel('rooms')
  }
  async function createRoom(options: Options) {
    const n = serial.current
    const g = await api<Room>('create', options)
    if (n !== serial.current) return
    enter(g)
    const targets = invitees
    setInvitees([])
    let sent = 0
    for (const target of targets) {
      if (n !== serial.current) return
      if (
        await api('invite', { code: g.code, target })
          .then(() => true)
          .catch(() => false)
      )
        sent++
    }
    if (n !== serial.current) return
    if (targets.length)
      notify(
        sent === targets.length
          ? 'Convites enviados pelo jogo.'
          : `${sent} de ${targets.length} convites enviados. Confira a lista de amigos.`,
      )
    await refresh()
  }
  function rematch(ids: string[]) {
    if (demo && panel !== 'profile') return void run(() => startPractice(true))
    setInvitees(ids)
    show('create')
  }
  async function move(action: Action) {
    if (!room || (cue && !['solve', 'raceEnd', 'rules', 'kick', 'propose', 'respond'].includes(action.type)))
      return false
    if (action.type === 'roll') action = { ...action, free: true }
    return run(async () => {
      const n = serial.current
      const next = demo
        ? await playDemo(action, room.version)
        : await api<Room>('act', { code: room.code, version: room.version, action })
      if (n !== serial.current) return
      if (demo) updatePractice(next)
      else setRoom(next)
      setPanel((current) => (current === panel || next.status !== room.status ? null : current))
      if (action.type === 'rules' || action.type === 'route' || action.type === 'start') chime()
      if (action.type === 'rules') notify('Regras salvas para esta partida.')
      if (action.type === 'propose') notify('Proposta enviada. A troca depende do aceite de quem recebeu.')
      if (action.type === 'respond')
        notify(
          { accept: 'Troca concluída.', decline: 'Proposta recusada.', cancel: 'Proposta cancelada.' }[
            action.decision
          ],
        )
      if (!demo && (room.status !== next.status || action.type === 'kick')) await refresh()
    })
  }
  useEffect(() => {
    const myTurn = room?.status === 'playing' && room.players[room.turn].id === id
    document.title =
      (myTurn ? 'Sua vez · ' : '') +
      (room ? 'Banco dos Imóveis' : 'Banco dos Imóveis · Jogo de tabuleiro online')
  }, [room, id])
  const kick = (p: Player) => {
    setRemove(p)
    show('kick')
  }
  const verify = () =>
    void run(async () => {
      if ((await refresh())?.user.verified) return notify('Seu e-mail já está confirmado.')
      await api('verify')
      notify('Abra o link enviado ao seu e-mail para confirmar.')
    })
  const open = (code: string) => void run(() => openRoom(code))
  let content: ReactNode
  if (room && panel === 'proposals')
    content = <Proposals g={room} id={id} move={move} busy={busy} tile={proposalTile} onRead={onRead} />
  if (room && panel === 'recap') content = <Recap g={room} id={id} show={show} />
  if (panel === 'help') content = <Guide close={() => show(null)} />
  if (panel && ['signup', 'login', 'forgot', 'reset'].includes(panel))
    content = (
      <Auth
        mode={panel as AuthMode}
        key={panel}
        room={pending}
        show={show}
        busy={busy}
        submit={(data) => void run(() => auth(data))}
      />
    )
  if (panel === 'audio') content = <SoundSettings />
  if (panel === 'verify')
    content = (
      <div className="stack">
        <p>Confirme seu endereço para enviar convites por e-mail no Banco dos Imóveis.</p>
        <button
          className="green"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await api('confirm', { kind: 'verify', code: proof?.[2] })
              await refresh()
              show(null)
              notify('E-mail confirmado. Você já pode enviar convites.')
            })
          }
        >
          <Mail />
          Confirmar e-mail
        </button>
      </div>
    )
  if (panel === 'create')
    content = (
      <>
        {invitees.length > 0 && (
          <p className="notice">
            Ao criar, você vai convidar{' '}
            {invitees.map((id) => home?.contacts.find((c) => c.id === id)?.name).join(', ')} pelo jogo.
          </p>
        )}
        <Create
          busy={busy}
          initial={('Turma de ' + home?.user.name).slice(0, 40)}
          submit={(o) => void run(() => createRoom(o))}
        />
      </>
    )
  if (panel === 'join') content = <Join submit={open} busy={busy} />
  if (home && panel === 'rooms')
    content = (
      <RoomList
        home={home}
        enter={open}
        show={show}
        decline={(code) =>
          void run(async () => {
            await api('decline', { code })
            await refresh()
          })
        }
      />
    )
  if (home && panel === 'profile')
    content = (
      <Profile
        home={home}
        enter={open}
        show={show}
        verify={verify}
        rematch={rematch}
        signout={() =>
          void run(async () => {
            await api('logout')
            setHome(null)
            exit(false)
          })
        }
        friend={(c) =>
          void run(async () => {
            await api('friend', { target: c.id, add: !c.friend })
            await refresh()
          })
        }
      />
    )
  if (room && home && panel === 'invite')
    content = (
      <InvitePanel
        g={room}
        home={home}
        verify={verify}
        busy={busy}
        send={(data) =>
          run(async () => {
            await api('invite', { code: room.code, ...data })
            notify('email' in data ? 'Convite enviado por e-mail.' : 'Convite enviado pelo jogo.')
          })
        }
      />
    )
  if (room && panel === 'rules')
    content = (
      <Settings busy={busy} settings={room.settings} submit={(rules) => move({ type: 'rules', rules })} />
    )
  if (room && (panel === 'kick' || panel === 'close'))
    content = (
      <div className="stack">
        <p>
          {panel === 'kick'
            ? 'Ao remover ' +
              remove?.name +
              ', essa pessoa não poderá voltar a esta sala. Os imóveis ficarão disponíveis.'
            : 'O link e os convites deixarão de funcionar para todos os participantes.'}
        </p>
        <button
          className="danger"
          disabled={busy}
          onClick={() =>
            panel === 'kick'
              ? move({ type: 'kick', target: remove!.id })
              : void run(async () => {
                  await api('close', { code: room.code })
                  exit()
                  await refresh()
                })
          }
        >
          {panel === 'kick' ? 'Remover da sala' : 'Encerrar sala'}
        </button>
        <button className="text" onClick={() => show(null)}>
          Cancelar
        </button>
      </div>
    )
  const message = notice && (
    <div className="toast" role="status">
      <Info />
      <span>{notice}</span>
      <button className="icon quiet" onClick={() => setNotice('')} aria-label="Dispensar">
        <X />
      </button>
    </div>
  )
  // A leitura do treino aguarda a trava entre abas. Um link direto também
  // aguarda a sessão. Mantenha a abertura do mapa durante as duas leituras.
  if (!ready && !room && !panel && (initialCode || location.pathname === '/treino'))
    return (
      <div className="app playing">
        <div className="match">
          <div className="opening" role="status">
            Preparando as ilhas…
          </div>
        </div>
      </div>
    )
  return (
    <div className={'app ' + (room ? 'playing' : 'cover')}>
      <Header name={home?.user.name} show={show} inGame={!!room} exit={() => exit(!!room)} />
      {!room ? (
        <Hero
          account={!!home}
          rooms={home?.rooms.filter((r) => r.status !== 'finished').length ?? 0}
          invites={home?.invites.length ?? 0}
          show={show}
          start={() => void run(() => startPractice())}
        />
      ) : room.status === 'lobby' ? (
        <Lobby g={room} id={id} show={show} start={() => move({ type: 'start' })} kick={kick} busy={busy} />
      ) : (
        <Match
          key={room.code}
          cue={cue}
          advance={advance}
          greet={greet}
          interrupted={!!liveRace}
          unread={unread}
          g={presenting ?? room}
          id={id}
          show={show}
          move={move}
          kick={kick}
          busy={busy}
          panel={panel}
          exit={() => exit(true)}
          rematch={() => rematch(room.players.filter((p) => p.id !== id).map((p) => p.id))}
        />
      )}
      {room && liveRace && <Challenge key={liveRace.id} race={liveRace} {...{ id, g: room, busy, move }} />}
      {panel && content ? (
        <Modal
          key={panel}
          title={titles[panel]}
          wide={panel === 'help'}
          guide={panel === 'recap' || panel === 'proposals'}
          close={() => show(null)}
        >
          {content}
          {message}
        </Modal>
      ) : (
        message
      )}
      {offline && <div className="offline">Conexão interrompida. Tentando atualizar…</div>}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
