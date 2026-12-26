import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react'
import {
  ArrowLeft,
  Map,
  Signpost,
  Plane,
  BookOpen,
  Building2,
  Check,
  ChevronRight,
  CirclePlus,
  Coins,
  Copy,
  Dices,
  Eye,
  EyeOff,
  Sparkles,
  KeyRound,
  LogIn,
  Mail,
  Play,
  Settings2,
  Timer,
  Trophy,
  Users,
  Music2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import {
  duration,
  periods,
  money,
  shortcutFare,
  strollReward,
  festivalReward,
  type Options,
  type Rules,
} from '../shared/game'
import { cleanCode, codePattern, prettyCode, link } from '../shared/api'
import { automaticSteps, circuitLaps } from '../shared/circuit'
import { chime, onMix, levels, setMix } from './audio'
import { track } from './music'

export type AuthMode = 'login' | 'signup' | 'forgot' | 'reset'
export type Panel =
  | 'practice'
  | 'audio'
  | 'help'
  | 'create'
  | 'join'
  | 'profile'
  | 'rooms'
  | 'invite'
  | 'rules'
  | 'close'
  | 'kick'
  | 'assets'
  | 'proposals'
  | 'recap'
  | 'verify'
  | AuthMode
export type Show = (panel: Panel | null, tile?: number) => void
export function Modal({
  children,
  close,
  title,
  wide = false,
  guide = false,
}: {
  children: ReactNode
  close: () => void
  title: string
  wide?: boolean
  guide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={guide ? 'city-guide' : wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      aria-label={title}
    >
      <div className="sheet">
        <header>
          <h2>{title}</h2>
          <button className="icon quiet" aria-label="Fechar" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
export function SoundSettings({ title = track.title }: { title?: string }) {
  const mix = useSyncExternalStore(onMix, levels)
  return (
    <div className="stack sound-options">
      <div className="playing-track">
        <Music2 />
        <div>
          <strong>{title}</strong>
          <p>Trilha da cidade</p>
        </div>
      </div>
      {(['music', 'effects'] as const).map((bus) => {
        const title = bus === 'music' ? 'Música' : 'Efeitos sonoros'
        return (
          <label key={bus}>
            <span className="spread">
              {title}
              <b>{mix[bus]}%</b>
            </span>
            <input
              aria-label={title}
              type="range"
              min="0"
              max="100"
              value={mix[bus]}
              aria-valuetext={mix[bus] + '%'}
              onChange={(e) => setMix({ ...mix, [bus]: Number(e.target.value), muted: false })}
              onPointerUp={() => {
                if (bus === 'effects') chime('keys')
              }}
            />
          </label>
        )
      })}
      <button
        className={mix.muted ? 'green' : 'ivory'}
        onClick={() => {
          setMix({ ...mix, muted: !mix.muted })
          if (mix.muted) chime()
        }}
      >
        {mix.muted ? <Volume2 /> : <VolumeX />}
        {mix.muted ? 'Ativar som' : 'Silenciar tudo'}
      </button>
    </div>
  )
}
function Sound({ show }: { show: Show }) {
  const mix = useSyncExternalStore(onMix, levels)
  const mute = mix.muted || (!mix.music && !mix.effects)
  return (
    <button
      className="glass icon"
      aria-label="Som e música"
      title="Som e música"
      onClick={() => show('audio')}
    >
      {mute ? <VolumeX /> : <Volume2 />}
    </button>
  )
}
export function Header({
  name,
  show,
  exit,
  inGame,
}: {
  name?: string
  show: Show
  exit: () => void
  inGame: boolean
}) {
  return (
    <header className="topbar">
      <button className="brand" onClick={exit} aria-label="Início">
        <img src="/marca.svg" alt="" width="44" height="44" />
        <span>Banco dos Imóveis</span>
      </button>
      <nav>
        {inGame && (
          <button
            className="glass back"
            aria-label={name ? 'Minhas salas' : 'Voltar ao início'}
            onClick={exit}
          >
            <ArrowLeft />
            <span>{name ? 'Minhas salas' : 'Início'}</span>
          </button>
        )}
        <Sound show={show} />
        <button className="glass help" aria-label="Como jogar" onClick={() => show('help')}>
          <BookOpen />
          <span>Como jogar</span>
        </button>
        {name ? (
          <button className="green login" onClick={() => show('profile')} aria-label="Meu perfil">
            <b className="avatar">{name[0].toUpperCase()}</b>
            <span>{name}</span>
          </button>
        ) : (
          <button className="green login" onClick={() => show('login')}>
            <LogIn />
            Entrar
          </button>
        )}
      </nav>
    </header>
  )
}
export function Hero({
  show,
  start,
  resumeLegacy,
  resumeClassic,
  account,
  rooms,
  invites,
}: {
  show: Show
  start: () => void
  resumeLegacy?: () => void
  resumeClassic?: () => void
  account: boolean
  rooms: number
  invites: number
}) {
  return (
    <main className="hero">
      <section className="hero-copy">
        <h1 aria-label="Banco dos Imóveis">
          <span data-word="Banco dos">Banco dos</span>
          <strong data-word="Imóveis">Imóveis</strong>
          <svg className="glints" viewBox="0 0 60 70" aria-hidden="true">
            <path d="M33 6Q35 30 54 32Q35 34 33 59Q30 34 12 32Q30 30 33 6M11 0Q12 11 21 12Q12 14 11 25Q10 14 1 12Q10 11 11 0" />
          </svg>
        </h1>
        <div className="facts">
          <span>
            <Users />2 a 6 jogadores
          </span>
          <i />
          <span>
            <Timer />
            Até 7 dias por turno
          </span>
        </div>
        <div className="actions">
          {account && (rooms > 0 || invites > 0) && (
            <button className="big green" onClick={() => show('rooms')}>
              <Map />
              Minhas salas{invites > 0 && <b className="count">{invites}</b>}
              <ChevronRight className="end" />
            </button>
          )}
          <button className="big gold" onClick={() => show('create')}>
            <CirclePlus />
            Criar sala
            <ChevronRight className="end" />
          </button>
          <button className="big ivory" onClick={() => show('join')}>
            <KeyRound />
            Entrar com código
            <ChevronRight className="end" />
          </button>
          <button className="practice" onClick={start}>
            <Play fill="currentColor" />
            Jogar treino em Manaus
          </button>
          {resumeLegacy && <button className="practice" onClick={resumeLegacy}>Retomar Legado de Manaus</button>}
          {resumeClassic && <button className="practice" onClick={resumeClassic}>Retomar treino clássico</button>}
        </div>
      </section>
      <figure className="diorama">
        <img
          src="/manaus.webp"
          fetchPriority="high"
          draggable="false"
          alt="Tabuleiro de Manaus com o Teatro Amazonas, a Arena da Amazônia e a orla do Rio Negro"
        />
      </figure>
    </main>
  )
}
export function Auth({
  mode,
  busy,
  room,
  submit,
  show,
}: {
  mode: AuthMode
  busy: boolean
  room: string
  submit: (data: FormData) => void
  show: Show
}) {
  const signup = mode === 'signup',
    reset = mode === 'reset',
    forgot = mode === 'forgot'
  const [visible, setVisible] = useState(false)
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit(new FormData(e.currentTarget))
      }}
    >
      {room && !forgot && !reset && (
        <p className="notice">
          <KeyRound />
          Sala {prettyCode(room)} · Entre ou crie uma conta para participar.
        </p>
      )}
      {signup && (
        <label>
          Nome no jogo
          <input
            name="name"
            placeholder="Seu nome"
            required
            minLength={2}
            maxLength={24}
            autoComplete="nickname"
          />
        </label>
      )}
      <label>
        E-mail
        <input
          name="email"
          type="email"
          placeholder="voce@exemplo.com"
          required
          autoComplete="email"
          maxLength={254}
        />
      </label>
      {!forgot && (
        <label htmlFor="user-password">
          {reset ? 'Nova senha' : 'Senha'}
          <div className="secret">
            <input
              id="user-password"
              name="password"
              type={visible ? 'text' : 'password'}
              required
              minLength={8}
              maxLength={128}
              placeholder={signup || reset ? 'Pelo menos 8 caracteres' : 'Sua senha'}
              autoComplete={signup || reset ? 'new-password' : 'current-password'}
            />
            <button
              type="button"
              className="icon quiet"
              aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
              onClick={() => setVisible(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </div>
        </label>
      )}
      {mode === 'login' && (
        <button type="button" className="text right" onClick={() => show('forgot')}>
          Esqueci minha senha
        </button>
      )}
      <button disabled={busy} className="green">
        {forgot ? <Mail /> : <LogIn />}
        {busy
          ? 'Aguarde…'
          : signup
            ? 'Criar conta'
            : forgot
              ? 'Enviar link'
              : reset
                ? 'Salvar nova senha'
                : 'Entrar'}
      </button>
      {!reset && (
        <button type="button" className="text" onClick={() => show(mode === 'login' ? 'signup' : 'login')}>
          {mode === 'login'
            ? 'Não tem conta? Cadastre-se'
            : forgot
              ? 'Voltar para o login'
              : 'Já tenho uma conta'}
        </button>
      )}
    </form>
  )
}
export function Create({
  submit,
  busy,
  initial,
}: {
  submit: (options: Options) => void
  busy: boolean
  initial: string
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        submit({
          name: String(data.get('name')),
          hours: Number(data.get('hours')),
          rounds: 0,
        })
      }}
    >
      <label>
        Nome da sala
        <input name="name" required maxLength={40} defaultValue={initial} placeholder="Amigos de domingo" />
      </label>
      <label>
        Prazo por turno
        <select name="hours" defaultValue={168}>
          {periods.map((h) => (
            <option key={h} value={h}>
              {duration(h)}
            </option>
          ))}
        </select>
      </label>
      <p>Quando alguém completar {circuitLaps} voltas, vence quem tiver mais moedas.</p>
      <p>Se o prazo acabar, o jogo avança {automaticSteps} casas por você.</p>
      <p>
        Somente quem tiver o convite ou o código poderá entrar. Você administra a sala e inicia a partida com
        2 a 6 jogadores.
      </p>
      <button className="green" disabled={busy}>
        <CirclePlus />
        Criar sala privada
      </button>
    </form>
  )
}
export function Join({ submit, busy }: { submit: (code: string) => void; busy: boolean }) {
  const [input, setInput] = useState('')
  const code = cleanCode(input.split('/').pop() ?? '')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit(code)
      }}
    >
      <label>
        Código ou link da sala
        <input
          value={input}
          autoComplete="off"
          onChange={(e) => setInput(e.target.value.trim())}
          required
          placeholder="XXXX-XXXX-XXXX"
        />
      </label>
      <p>Peça o código de 12 caracteres ou o link a alguém da sala.</p>
      <button disabled={busy || !codePattern.test(code)} className="green">
        <KeyRound />
        Entrar na sala
      </button>
    </form>
  )
}
export function Share({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)
  const [manual, setManual] = useState(false)
  const url = location.origin + link(code)
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2400)
    } catch {
      setManual(true)
    }
  }
  return (
    <div className="share">
      <div className="spread">
        <div>
          <small>Código da sala</small>
          <strong>{prettyCode(code)}</strong>
        </div>
        <button className="mint" onClick={copy}>
          {copied ? <Check /> : <Copy />}
          {copied ? 'Copiado' : 'Copiar link'}
        </button>
      </div>
      {manual && (
        <input aria-label="Link para copiar" value={url} readOnly onFocus={(e) => e.target.select()} />
      )}
    </div>
  )
}
export function Settings({
  settings,
  submit,
  busy,
  manaus,
}: {
  settings: Rules
  submit: (r: Rules) => void
  busy: boolean
  manaus?: boolean
}) {
  function update(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    submit({
      reserve: Number(data.get('reserve')),
      buy: data.has('buy'),
      upgrade: data.has('upgrade'),
      way: data.get('way') === '1' ? 1 : 0,
    })
  }
  return (
    <form onSubmit={update}>
      <p>Só você vê estas preferências. Elas entram em ação quando o prazo do seu turno termina.</p>
      <label>
        Reserva de caixa (R$)
        <input name="reserve" type="number" defaultValue={settings.reserve} min={0} max={10000} required />
      </label>
      {!manaus && <label>
        Caminho quando o prazo acabar
        <select name="way" defaultValue={settings.way ?? 0}>
          <option value="0">Esquerda · 6 passos até a praça · Grátis</option>
          <option value="1">Direita · 4 passos até a praça · {money(shortcutFare)}</option>
        </select>
      </label>}
      <label className="check">
        <input type="checkbox" name="buy" defaultChecked={settings.buy} />
        Comprar se o prazo acabar e sobrar a reserva
      </label>
      <label className="check">
        <input type="checkbox" name="upgrade" defaultChecked={settings.upgrade} />
        {manaus ? 'Permitir ampliações se sobrar a reserva' : 'Reparar ou melhorar ao voltar ao imóvel se sobrar a reserva'}
      </label>
      {manaus ? <p>
        O jogo só decide por você se já tiver usado deslocamento ou ações neste turno.
        Ao vencer o prazo, você fica na mesma parada. Projetos, passeios e propostas ficam por sua conta.
      </p> : <p>
        Se o prazo acabar antes do lançamento, o jogo usa dois dados. A direção salva vale a cada bifurcação.
        O aluguel pode consumir a reserva. Se faltar dinheiro, o seguro cobre o dono e você assume a dívida.
        As atrações também valem nas jogadas automáticas. Só você pode hipotecar um imóvel.
      </p>}
      <button className="green" disabled={busy}>
        <Settings2 />
        Salvar regras
      </button>
    </form>
  )
}
export function Guide({ close, city }: { close: () => void; city: boolean }) {
  const sections = [
    [
      Users,
      'Reúna a turma',
      'Crie uma sala privada ou use um convite. Escolha seu personagem antes do início. A cor do lenço identifica você, mesmo se outra pessoa escolher o mesmo animal. No treino, você enfrenta Bia e Caio.',
    ],
    [
      Dices,
      'Lance os dados',
      `Comece com R$ 1.800. Use dois dados para avançar de 2 a 12 casas ou escolha Passeio para ganhar ${money(strollReward)} e andar de 1 a 6 casas. Arraste o personagem ou o lado esquerdo da tela para andar. Arraste à direita para girar a câmera. No teclado, use WASD ou as setas. Para avançar nas falas, toque na tela ou em OK.`,
    ],
    [
      Map,
      'Planeje a parada',
      'Em Casas liberadas, toque em um endereço para ver preço, aluguel e saldo previsto. Só o botão Caminhar até lá inicia a caminhada para o destino. Você pode voltar de graça até confirmar uma atividade ou parada. A casa da taxa municipal cobra R$ 100 na parada, inclusive em atividades nas partidas novas.',
    ],
    [
      Sparkles,
      'Converse na calçada',
      'Use Interagir ou F para conversar. Ao aceitar uma missão, pare na casa indicada em outro turno para ganhar R$ 60. A mochila mostra o destino. Você também pode comprar, administrar, viajar ou passar a vez. O aluguel de outro jogador continua valendo mesmo se você escolher uma atividade.',
    ],
    [
      Building2,
      'Entre nos estabelecimentos',
      'Escolha Entrar durante a conversa. Você pode testar a atividade, pedir uma pista ao morador e voltar à rua. Veja os ganhos e os custos antes de confirmar. A confirmação do ganho ou da missão encerra a caminhada.',
    ],
    [
      Dices,
      'Dispute com a sala',
      'O Desafio do bis embaralha seis notas. Na Soma da sorte, escolha três peças para alcançar o total sorteado. Todos os jogadores ativos podem resolver, mesmo fora de sua vez. A primeira solução válida recebe R$ 90. Se ninguém resolver, a partida continua após o prazo.',
    ],
    [
      Coins,
      'Visite as barracas e as praças',
      'Na barraca, cada item custa R$ 25. Há 30% de chance de funcionar e 70% de perder um passo no próximo turno. Nas praças, você pode pagar por um mutirão, uma batida policial, um arrastão ou um balão clandestino. Confira o efeito antes de confirmar. Ele também pode atingir você.',
    ],
    [
      Signpost,
      'Escolha o caminho',
      `A rua azul passa por quatro imóveis e é grátis. O atalho rosa custa ${money(shortcutFare)} e chega à mesma praça em quatro passos, dois a menos. Você se aproxima mais cedo do bônus de R$ 300 por volta. O que faltar para pagar sai dos próximos bônus de volta.`,
    ],
    [
      Plane,
      'Embarque nas casas de viagem',
      'Um barco, balão ou avião leva você direto a outro imóvel. Lá você pode comprar, passar a vez ou pagar aluguel. O transporte não rende o bônus de volta. A mina pode dar lucro ou prejuízo e a colheita melhora de graça um imóvel ou paga R$ 180.',
    ],
    [
      Map,
      'Explore o mapa',
      'Arraste para olhar em volta. Use a roda do mouse ou dois dedos para ajustar a distância. Em Legenda, confira as cores e as letras dos pares. No Raio-X, os números mostram onde cada pessoa está. Toque na lista de jogadores para localizar alguém ou em Mais para mudar o realce.',
    ],
    [
      Coins,
      'Invista no seu patrimônio',
      'Faça uma operação antes de lançar os dados e outra se cair no seu imóvel. O imóvel começa com uma estrela. Cada melhoria custa metade do preço e acrescenta uma estrela. Com duas estrelas você recebe o dobro do aluguel básico e com três, o triplo. O par ativo rende 50% a mais. A hipoteca libera metade do valor e suspende o aluguel até a quitação com 10% de juros.',
    ],
    [
      Coins,
      'Acompanhe o mercado',
      'A demanda ajusta os aluguéis. As paradas no bairro e no setor atraem público. Imóveis do mesmo setor no mesmo bairro disputam clientes. No fim da rodada, imóveis ativos geram renda e podem ganhar ou perder valor. A ficha mostra a projeção com as condições atuais.',
    ],
    [
      Users,
      'Negocie com outros jogadores',
      'Abra Propostas pelo menu ou pelo painel. Você pode enviar uma proposta por rodada, com até dois imóveis sem hipoteca de cada lado e dinheiro de um só lado. Quem recebe pode aceitar ou recusar. Quem enviou pode cancelar antes da troca. O aceite é definitivo.',
    ],
    [
      Coins,
      'Reserve dinheiro para o IPTU',
      'A partir da terceira rodada, o jogo cobra 6% do preço com melhorias no início do seu turno a cada duas rodadas. O imposto também vale para imóveis hipotecados ou danificados.',
    ],
    [
      Building2,
      'Evite os desastres',
      'Se você não pagar, o seguro cobre o aluguel do dono. Você deve 120% do aluguel mais o custo de um reparo. A dívida reduz seu patrimônio e sai dos bônus de volta. O primeiro dano corta o aluguel pela metade. O segundo interdita o imóvel. O dono pode reparar cada dano por 15% do preço original.',
    ],
    [
      Map,
      city ? 'Festival de bairro' : 'Complete o passaporte',
      city
        ? 'O festival muda de bairro a cada duas rodadas. Os aluguéis sobem 25% no bairro em festa. Consulte o Raio-X antes de escolher onde parar.'
        : `Termine uma jogada em cada ilha e ganhe R$ 240 ao completar o passaporte. Na ilha em festa os aluguéis sobem 25%. Ganhe ${money(festivalReward)} na primeira visita de cada edição.`,
    ],
    [
      Sparkles,
      'Ative a atração',
      'Cada compra ou nova estrela ativa a atração do imóvel. Confira o efeito antes de decidir. O concerto do Teatro Amazonas aproxima todos pelas pistas. Esses deslocamentos não ativam as casas, as tarifas nem os bônus de volta. No Cristo Redentor, a próxima soma cai pela metade e arredonda para cima. Os passos extras ficam guardados até passar a lentidão.',
    ],
    [
      Timer,
      'Jogue no seu tempo',
      'O prazo vale para o turno inteiro, incluindo o caminho e a compra. Ao expirar, o jogo usa suas regras. A reserva protege seu caixa nas compras e reformas automáticas. Volte pelo link ou por Minhas salas. Abra Desde sua vez para conferir o saldo, as jogadas recentes e as propostas recebidas.',
    ],
    [
      Trophy,
      'Vença a partida',
      'Vence o maior patrimônio, com melhorias e descontos por danos, dívidas e hipotecas. Em caso de empate, vale o maior saldo e depois a ordem de entrada. Na falta de dinheiro para impostos ou eventos, o jogo vende os imóveis mais baratos pela metade do valor. O banco retoma os hipotecados sem pagar um novo crédito. Quem não conseguir pagar sai da disputa. Se sobrar uma pessoa, ela vence.',
    ],
  ] as const
  return (
    <div className="stack guide">
      {sections.map(([Icon, title, body]) => (
        <article key={title}>
          <Icon />
          <div>
            <h3>{title}</h3>
            <p>{body}</p>
          </div>
        </article>
      ))}
      <button className="green" onClick={close}>
        Entendi
      </button>
    </div>
  )
}
