import { useEffect, useRef, useState } from 'react'
import { ArrowUpLeft, Coins, FerrisWheel, Landmark, Sparkles } from 'lucide-react'
import { board, colors, districts, type Room } from '../shared/game'

function point(i: number) {
  const x = i < 6 ? 6 - i : i < 12 ? 0 : i < 18 ? i - 12 : 6
  const y = i < 6 ? 6 : i < 12 ? 12 - i : i < 18 ? 0 : i - 18
  return { x: 550 + (x - y) * 76, y: 370 + (x + y - 6) * 49 }
}

function Pawn({ color, x, y, scale = 1 }: { color: number; x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`}>
      <ellipse cx="3" cy="1" rx="23" ry="9" fill="#392007" opacity=".22" />
      <path
        d="M-19 -7Q-19 -11 -14 -14Q-7 -20 -7 -35H7Q7 -20 14 -14Q19 -11 19 -7V-3A19 7 0 0 1 -19 -3Z"
        fill={`url(#p${color})`}
        stroke="#253530"
        strokeOpacity=".28"
        strokeWidth="1.6"
      />
      <path d="M-18 -9C-15 -1 15 -1 18 -9" fill="none" stroke="white" opacity=".45" strokeWidth="2" />
      <circle cy="-41" r="14.5" fill={`url(#b${color})`} stroke="#123438" strokeOpacity=".2" />
      <ellipse cx="-5" cy="-47" rx="4.5" ry="3.2" fill="white" opacity=".8" />
    </g>
  )
}
function Die({ n, x, angle }: { n: number; x: number; angle: number }) {
  const pips = [
    [0, 0],
    [-14, -14],
    [14, 14],
    [-14, 14],
    [14, -14],
    [-14, 0],
    [14, 0],
  ]
  return (
    <g transform={`translate(${x},488) rotate(${angle})`}>
      <rect x="-32" y="-21" width="64" height="61" rx="13" fill="#085e66" opacity=".4" />
      <rect x="-32" y="-24" width="64" height="58" rx="12" fill="url(#die-side)" stroke="#915d2a" />
      <rect
        x="-32"
        y="-32"
        width="64"
        height="56"
        rx="12"
        fill="url(#cream)"
        stroke="#fffcf0"
        strokeWidth="2"
      />
      {pips.map(([cx, cy], i) =>
        (!i && n % 2) || (i > 0 && i <= n - (n % 2)) ? (
          <circle key={i} cx={cx} cy={cy * 0.87 - 4} r="5.1" fill={n === 1 ? '#db4931' : '#163c41'} />
        ) : null,
      )}
    </g>
  )
}
function Tree({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${size})`}>
      <ellipse cx="6" rx="16" ry="6" fill="#00555a" opacity=".32" />
      <path d="M-3 0L-1 -20L4 -22L3 0Z" fill="#9b632e" />
      <ellipse cy="-28" rx="14" ry="19" fill="url(#leaf)" />
      <ellipse cx="-5" cy="-37" rx="4" ry="6" fill="#e6f688" opacity=".55" />
    </g>
  )
}
function City() {
  return (
    <g pointerEvents="none" transform="translate(550 359)">
      <path
        d="M-252 9 Q-160 -78 -28 -122 Q64 -118 244 -1 Q214 31 158 48 Q76 56 28 74 Q-16 90 -78 72 Q-222 53 -252 9"
        fill="#16828a"
      />
      <path
        d="M-252 1 Q-160 -78 -28 -122 Q64 -118 244 -8 Q214 23 158 40 Q76 48 28 66 Q-16 82 -78 64 Q-222 45 -252 1"
        fill="#ffe4a2"
      />
      <path
        d="M-235 -3 Q-160 -78 -28 -122 Q64 -118 231 -7 Q175 36 121 25 Q84 35 26 56 Q-14 69 -69 53 Q-186 37 -235 -3"
        fill="#78bc46"
      />
      <path d="M-183 -3L-86 -64L120 -49L190 4L31 46L-94 32Z" fill="#e3c287" />
      <path d="M-168 2L-63 -51L166 3L32 39L-94 25Z" fill="#fdf0cb" />
      <path
        d="M-103 -35Q-82 -64 -59 -74Q-48 -107 -28 -114Q-19 -153 1 -154Q26 -155 43 -98Q60 -88 65 -70L104 -37Q-6 -4 -103 -35"
        fill="url(#mountain)"
      />
      <path
        d="M-72 -51L-32 -109L-18 -115L-2 -150L-8 -87L-36 -43M9 -150L27 -94L18 -117"
        fill="#c6e679"
        opacity=".62"
      />
      <g fill="#fff5d8" stroke="#be985e" strokeLinejoin="round" strokeWidth="1.4">
        <path d="M-13 -147L-6 -189L-38 -195L-39 -202L-9 -201Q0 -205 9 -201L39 -202L38 -195L6 -189L13 -147Z" />
        <circle cy="-208" r="7" />
        <path d="M-16 -146H16V-139H-16Z" />
      </g>
      <g transform="translate(-127 -1)">
        <path
          d="M-52 -104Q-29 -126 6 -110Q31 -99 56 -116L67 -108Q36 -85 2 -98Q-19 -106 -52 -93"
          fill="#f2e8d6"
        />
        {Array.from({ length: 11 }, (_, i) => (
          <g key={i} transform={`translate(0,${i * 9})`}>
            <path d="M-53 -105 Q-32 -119 0 -104T61 -109 V-97 Q35 -79 0 -93T-53 -94Z" fill="#326c88" />
            <path d="M-54 -106 Q-32 -120 0 -105T62 -110" fill="none" stroke="url(#stone)" strokeWidth="5" />
          </g>
        ))}
        <path d="M-55 -104V-6L-42 -13V-110Z" fill="#fdf2d2" />
        <path d="M-15 -111V-13M30 -97V1" fill="none" stroke="#ffecc7" strokeWidth="2" />
      </g>
      <g transform="translate(105 12)">
        <path d="M-72 -10V-61L-29 -82L65 -69V-2L29 14Z" fill="#b44a32" />
        <path d="M-15 -85C-15 -142 47 -142 47 -85Z" fill="#11a491" stroke="#ffe498" strokeWidth="7" />
        <path
          d="M16 -138V-122M-12 -102L-1 -91L10 -105L21 -92L33 -106L45 -96"
          stroke="#ffcb2d"
          fill="none"
          strokeWidth="6"
        />
        <path d="M-30 -67L-24 -86L50 -86L68 -70L28 -50Z" fill="#feead0" />
        <path d="M-73 -12V-60L26 -47V12Z" fill="#f79060" />
        {[-57, -36, -15, 6].map((x) => (
          <g key={x} transform={`translate(${x},${x * 0.2})`}>
            <path d="M-7 -3V-21A7 7 0 0 1 7 -21V0Z" fill="#344961" stroke="#ffedc6" strokeWidth="3" />
            <rect
              x="-6"
              y="-44"
              width="12"
              height="11"
              rx="3"
              fill="#395c6a"
              stroke="#fff6dc"
              strokeWidth="2"
            />
          </g>
        ))}
        <path d="M-76 -61L27 -47L67 -69M-74 -13L27 10L66 -8" fill="none" stroke="#ffedc6" strokeWidth="7" />
        <path d="M38 -45V0M54 -53V-8" stroke="#ffba83" strokeWidth="7" />
      </g>
      {[-54, -28, -2].map((x, i) => (
        <g key={i} transform={`translate(${x},${i * 4 + 30})`}>
          <path d="M-12 0V-36L12 -32V4Z" fill={['#ffce38', '#5baedd', '#fa7440'][i]} />
          <path d="M-15 -34L-4 -46L15 -30Z" fill="#b23d19" />
          <path d="M-6 0V-13M4 -18V-26" stroke="#21546c" strokeWidth="7" />
        </g>
      ))}
      {[
        [-197, 4],
        [-174, 19],
        [-93, 27],
        [-75, 33],
        [25, 40],
        [55, 34],
        [143, 25],
        [181, 5],
        [196, -10],
      ].map(([x, y], i) => (
        <Tree key={i} x={x} y={y} size={i % 2 ? 0.85 : 1.12} />
      ))}
      <g transform="translate(-167 64)">
        <path d="M-17 0H18L11 8H-11Z" fill="#ec6638" />
        <path d="M-14 -3L0 -26V-3M3 -24L14 -3H3" fill="#fff8db" />
      </g>
      <g transform="translate(153 78) scale(.7)">
        <path d="M-17 0H18L11 8H-11Z" fill="#bb5132" />
        <path d="M-14 -3L0 -26V-3M3 -24L14 -3H3" fill="white" />
      </g>
    </g>
  )
}
function Tile({ i, g, open }: { i: number; g: Room; open: () => void }) {
  const t = board[i],
    { x, y } = point(i),
    lot = g.lots[i]
  const owner = lot && g.players.find((p) => p.id === lot.owner)
  const Icon =
    t.kind === 'start'
      ? ArrowUpLeft
      : t.kind === 'tax'
        ? Landmark
        : t.kind === 'event'
          ? Sparkles
          : t.kind === 'bonus'
            ? FerrisWheel
            : Coins
  const selected = g.status === 'playing' && g.players[g.turn].pos === i && g.stage === 'buy'
  const tint =
    districts[t.group] ??
    (t.kind === 'start'
      ? '#0c9676'
      : t.kind === 'event'
        ? '#7442aa'
        : t.kind === 'tax'
          ? '#c3512f'
          : '#e38e12')
  return (
    <g
      transform={`translate(${x},${y})`}
      tabIndex={0}
      role="button"
      aria-label={t.name}
      onClick={open}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          open()
        }
      }}
      className={'tile' + (selected ? ' active' : '')}
    >
      <path
        className="face"
        d="M-72 0L0 -46.5L72 0L0 46.5Z"
        fill={selected ? '#ffe073' : 'url(#cream)'}
        stroke="#fff6df"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M-42 -20L0 -47L42 -20L27 -14L0 -30L-27 -14Z" fill={tint} />
      {t.kind === 'property' ? (
        <>
          <text y="3" fontSize={t.short.length > 10 ? 13.4 : 15.5}>
            {t.short}
          </text>
          {owner ? (
            <g transform="translate(0,18)">
              <rect x="-24" y="-11" width="48" height="19" fill={colors[owner.color]} rx="8" />
              <text className="white" y="3" fontSize="13">
                {owner.name[0].toUpperCase()} · {lot.level + 1}
              </text>
            </g>
          ) : (
            <text className="price" y="21" fontSize="15">
              R$ {t.price}
            </text>
          )}
        </>
      ) : (
        <>
          <Icon x="-14" y="-17" width="28" height="28" color={tint} strokeWidth="2.6" />
          <text fontSize="14" y="25">
            {t.short}
          </text>
        </>
      )}
    </g>
  )
}
export function Board({ g, select }: { g: Room; select: (i: number) => void }) {
  const lastTurn = useRef(g.last?.n)
  const [step, setStep] = useState<number | null>(null)
  useEffect(() => {
    const last = g.last
    if (!last || last.n === lastTurn.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    lastTurn.current = last.n
    let count = 0
    setStep(last.from)
    const timer = setInterval(() => {
      count++
      if (count >= last.dice[0] + last.dice[1]) {
        clearInterval(timer)
        setStep(null)
      } else setStep((last.from + count) % board.length)
    }, 85)
    return () => clearInterval(timer)
  }, [g.last?.n])
  const dice = g.last?.dice ?? [5, 3]
  const spots = g.players
    .filter((p) => !p.out)
    .map((p) => ({ p, pos: step !== null && g.last?.id === p.id ? step : p.pos }))
  return (
    <svg className="board" viewBox="0 0 1100 754" aria-label="Tabuleiro do Brasil" role="group">
      <defs>
        <linearGradient id="ocean" x2="0" y2="1">
          <stop stopColor="#18a3af" />
          <stop offset="1" stopColor="#71e8dc" />
        </linearGradient>
        <linearGradient id="cream" x2=".4" y2="1">
          <stop stopColor="#fffffa" />
          <stop offset="1" stopColor="#ffe5b9" />
        </linearGradient>
        <linearGradient id="stone">
          <stop stopColor="#fff9db" />
          <stop offset=".65" stopColor="#b7baca" />
          <stop offset="1" stopColor="white" />
        </linearGradient>
        <linearGradient id="die-side">
          <stop stopColor="#dea558" />
          <stop offset="1" stopColor="#ffdc93" />
        </linearGradient>
        <linearGradient id="mountain">
          <stop stopColor="#80b637" />
          <stop offset="1" stopColor="#146647" />
        </linearGradient>
        <radialGradient id="leaf" cx=".25" cy=".2" r=".8">
          <stop stopColor="#d2ec4e" />
          <stop offset="1" stopColor="#10864f" />
        </radialGradient>
        {colors.map((color, i) => (
          <g key={i}>
            <linearGradient id={'p' + i}>
              <stop stopColor={color} />
              <stop offset=".2" stopColor="white" />
              <stop offset=".39" stopColor={color} />
              <stop offset=".75" stopColor={color} />
              <stop offset="1" stopColor="#322328" />
            </linearGradient>
            <radialGradient id={'b' + i} cx=".35" cy=".27" r=".78">
              <stop stopColor="white" />
              <stop offset=".25" stopColor={color} />
              <stop offset=".68" stopColor={color} />
              <stop offset="1" stopColor="#382125" />
            </radialGradient>
          </g>
        ))}
        <pattern id="waves" width="82" height="36" patternUnits="userSpaceOnUse">
          <path
            d="M0 11q8 3 16 0t16 0M44 30q10 3 18 0t15 0"
            fill="none"
            stroke="#e1fff9"
            strokeWidth="2.5"
            opacity=".45"
          />
        </pattern>
      </defs>
      {[
        ['#094752', 34],
        ['#e5a534', 27],
        ['#117a75', 22],
        ['#0a5657', 11],
        ['#ffd878', 6],
        ['#af783a', 0],
      ].map(([fill, dy]) => (
        <path
          key={dy}
          d="M17 370L550 26L1083 370L550 714Z"
          fill={String(fill)}
          transform={`translate(0,${dy})`}
          stroke={String(fill)}
          strokeWidth="14"
          strokeLinejoin="round"
        />
      ))}
      <path d="M170 370L550 125L930 370L550 615Z" fill="url(#ocean)" stroke="#13767a" strokeWidth="9" />
      <path d="M170 370L550 125L930 370L550 615Z" fill="url(#waves)" />
      {board.map((_, i) => (
        <Tile key={i} i={i} g={g} open={() => select(i)} />
      ))}
      <City />
      <g key={g.last?.n} className={step !== null ? 'toss' : ''} pointerEvents="none">
        <Die n={dice[0]} x={507} angle={-11} />
        <Die n={dice[1]} x={594} angle={12} />
      </g>
      <g pointerEvents="none">
        {spots.map(({ p, pos }) => {
          const peers = spots.filter((s) => s.pos === pos),
            n = peers.length
          const idx = peers.findIndex((s) => s.p.id === p.id)
          const { x, y } = point(pos)
          const dx = n <= 3 ? (idx - (n - 1) / 2) * 31 : ((idx % 3) - 1) * 30
          return (
            <Pawn
              key={p.id}
              color={p.color}
              x={x + dx}
              y={y + (n > 3 && idx > 2 ? 18 : pos === 0 ? 7 : -12)}
              scale={n > 3 ? 0.65 : n > 1 ? 0.8 : 0.97}
            />
          )
        })}
      </g>
    </svg>
  )
}
