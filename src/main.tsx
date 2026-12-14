import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Info, Mail, X } from 'lucide-react'
import { type Action, type Options, type Player, type Room } from '../shared/game'
import { codePattern, cleanCode, link, type Home } from '../shared/api'
import { credential } from '../shared/password'
import { api, ApiError, playDemo, practice, training } from './client'
import { actionSound, chime, listenToAudio } from './audio'
import { changeInProperty } from './ownership'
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
import type { Cue } from './world/engine'
import { Match } from './match'
import { keepViewport, topOfApp } from './viewport'
import './styles.css'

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
  const [pending, setPending] = useState(initialCode)
  const [intention, setIntention] = useState<'create' | null>(null)
  const [remove, setRemove] = useState<Player | null>(null)
  const [notice, setNotice] = useState('')
  const [cue, setCue] = useState<Cue>(null)
  const [offline, setOffline] = useState(false)
  const [invitees, setInvitees] = useState<string[]>([])
  const serial = useRef(0)
  const timer = useRef<number | undefined>(undefined)
  const demo = room?.code === training
  const id = demo ? training : (home?.user.id ?? '')
  function notify(message: string) {
    setNotice(message)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setNotice(''), 5500)
  }
  function show(p: Panel | null) {
    setNotice('')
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
  async function run(job: () => Promise<void>) {
    if (busy) return false
    setBusy(true)
    setNotice('')
    const n = ++serial.current
    try {
      await job()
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
      if (e instanceof ApiError && e.status === 409 && room && !demo) {
        const refreshed = await api<Room>('room', { code: room.code }).catch(() => null)
        if (refreshed) setRoom(refreshed)
      }
      notify(e instanceof Error ? e.message : 'Tente novamente.')
      return false
    } finally {
      setBusy(false)
    }
  }
  async function refresh() {
    const data = await api<Home | null>('me')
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
    const result = await api<Room>('join', { code }).catch((e) => {
      if (!room && pending) {
        setPending('')
        route('/')
      }
      throw e
    })
    enter(result)
    await refresh()
  }
  useEffect(() => {
    void run(async () => {
      if (location.pathname === '/treino') enter(practice())
      const user = await refresh()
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
          if (next.status !== room.status) show(null)
          if (next.status === 'finished' || changeInProperty(room, next) || next.last?.n !== room.last?.n)
            actionSound(room, next)
          else if (next.players[next.turn].id === id && room.players[room.turn].id !== id) chime()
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
  }, [ready, busy, home?.user.id, room?.code, room?.version, panel])
  useEffect(() => {
    if (
      !room ||
      !demo ||
      cue ||
      room.status !== 'playing' ||
      room.players[room.turn].id === training ||
      panel
    )
      return
    const handle = setTimeout(
      () => {
        const next = playDemo()
        setRoom(next)
        actionSound(room, next)
      },
      room.stage === 'route' ? 900 : 1020,
    )
    return () => clearTimeout(handle)
  }, [room, demo, panel, cue])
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
    const g = await api<Room>('create', options)
    enter(g)
    const targets = invitees
    setInvitees([])
    let sent = 0
    for (const target of targets) {
      if (
        await api('invite', { code: g.code, target })
          .then(() => true)
          .catch(() => false)
      )
        sent++
    }
    if (targets.length)
      notify(
        sent === targets.length
          ? 'Convites enviados pelo jogo.'
          : `${sent} de ${targets.length} convites enviados. Confira a lista de amigos.`,
      )
    await refresh()
  }
  function rematch(ids: string[]) {
    if (demo && panel !== 'profile') return enter(practice(true))
    setInvitees(ids)
    show('create')
  }
  function move(action: Action) {
    if (!room) return
    if (action.type === 'roll') action = { ...action, free: true }
    void run(async () => {
      const next = demo
        ? playDemo(action)
        : await api<Room>('act', { code: room.code, version: room.version, action })
      setRoom(next)
      setPanel(null)
      actionSound(room, next, action)
      if (action.type === 'rules') notify('Regras salvas para esta partida.')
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
  return (
    <div className={'app ' + (room ? 'playing' : 'cover')}>
      <Header name={home?.user.name} show={show} inGame={!!room} exit={() => exit(!!room)} />
      {!room ? (
        <Hero
          account={!!home}
          rooms={home?.rooms.filter((r) => r.status !== 'finished').length ?? 0}
          invites={home?.invites.length ?? 0}
          show={show}
          start={() => enter(practice())}
        />
      ) : room.status === 'lobby' ? (
        <Lobby g={room} id={id} show={show} start={() => move({ type: 'start' })} kick={kick} busy={busy} />
      ) : (
        <Match
          key={room.code}
          cue={cue}
          onCue={setCue}
          g={room}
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
      {panel && content ? (
        <Modal key={panel} title={titles[panel]} wide={panel === 'help'} close={() => show(null)}>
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
