import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Info, Mail, X } from 'lucide-react'
import { avatarOf, isCity, type Action, type Options, type Player, type Room } from '../shared/game'
import { codePattern, cleanCode, link, type Home } from '../shared/api'
import { credential } from '../shared/password'
import { api, ApiError, hasPractice, listenPractice, playDemo, practice, training, worldOf } from './client'
import { CharacterPicker } from './characters'
import { chime, listenToAudio } from './audio'
import { usePlayback } from './usePlayback'
import { ManausGuide } from './manaus/guide'
import { manausTrack } from './manaus/sound'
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
import { CircuitGuide } from './circuit/guide'
import { Proposals } from './proposals'
import { Recap, useReturn } from './recap'
import { keepViewport, topOfApp } from './viewport'
import { watchRelease } from './release'
import './styles.css'
import './guide.css'

const ManausMatch = lazy(() => import('./manaus/match'))
const ClassicMatch = lazy(() => import('./match').then(({ Match }) => ({ default: Match })))
const CircuitMatch = lazy(() => import('./circuit/match'))
const trainingRoutes = { circuit: '/treino', manaus: '/treino/legado', classic: '/treino/classico' }
type Edition = keyof typeof trainingRoutes
const trainingRoute = () => (Object.keys(trainingRoutes) as Edition[]).find((key) => trainingRoutes[key] === location.pathname)
const titles: Record<Panel, string> = {
  practice: 'Treino',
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
function preferredAvatar(id: string) {
  const value = localStorage.getItem('bdi:avatar:' + id)
  return value && /^[0-5]$/.test(value) ? Number(value) : undefined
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
  const [trainee, setTrainee] = useState(0)
  const [practiceId, setPracticeId] = useState(0)
  const [reading, setReading] = useState(false)
  const restartVersion = useRef<number | undefined>(undefined)
  const serial = useRef(0)
  const timer = useRef<number | undefined>(undefined)
  const demo = room?.code === training
  const edition = demo ? worldOf(room) ?? 'classic' : trainingRoute() ?? 'circuit'
  const practiceWorld = edition === 'classic' ? undefined : edition
  const id = demo ? training : (home?.user.id ?? '')
  const liveRace = room?.stage === 'challenge' && room.race && !room.race.closed ? room.race : null
  const { unread, onRead } = useReturn(room?.circuit ? null : room, id, panel, show)
  const { cue, showing, advance, greet } = usePlayback(room?.manaus || room?.circuit ? null : room, id, !!panel || !!liveRace)
  const presenting = showing?.code === room?.code && showing?.status !== 'lobby' ? showing : null
  useEffect(() => {
    if (!room?.circuit && !cue && (presenting ?? room)?.status === 'finished') chime('win')
  }, [presenting?.status, room?.status, !!cue])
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
    route(g.code === training ? trainingRoutes[worldOf(g) ?? 'classic'] : link(g.code))
    setRoom(g)
    setPending('')
    setIntention(null)
    setPanel(null)
    setNotice('')
  }
  function updatePractice(next: Room) {
    setRoom((current) =>
      current?.code === training && worldOf(current) === worldOf(next) && next.version > current.version ? next : current,
    )
  }
  useEffect(() => {
    if (!demo) return
    return listenPractice(updatePractice, practiceWorld)
  }, [demo, practiceWorld])
  async function startPractice(fresh = false, avatar?: number, mode: Edition = edition) {
    const world = mode === 'classic' ? undefined : mode
    if (avatar === undefined && (fresh || !hasPractice(world))) {
      restartVersion.current = fresh ? room?.version : undefined
      const me = room?.players.find((p) => p.id === training)
      setTrainee(me ? avatarOf(me) : preferredAvatar(training) ?? 0)
      show('practice')
      return
    }
    const n = serial.current
    const next = await practice(fresh, fresh ? restartVersion.current : undefined, avatar, world)
    if (n !== serial.current) return
    if (fresh) setPracticeId(next.version)
    enter(next)
    if (avatar !== undefined) localStorage.setItem('bdi:avatar:' + training, String(avatar))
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
        const refreshed = await (demo
          ? practice(false, undefined, undefined, practiceWorld)
          : api<Room>('room', { code: room.code })
        ).catch(() => null)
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
    const result = await api<Room>('join', { code, avatar: preferredAvatar(user.user.id) }).catch((e) => {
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
      if (trainingRoute()) await startPractice()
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
    const asynchronous = !!(room?.manaus || room?.circuit) && room.status === 'playing'
    const interval = room?.stage === 'challenge' ? 850 : room && room.status !== 'finished' ? 2200 : 15000
    let delay = asynchronous ? 4000 : interval
    let handle: number | undefined
    let active = true,
      running = false
    function schedule() {
      if (!active || document.hidden) return
      const deadline = asynchronous && room?.deadline
      const wait = deadline && deadline > Date.now() ? Math.min(delay, deadline - Date.now() + 200) : delay
      handle = window.setTimeout(poll, wait)
    }
    async function poll() {
      clearTimeout(handle)
      if (document.hidden || running) return
      running = true
      const n = serial.current
      try {
        const next = room
          ? await api<Room | null>('room', { code: room.code, knownVersion: asynchronous ? room.version : undefined })
          : null
        if (asynchronous && !next) delay = Math.min(30000, delay * 1.6)
        const account =
          !room ||
          panel === 'profile' ||
          panel === 'rooms' ||
          panel === 'invite' ||
          (next && next.status !== room.status)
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
        if (asynchronous) delay = Math.min(30000, delay * 2)
        if (e instanceof ApiError && [401, 403, 404].includes(e.status)) {
          if (e.status === 401) setHome(null)
          exit(false)
          notify(e.status === 401 ? 'Entre novamente.' : 'A sala foi encerrada ou você foi removido.')
        } else setOffline(true)
      } finally {
        running = false
        schedule()
      }
    }
    schedule()
    document.addEventListener('visibilitychange', poll)
    window.addEventListener('focus', poll)
    return () => {
      active = false
      clearTimeout(handle)
      document.removeEventListener('visibilitychange', poll)
      window.removeEventListener('focus', poll)
    }
  }, [ready, busy, home?.user.id, room?.code, room?.version, panel, !!cue])
  useEffect(() => {
    if (
      !room ||
      !demo ||
      cue ||
      reading ||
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
        const next = await playDemo(undefined, room.version, practiceWorld)
        if (n === serial.current) updatePractice(next)
      } catch (e) {
        if (n === serial.current)
          notify(e instanceof Error ? e.message : 'Não foi possível atualizar o treino.')
      }
    }
    const schedule = () => {
      clearTimeout(handle)
      const delay = room.circuit
        ? room.circuit.specials ? 2200 : room.circuit.city?.die ? 1250 : room.circuit.last?.id === training ? 3600 : room.circuit.city ? 2650 : 1850
        : room.manaus ? 580 : room.stage === 'route' ? 1550 : 1810
      if (!document.hidden) handle = window.setTimeout(play, delay)
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    return () => {
      clearTimeout(handle)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [room, demo, panel, cue, busy, reading])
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
    const g = await api<Room>('create', { ...options, world: 'circuit', dice: true, avatar: preferredAvatar(id) })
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
  async function sendMove(initial: Room, action: Action, n: number) {
    const { code } = initial
    if (action.type !== 'avatar') return api<Room>('act', { code, version: initial.version, action })
    // Até cinco colegas podem escolher ao mesmo tempo. Nunca sobrescreva uma escolha de outra aba.
    const me = initial.players.find((p) => p.id === id)
    let version = initial.version
    for (let retry = 0; ; retry++) {
      try {
        return await api<Room>('act', { code, version, action })
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 409) || !me || retry >= 5 || n !== serial.current)
          throw error
        const fresh = await api<Room>('room', { code })
        const player = fresh.players.find((p) => p.id === id)
        if (n !== serial.current || fresh.status !== 'lobby' || fresh.version <= version || !player) throw error
        if (avatarOf(player) === action.avatar) return fresh
        if (avatarOf(player) !== avatarOf(me)) throw error
        version = fresh.version
      }
    }
  }
  async function move(action: Action) {
    if (!room || (cue && !['solve', 'raceEnd', 'rules', 'kick', 'propose', 'respond'].includes(action.type)))
      return false
    if (action.type === 'roll' && !room.manaus) action = { ...action, free: true }
    return run(async () => {
      const n = serial.current
      const next = demo ? await playDemo(action, room.version, practiceWorld) : await sendMove(room, action, n)
      if (n !== serial.current) return
      if (demo) updatePractice(next)
      else setRoom(next)
      setPanel((current) => (current === panel || next.status !== room.status ? null : current))
      if (action.type === 'rules' || action.type === 'route' || action.type === 'start') chime()
      if (action.type === 'rules') notify('Regras salvas para esta partida.')
      if (action.type === 'avatar') localStorage.setItem('bdi:avatar:' + id, String(action.avatar))
      if (action.type === 'propose') notify('Proposta enviada. A troca depende do aceite de quem recebeu.')
      if (room.manaus && action.type === 'respond' && action.decision === 'accept') chime('deal')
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
      (room?.manaus ? 'Banco dos Imóveis · Legado de Manaus' : room && !room.circuit ? 'Banco dos Imóveis' : 'Banco dos Imóveis · Manaus')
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
  if (panel === 'help')
    content = !room || room.circuit
      ? <CircuitGuide specials={!room || !!room.circuit?.specials} extended={room?.circuit?.size === 36} city={!room || !!room.circuit?.city} dice={!room || room.circuit?.city?.die !== undefined} close={() => show(null)} />
      : room.manaus
        ? <ManausGuide close={() => show(null)} />
        : <Guide city={isCity(room)} close={() => show(null)} />
  if (panel === 'practice')
    content = (
      <div className="stack">
        <CharacterPicker selected={trainee} choose={setTrainee} busy={busy} />
        <button className="gold" disabled={busy} onClick={() => void run(() => startPractice(demo, trainee))}>
          Iniciar treino
        </button>
      </div>
    )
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
  if (panel === 'audio') content = <SoundSettings title={room?.manaus ? manausTrack.title : undefined} />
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
      <Settings manaus={!!room.manaus} busy={busy} settings={room.settings} submit={(rules) => move({ type: 'rules', rules })} />
    )
  if (room && (panel === 'kick' || panel === 'close'))
    content = (
      <div className="stack">
        <p>
          {panel === 'kick'
            ? 'Ao remover ' +
              remove?.name +
              ', essa pessoa não poderá voltar a esta sala.' + (room.circuit ? '' : ' Os imóveis ficarão disponíveis.')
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
  if (!ready && !room && !panel && (initialCode || trainingRoute()))
    return (
      <div className="app playing">
        <div className="match">
          <div className="opening" role="status">
            Preparando a cidade…
          </div>
        </div>
      </div>
    )
  return (
    <div className={'app ' + (room ? 'playing' : 'cover')}>
      {(!(room?.manaus || room?.circuit) || room.status === 'lobby') && (
        <Header name={home?.user.name} show={show} inGame={!!room} exit={() => exit(!!room)} />
      )}
      {!room ? (
        <Hero
          account={!!home}
          rooms={home?.rooms.filter((r) => r.status !== 'finished').length ?? 0}
          invites={home?.invites.length ?? 0}
          show={show}
          start={() => void run(() => startPractice(false, undefined, 'circuit'))}
          resumeLegacy={hasPractice('manaus') ? () => void run(() => startPractice(false, undefined, 'manaus')) : undefined}
          resumeClassic={hasPractice() ? () => void run(() => startPractice(false, undefined, 'classic')) : undefined}
        />
      ) : room.status === 'lobby' ? (
        <Lobby
          g={room}
          id={id}
          show={show}
          start={() => move({ type: 'start' })}
          choose={(avatar) => move({ type: 'avatar', avatar })}
          kick={kick}
          busy={busy}
        />
      ) : room.circuit ? (
        <Suspense fallback={<div className="opening" role="status">Preparando o tabuleiro…</div>}>
          <CircuitMatch
            key={demo ? practiceId : room.code}
            {...{ room, id, show, setReading }} busy={busy || !!panel}
            act={move}
            exit={() => exit(true)}
            rematch={() => rematch(room.players.filter((p) => p.id !== id).map((p) => p.id))}
          />
        </Suspense>
      ) : room.manaus ? (
        <Suspense fallback={<div className="opening" role="status">Preparando Manaus…</div>}>
          <ManausMatch
            key={demo ? practiceId : room.code}
            room={room}
            id={id}
            busy={busy}
            act={move}
            show={show}
            kick={kick}
            paused={!!panel}
            exit={() => exit(true)}
            restart={() => void run(() => startPractice(true))}
            rematch={() => rematch(room.players.filter((p) => p.id !== id).map((p) => p.id))}
          />
        </Suspense>
      ) : (
        <Suspense fallback={<div className="opening" role="status">Preparando a cidade…</div>}>
          <ClassicMatch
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
        </Suspense>
      )}
      {room && liveRace && <Challenge key={liveRace.id} race={liveRace} {...{ id, g: room, busy, move }} />}
      {panel && content ? (
        <Modal
          key={panel}
          title={titles[panel]}
          wide={panel === 'help' && !!room && !room.circuit}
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
watchRelease()
createRoot(document.getElementById('root')!).render(<App />)
