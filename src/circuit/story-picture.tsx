import type { EventKey } from '../../shared/circuit-events'
import { Art, type Landscape } from './scene'
import './tale.css'

function Bridge() {
  return <g>
    <path fill="#113652" d="M0 76H520V86H0Z M126 105L149 14H155L178 105H164L152 50L140 105Z" />
    <g fill="none" stroke="#ffc574" strokeWidth="1.3">
      {Array.from({ length: 10 }, (_, i) => <path key={i}
        d={'M' + (14 + i * 13) + ' 75L151 ' + (18 + i * 3) + 'L' + (286 - i * 13) + ' 75'} />)}
    </g>
    <path d="M0 76H520" stroke="#ffefa4" strokeWidth="2" strokeDasharray="3 9" />
    <circle cx="152" cy="14" r="3" fill="#ff9458" className="firefly"/>
  </g>
}

function Serpent() {
  const body = 'M104 149C146 83 173 99 201 127S249 144 270 94Q285 58 316 62'
  return <g className="serpent">
    <path d={body} fill="none" stroke="#043946" strokeWidth="42" />
    <path d={body} fill="none" stroke="url(#snake-skin)" strokeWidth="37" />
    <path d={body} fill="none" stroke="#ffe082" strokeWidth="29" strokeDasharray="4 29" />
    <path d={body} transform="translate(-3 -9)" fill="none" stroke="#c7ff9c" strokeWidth="4" opacity=".5" />
    <g fill="#06685e">
      <path d="M268 72Q279 39 307 37L299 15Q322 18 327 36L344 31L355 48Q381 53 373 68Q360 88 321 88Q301 94 270 103Z" stroke="#043946" strokeWidth="5" />
      <path d="M276 69Q286 34 322 40L339 37L350 54Q380 55 367 68L325 73L285 82Z" fill="#60d87f"/>
      <path d="M283 79Q305 60 322 70Q348 78 368 66Q360 80 329 84Q301 84 289 97Z" fill="#ffe384"/>
      <path d="M299 61L283 70L287 58L304 50M314 41L303 22L319 36" fill="#26a369"/>
      <path d="M351 73L384 82L398 77M384 82L395 91" fill="none" stroke="#ff765c" strokeWidth="4" strokeLinecap="round" className="tongue" />
      <circle cx="359" cy="60" r="2.6" />
      <circle cx="325" cy="54" r="13" fill="#fee261" stroke="#053e3d" strokeWidth="3" />
      <ellipse cx="328" cy="54" rx="6" ry="10" fill="#10343a" />
      <circle cx="331" cy="50" r="3" fill="#fff"/>
    </g>
  </g>
}

function Leaves() {
  return <g>
    {[0,1].map(i => <g transform={i ? 'translate(520 0) scale(-1 1)' : undefined} key={i}>
      <path d="M0 160V28Q46 64 24 109Q62 65 85 87L42 132Q95 101 136 141L83 160Z" fill="#063d47"/>
      <path d="M0 159V82Q39 86 42 149Q72 112 105 128L68 160Z" fill="#078568"/>
      <path d="M0 140L16 152L5 108L32 146L56 115L48 145L99 137L68 160H0Z" fill="#56bf75"/>
      <path fill="#ffc452" d="M26 138L5 131L17 117L2 106L21 111L30 128L48 108L42 129Z"/>
    </g>)}
  </g>
}

export function StoryPicture({ scene, event, hour }: { scene: Landscape; event: EventKey; hour: number }) {
  const river = ['ship','fish','dolphin','lily','snake','river','flood'].includes(scene)
  const city = ['ship','traffic','festival','lights','ghost','river','flood'].includes(scene)
  const twilight = hour === 6 || hour === 18
  const noon = hour === 12
  return <div className="tale-art" data-scene={scene} data-hour={hour} aria-hidden="true">
    <svg viewBox="0 0 520 160" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="tale-sky" x2="0" y2="1">
          <stop stopColor={noon ? '#39bce2' : twilight ? '#763766' : '#141e54'} />
          <stop offset=".64" stopColor={noon ? '#bbf3ed' : twilight ? '#ff9b57' : '#1889a0'}/>
          <stop offset="1" stopColor="#90e1d0"/>
        </linearGradient>
        <linearGradient id="snake-skin" x2=".2" y2="1">
          <stop stopColor="#77e581"/><stop offset="1" stopColor="#00826b"/>
        </linearGradient>
        <linearGradient id="tale-water" x2="0" y2="1">
          <stop stopColor="#119eb2"/><stop offset="1" stopColor="#063970"/>
        </linearGradient>
      </defs>
      <rect width="520" height="160" fill="url(#tale-sky)"/>
      <circle cx="409" cy="46" r="46" fill="#fff3c4" opacity=".12"/>
      <circle cx="409" cy="46" r="33" fill="#fff6cd"/>
      {!noon && <g className="firefly" fill="#fff9ab">{Array.from({length: 27}, (_,i) =>
        <circle key={i} cx={(i*133+27)%512} cy={(i*29+8)%68} r={i%4 === 0 ? 2 : 1} />)}</g>}
      <path d="M0 76Q31 40 55 62Q103 44 136 75Q165 61 210 81Q224 53 278 66Q322 42 362 75Q420 44 460 67L520 43V160H0Z" fill="#0a4959"/>
      {city && <path d="M10 86V60H507V86" stroke="#142e53" strokeWidth="38" strokeDasharray="20 6 40 4" fill="none"/>}
      <path d="M0 84L77 73L113 86L163 77L214 92L287 85L343 101L423 71L492 83L520 70V160H0Z" fill={river ? 'url(#tale-water)' : '#056459'}/>
      {scene === 'snake' && <Bridge />}
      {river && <path className="ripple" stroke="#76edf4" strokeWidth="2" strokeDasharray="7 20 35 30 4 60" opacity=".75"
        d="M-30 96h580M-60 111h590M-15 128h557" />}
      {scene === 'snake' ? <Serpent/> : <g transform="translate(90 0)"><Art scene={scene} event={event}/></g>}
      {river && <g className="ripple">
        <path fill="#087890" d="M-50 140Q4 108 80 139T211 139T344 139T476 139T610 139V165H-50Z" />
        <path fill="none" stroke="#72eadc" strokeLinecap="round" strokeWidth="5" d="M101 136h48m20 16h56m48-24h67m14 10h22m-110 10h14" />
      </g>}
      {!city && <Leaves/>}
      {scene === 'festival' && [90,397,467].map((x,i) => <g key={i} transform={'translate('+x+' '+(42+i*19)+')'}>
        <circle r="22" className="spark-burst" fill="none" stroke={i === 1 ? '#ffe186' : '#ffb7b6'} strokeWidth="25" strokeDasharray="3 8.52" style={{animationDelay: i*.43+'s'}}/>
      </g>)}
    </svg>
  </div>
}
