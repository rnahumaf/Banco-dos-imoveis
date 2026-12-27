import { Coffee, Footprints, Microscope, ShieldCheck } from 'lucide-react'
import type { EventKey } from '../../shared/circuit-events'
import ship from './navio.svg'
import './scene.css'

export type Landscape = 'ship' | 'flood' | 'storm' | 'market' | 'ghost' | 'lights' | 'river' | 'festival'
  | 'lab' | 'shield' | 'tracks' | 'coffee' | 'traffic' | 'paddle' | 'bird' | 'macaws' | 'beast'
  | 'fish' | 'snake' | 'dolphin' | 'lily'

function Bird({ bright }: { bright: boolean }) {
  return <g fill={bright ? '#ff5e35' : '#c99862'}>
    <path d="M45 109L131 90L212 46L178 99L124 116Z"/>
    <path d="M92 116L174 75L158 106Z" fill={bright ? '#1f86cc' : '#583954'}/>
    <path d="M133 104L165 52Q193 22 216 53L213 87L188 117L160 120Z"/>
    <path d="M182 60Q217 36 218 73L208 90L188 82Z" fill="#fff9d0"/>
    <path d="M213 63L234 72L214 84Z" fill="#ffc143"/>
    <circle cx="204" cy="64" r="9" fill="#183649"/><circle cx="207" cy="61" r="3" fill="white"/>
    <g className="wing">
      <path d="M188 90L124 92L69 10L127 24Z"/>
      <path d="M144 87L122 95L65 50L83 46L61 21L102 32Z" fill={bright ? '#306be0' : '#513964'}/>
      <path d="M169 91L141 88L98 28L121 47Z" fill={bright ? '#ffcd42' : '#ffe1b8'}/>
    </g>
    <g className="call" stroke="#ffef98" fill="none" strokeWidth="5" strokeLinecap="round">
      <path d="M248 56Q262 70 248 85M260 43Q291 70 260 100"/>
    </g>
  </g>
}

function Houses({ scene }: { scene: Landscape }) {
  return <>
    <g fill="#10355b">
      {[27, 56, 31, 69, 88, 48, 74, 47, 89, 32, 63, 37].map((height, i) =>
        <g key={i} transform={'translate(' + i * 29 + ' ' + (140 - height) + ')'}>
          <path d={'M0 0L17 -6H28V' + height + 'H0Z'} />
          <path className="windows" d={'M7 5v' + (height - 9) + 'M19 5v' + (height - 10)} stroke="#ffdb78"
            strokeWidth="6" strokeDasharray="6 6" style={{ animationDelay: i * .09 + 's' }} />
        </g>)}
    </g>
    {(scene === 'ghost' || scene === 'festival') && <>
      <path fill="#f3a07d" d="M80 145V80H132V55H204V80H257V145Z"/>
      <path fill="#4b9774" d="M130 59Q126 26 168 16Q207 23 208 59Z"/>
      <path stroke="#ffe7a2" strokeWidth="5" fill="none" d="M139 42l15 11 13-15 14 15 15-13M121 60h92M70 83h201M74 106h189"/>
      <path stroke="#523153" strokeWidth="12" strokeDasharray="18 8" d="M91 96h159M99 124h151"/>
      {scene === 'ghost' && <g className="apparition">
        <path fill="#a4fafa" d="M127 131Q131 107 119 81Q106 24 163 23Q198 25 197 68Q195 95 231 121L198 112L184 127L162 118Z"/>
        <path fill="#16456c" d="M143 55q8-10 10 7q-5 21-10-7M166 56q8-10 9 6q-5 21-9-6"/>
      </g>}
    </>}
    {scene === 'traffic' && <g className="bus">
      <path d="M53 118L61 71H238L267 100L270 132H53Z" fill="#ffa72b"/>
      <path d="M66 80H233L251 100H63Z" fill="#bbfcfe"/>
      <path d="M75 90H227" stroke="#154660" strokeWidth="19" strokeDasharray="22 6"/>
      <circle cx="95" cy="131" r="15" fill="#151c38"/><circle cx="235" cy="131" r="15" fill="#151c38"/>
      <path d="M263 112L332 80V127Z" fill="#ffffaa" opacity=".7"/>
    </g>}
  </>
}

function Market() {
  return <>
    <path fill="#ffc468" d="M96 65H233V130H96ZM84 103H247V142H84Z"/>
    <path d="M110 71H221V103H110Z" fill="#773842"/>
    <g fill="#6ed667"><circle cx="132" cy="98" r="10"/><circle cx="144" cy="93" r="10"/><circle cx="156" cy="98" r="10"/></g>
    <g className="awning">
      <path d="M76 66L110 33H223L254 66V77H76Z" fill="#f25e42"/>
      <path d="M106 77V66L131 33H148L137 66V77ZM166 77V33H187L195 65V77ZM223 77V66L207 33H222L253 66V77Z" fill="#fff3c6"/>
    </g>
  </>
}

function Wildlife({ scene }: { scene: Landscape }) {
  if (scene === 'beast') return <g className="peek">
    <path fill="#422938" d="M58 153L83 77L98 84L100 42L121 56L152 15L155 37L192 14L195 35L235 25L223 56L253 47L248 81L289 147Z"/>
    <path fill="#865046" d="M90 135L118 99L119 66L163 87L208 61L219 120L194 109L179 135L147 125L139 144Z"/>
    <g className="glow" fill="#ffdc43"><path d="M117 72L151 88Q119 104 117 72M210 72L178 88Q210 104 210 72"/></g>
    <path fill="#175c44" d="M0 149L32 85L89 124L90 90L162 149L231 123L234 97L248 111L309 76L295 130L333 109L340 150Z"/>
    <path fill="#43ab69" d="M32 85L43 146L93 146ZM309 76L262 149L238 132Z"/>
  </g>
  if (scene === 'lily') return <g className="float">
    <ellipse cx="167" cy="118" rx="119" ry="22" fill="#3d995a"/>
    <path fill="#92cc4b" d="M48 115Q158 70 285 115L173 107L104 129Z"/>
    <path fill="#ff9bab" d="M168 117Q100 123 105 65L153 83L169 29L187 76L229 64Q234 125 168 117Z"/>
    <path fill="#fff8c4" d="M165 117Q120 99 137 69L165 92L193 55Q210 98 165 117Z"/>
  </g>
  if (scene === 'snake') return <g className="float">
    <path d="M21 137Q74 63 130 126T221 110T249 58" fill="none" stroke="#63c670" strokeWidth="28"/>
    <path fill="#8ee078" d="M212 57L237 21L274 28L293 47L266 69L239 75Z"/>
    <circle cx="256" cy="41" fill="#163344" r="7"/><path d="M282 55l23 10 15-5" stroke="#ff6254" strokeWidth="5" fill="none"/>
  </g>
  if (scene === 'fish') return <>{[0, 1, 2, 3].map(i =>
    <g key={i} transform={'translate(' + (i * 73 + 18) + ' ' + (i % 2 ? 94 : 52) + ')'}>
      <g className="leap" style={{ animationDelay: -.32 * i + 's' }}>
        <path d="M0 0L19 9Q51 -16 71 9Q53 33 19 15L0 26Z" fill={i % 2 ? '#ff9c53' : '#90f7ff'}/>
        <circle r="4" cx="56" cy="6" fill="#113355"/>
      </g>
    </g>)}</>
  return <g className="leap">
    <path fill="#f7799e" d="M69 139Q91 69 130 64L120 30L171 51Q240 34 251 82L293 107L235 107Q171 70 112 124L116 153L82 139L44 150Z"/>
    <path fill="#ffc7cf" d="M97 122Q174 56 282 104L235 107Q171 70 112 124Z"/>
    <circle r="6" cx="224" cy="73" fill="#331f4e"/>
  </g>
}

const emblems = { lab: Microscope, shield: ShieldCheck, tracks: Footprints, coffee: Coffee }
export function Art({ scene, event }: { scene: Landscape; event?: EventKey }) {
  if (scene in emblems) {
    const Icon = emblems[scene as keyof typeof emblems]
    return <g className="float">
      <circle cx="170" cy="83" r="58" fill="#142d58" stroke="#fff1bd" strokeWidth="5"/>
      <Icon x={135} y={48} size={70} color="#fff3b2" />
      <g className="orbit" fill="#fff59d">{[0, 60, 120, 180, 240, 300].map(a =>
        <circle key={a} cx="170" cy="11" r="4" transform={'rotate(' + a + ' 170 83)'} />)}</g>
      {event === 'cuts' && <path d="M131 127L209 39" stroke="#ff7654" strokeWidth="8"/>}
    </g>
  }
  switch (scene) {
    case 'macaws': case 'bird': return <Bird bright={scene === 'macaws' || event === 'song'} />
    case 'traffic': case 'river': case 'lights': case 'festival': case 'ghost': return <Houses scene={scene} />
    case 'storm': case 'market': return <Market />
    case 'ship': case 'flood': return <image className="float" width="340" height="160" href={ship}/>
    case 'paddle': return <g className="rowing">
      <path d="M72 145L112 94L283 16L292 26L125 113Z" fill="#aa592e"/>
      <path d="M62 120L119 77L170 75L128 121L69 145Z" fill="#ffca65"/>
      <path d="M69 145L170 75L128 121Z" fill="#ec7840"/>
      <path d="M275 10L300 38" stroke="#ffce72" strokeWidth="14" strokeLinecap="round"/>
    </g>
    default: return <Wildlife scene={scene} />
  }
}

export function Scene({ scene, event }: { scene: Landscape; event?: EventKey }) {
  const water = ['river', 'fish', 'lily', 'flood', 'dolphin', 'snake', 'paddle', 'ship'].includes(scene)
  return <div className="story-scene" data-scene={scene} aria-hidden="true">
    {water && <div className="waves" />}
    <svg className="story-art" viewBox="0 0 340 160"><Art {...{ scene, event }} /></svg>
    {water && <div className="waves foam" />}
    {(scene === 'storm' || scene === 'flood') && <div className="rain" />}
  </div>
}
