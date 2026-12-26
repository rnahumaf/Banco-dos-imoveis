import { bar, themes, type Note } from './music'
import { samples } from './samples'
import type { Setting } from '../shared/venues'

export type Mix = { muted: boolean; music: number; effects: number }
export function readMix(): Mix {
  const volume = (name: string, fallback: number) => {
    const n = Number(localStorage.getItem(name) ?? fallback)
    return n >= 0 && n <= 100 ? n : fallback
  }
  return {
    muted: localStorage.getItem('bdi:silent') === '1',
    music: volume('bdi:music', 36),
    effects: volume('bdi:effects', 72),
  }
}
let mix = readMix()
let island: number | null = null
let interior: Setting | null = null
let transition: number | undefined
const listeners = new Set<() => void>()
export const scene = () => island
export const levels = () => mix
export function onScene(callback: () => void) {
  listeners.add(callback)
  return () => {
    listeners.delete(callback)
  }
}

// A trilha de cada ilha continua disponível mesmo antes de carregar os clipes do jogo.
function studio() {
  const ctx = new AudioContext()
  const master = ctx.createGain(),
    music = ctx.createGain(),
    bed = ctx.createGain(),
    effects = ctx.createGain()
  master.gain.value = 0.82
  music.gain.value = effects.gain.value = 0
  master.connect(ctx.destination)
  music.connect(bed).connect(master)
  effects.connect(master)
  // Reflexões curtas e diferentes em cada canal dão espaço aos instrumentos, sem eco na interface.
  const room = ctx.createConvolver(),
    returnLevel = ctx.createGain()
  const impulse = ctx.createBuffer(2, Math.round(ctx.sampleRate * 0.58), ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel)
    for (let n = Math.round(0.018 * ctx.sampleRate); n < data.length; n++)
      data[n] = (Math.random() * 2 - 1) * (1 - n / data.length) ** 3
  }
  room.buffer = impulse
  returnLevel.gain.value = 0.19
  room.connect(returnLevel).connect(music)
  const bank = samples(ctx, music, room, sync)
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const noiseData = buffer.getChannelData(0)
  for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1
  const wave = (...harmonics: number[]) =>
    ctx.createPeriodicWave(new Float32Array(harmonics.length + 1), Float32Array.of(0, ...harmonics))
  const waves = {
    bass: wave(1, 0.33, 0.09),
    guitar: wave(1, 0.52, 0.31, 0.18, 0.08, 0.035),
    keys: wave(1, 0.16, 0.03, 0.07, 0.015, 0.036),
    flute: wave(1, 0.11, 0.075, 0.02),
    strings: wave(0.85, 0.72, 0.44, 0.28, 0.18, 0.135, 0.08, 0.067),
    reed: wave(1, 0.45, 0.32, 0.19, 0.11, 0.1, 0.06),
  }
  type Timbre = keyof typeof waves
  function envelope(
    source: AudioScheduledSourceNode,
    output: AudioNode,
    bus: AudioNode,
    t: number,
    length: number,
    volume: number,
    attack: number,
    hold = 0,
  ) {
    const fader = ctx.createGain()
    fader.gain.setValueAtTime(0, t)
    fader.gain.linearRampToValueAtTime(volume, t + attack)
    if (hold > attack) fader.gain.linearRampToValueAtTime(volume * 0.76, t + hold)
    fader.gain.exponentialRampToValueAtTime(0.00001, t + length)
    output.connect(fader).connect(bus)
    source.start(t)
    source.stop(t + length + 0.005)
  }
  function tone(
    bus: AudioNode,
    t: number,
    hz: number,
    length: number,
    level: number,
    voice?: Timbre,
    to = hz,
  ) {
    const note = ctx.createOscillator()
    if (voice) note.setPeriodicWave(waves[voice])
    note.frequency.setValueAtTime(hz, t)
    if (to !== hz) note.frequency.exponentialRampToValueAtTime(to, t + length * 0.64)
    const swell = voice === 'flute' || voice === 'reed'
    if (swell) {
      note.detune.setValueAtTime(voice === 'flute' ? -21 : -9, t)
      note.detune.linearRampToValueAtTime(0, t + 0.058)
      for (let n = 1; n * 0.095 < length; n++)
        note.detune.linearRampToValueAtTime((n % 2 === 0 ? 1 : -1) * Math.min(7, n * 1.5), t + n * 0.095)
    }
    const body = voice === 'bass' ? 0.27 : voice === 'guitar' ? 0.11 : voice === 'strings' ? 0.08 : 0
    envelope(note, note, bus, t, length, level, swell ? 0.038 : 0.005, length * (swell ? 0.59 : body))
  }
  function noise(bus: AudioNode, t: number, hz: number, length: number, level: number, attack = 0.003) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter()
    src.buffer = buffer
    src.playbackRate.value = 0.92 + Math.random() * 0.14
    filter.type = 'bandpass'
    filter.frequency.value = hz
    filter.Q.value = 0.68
    src.connect(filter)
    envelope(src, filter, bus, t, length, level, attack)
  }
  function play(bus: AudioNode, start: number, note: Note) {
    const { voice, at, midi, length, volume } = note
    const t = start + at + Math.random() * 0.008,
      hz = 440 * 2 ** ((midi - 69) / 12)
    switch (voice) {
      case 'shaker':
        noise(bus, t, 5600, length, volume, 0.012)
        break
      case 'bell':
        tone(bus, t, 3520, length, volume * 0.44)
        tone(bus, t, 5312, length * 0.6, volume * 0.25)
        break
      case 'rim':
        noise(bus, t, 1860, length, volume * 1.3)
        tone(bus, t, 526, length * 0.85, volume)
        break
      case 'drum':
        tone(bus, t, hz * 1.73, length, volume, undefined, hz * 0.84)
        noise(bus, t, 410, 0.071, volume * 0.52)
        break
      default: {
        const sustain = voice === 'bass' ? 0.22 : voice === 'guitar' ? 0.35 : voice === 'strings' ? 0.36 : 0.2
        const strength = volume * (0.89 + Math.random() * 0.16)
        tone(bus, t, hz, length + sustain, strength, voice)
        if (voice === 'reed' || voice === 'strings')
          tone(bus, t, hz * 1.005, length + 0.19, volume * 0.38, voice)
        if (voice === 'flute') noise(bus, t, 1630, 0.135, volume * 0.23, 0.03)
      }
    }
  }
  // O relógio da Web Audio fixa o tempo musical mesmo durante quadros 3D demorados.
  let current: { bus: GainNode; theme: number; next: number; measure: number } | undefined
  let timer: number | undefined
  function schedule() {
    if (!current || ctx.state !== 'running') return
    const now = ctx.currentTime
    if (current.next > now + 0.44) return
    const start = Math.max(current.next, now + 0.016)
    const measure = bar(themes[current.theme], current.measure++)
    for (const note of measure.notes) play(current.bus, start, note)
    current.next = start + measure.seconds
  }
  function sync() {
    const now = ctx.currentTime
    const quiet = mix.muted || document.hidden
    effects.gain.setTargetAtTime(quiet ? 0 : mix.effects / 100, now, 0.01)
    music.gain.setTargetAtTime(quiet ? 0 : mix.music / 100, now, quiet ? 0.01 : 0.035)
    const selected = quiet || mix.music === 0 ? null : island
    const inside = bank.background(selected, interior, !quiet && mix.effects > 0)
    const area = inside ? null : selected
    if (current?.theme === area) return
    if (current) {
      clearInterval(timer)
      const old = current.bus
      old.gain.setTargetAtTime(0, now, 0.13)
      window.setTimeout(() => old.disconnect(), 850)
      current = undefined
    }
    if (area !== null) {
      const bus = ctx.createGain()
      bus.connect(music)
      bus.connect(room)
      bus.gain.setValueAtTime(0, now)
      bus.gain.linearRampToValueAtTime(0.74, now + 0.46)
      current = { bus, theme: area, measure: 0, next: now }
      schedule()
      timer = window.setInterval(schedule, 160)
    }
  }
  sync()
  function step(wood: boolean, right: boolean) {
    const t = ctx.currentTime
    const f = (right ? 1.05 : 0.94) * (0.94 + Math.random() * 0.12)
    const side = ctx.createStereoPanner()
    side.pan.value = right ? 0.19 : -0.19
    side.connect(effects)
    // Impacto do salto, sola e atrito. A tábua acrescenta uma ressonância oca.
    const force = (right ? 1 : 0.88) * (0.88 + Math.random() * 0.19)
    if (bank.play(wood ? 'wood' : 'paving', side, 0.23 * force, 0, f)) return
    tone(side, t, (wood ? 189 : 118) * f, 0.139, 0.134 * force, undefined, (wood ? 123 : 60) * f)
    noise(side, t, (wood ? 976 : 602) * f, 0.109, 0.25 * force, 0.008)
    noise(side, t + 0.027, (wood ? 2200 : 2890) * f, 0.107, 0.064 * force, 0.016)
    if (wood) tone(side, t + 0.006, 314 * f, 0.163, 0.075, 'guitar')
  }
  function action(setting: Setting) {
    const source = {
      theater: 'switch',
      coffee: 'pour',
      agency: 'keys',
      station: 'wood',
      market: 'paving',
      atelier: 'switch',
      harbor: 'wood',
      gallery: 'paper',
      plaza: 'switch',
    } as const
    if (!bank.play(source[setting], effects, 0.2)) cue('click')
  }
  function cue(type: Effect) {
    const t = ctx.currentTime
    if (type !== 'click') {
      // Abaixa a trilha durante o gesto para que o som da ação continue nítido.
      bed.gain.cancelScheduledValues(t)
      bed.gain.setTargetAtTime(0.58, t, 0.02)
      bed.gain.setTargetAtTime(1, t + (type === 'concert' ? 1.7 : 0.38), 0.22)
    }
    if (type === 'click' && bank.play('switch', effects, 0.14)) return
    if (type === 'roll' && bank.play('dice', effects, 0.39)) return
    if (type === 'keys' && bank.play('keys', effects, 0.22)) return
    if (type === 'bonus' && bank.play('coins', effects, 0.31)) return
    if (type === 'rent' && bank.play('paper', effects, 0.23)) {
      bank.play('coins', effects, 0.26, 0.14, 0.88)
      return
    }
    if ((type === 'purchase' || type === 'deal') && bank.play('paper', effects, 0.2)) {
      bank.play('coins', effects, 0.26, 0.13)
      bank.play('keys', effects, 0.2, 0.4)
      return
    }
    if (type === 'deal') type = 'purchase'
    if ((type === 'repair' || type === 'upgrade') && bank.play('hammer', effects, 0.3)) {
      if (type === 'upgrade') bank.play('keys', effects, 0.18, 0.4, 1.1)
      return
    }
    if (type === 'concert' || type === 'view') {
      const theater = type === 'concert'
      const melody = theater ? [64, 67, 72, 71, 69, 67, 64, 67, 74, 72] : [67, 74, 78, 81]
      melody.forEach((note, i) => {
        const start = t + i * (theater ? 0.177 : 0.265)
        const hz = 440 * 2 ** ((note - 69) / 12)
        tone(effects, start, hz, theater ? 0.44 : 0.88, 0.102, 'flute')
        if (i % 2 === 0) tone(effects, start, hz / 2, 0.72, 0.074, 'keys')
      })
      return
    }
    if (type === 'roll') {
      for (let i = 0; i < 8; i++) {
        const at = t + 0.048 * i + 0.006 * i * i
        noise(effects, at, 1530, 0.08, 0.26 - i * 0.017)
        tone(effects, at, 376 + Math.random() * 390, 0.09, 0.105 - i * 0.008, 'guitar')
      }
      return
    }
    if (type === 'plane' || type === 'balloon' || type === 'boat') {
      const boat = type === 'boat'
      noise(effects, t, boat ? 1960 : type === 'balloon' ? 932 : 430, 0.88, 0.17, 0.23)
      if (boat) {
        tone(effects, t + 0.05, 293, 0.63, 0.11, 'reed')
        tone(effects, t + 0.05, 370, 0.66, 0.077, 'reed')
      } else
        tone(effects, t, type === 'plane' ? 166 : 393, 0.83, 0.105, 'flute', type === 'plane' ? 660 : 587)
      return
    }
    if (type === 'repair' || type === 'upgrade') {
      for (const s of [0, 0.124]) {
        noise(effects, t + s, 1340, 0.09, 0.2)
        tone(effects, t + s, 249, 0.115, 0.128, 'guitar', 168)
      }
    }
    if (type === 'loss') noise(effects, t, 392, 0.89, 0.28, 0.083)
    const phrase = {
      click: [76, 81],
      win: [67, 71, 74, 79, 83, 86],
      bonus: [79, 83, 86],
      loss: [62, 57, 50],
      purchase: [60, 67, 72, 76, 79],
      upgrade: [67, 74, 79, 83, 86],
      repair: [62, 69, 74],
      rent: [88, 83, 79],
      keys: [81, 88, 93],
    }[type]
    const offset = type === 'upgrade' || type === 'repair' ? 0.218 : 0
    phrase.forEach((midi, i) => {
      const at = t + offset + i * (type === 'click' ? 0.043 : 0.087)
      const hz = 440 * 2 ** ((midi - 69) / 12)
      tone(effects, at, hz, type === 'click' ? 0.21 : 0.53, 0.126, 'keys')
      if (type === 'rent' || type === 'purchase' || type === 'keys') tone(effects, at, hz * 2.01, 0.31, 0.036)
    })
  }
  function melody(n: number) {
    const hz = [261.63, 293.66, 329.63, 349.23, 392, 440][n - 1]
    if (!hz) return
    tone(effects, ctx.currentTime, hz, 0.39, 0.165, 'guitar')
    tone(effects, ctx.currentTime, hz * 2, 0.27, 0.062, 'keys')
  }
  return { ctx, sync, cue, step, melody, action, finale: bank.finale, dispose: bank.dispose }
}

type Effect =
  | 'concert'
  | 'view'
  | 'click'
  | 'roll'
  | 'win'
  | 'bonus'
  | 'loss'
  | 'purchase'
  | 'deal'
  | 'upgrade'
  | 'repair'
  | 'rent'
  | 'keys'
  | 'plane'
  | 'balloon'
  | 'boat'
let player: ReturnType<typeof studio> | undefined
function unlock() {
  if (!window.AudioContext || mix.muted || document.hidden) return
  try {
    player ??= studio()
    if (player.ctx.state !== 'running') void player.ctx.resume().catch(() => {})
  } catch {
    // Um aparelho sem áudio disponível ainda pode jogar.
  }
}
export function listenToAudio() {
  function visible() {
    player?.sync()
    if (document.hidden) void player?.ctx.suspend().catch(() => {})
    else if (player) unlock()
  }
  document.addEventListener('click', unlock, true)
  document.addEventListener('keydown', unlock, true)
  document.addEventListener('visibilitychange', visible)
  return () => {
    document.removeEventListener('click', unlock, true)
    document.removeEventListener('keydown', unlock, true)
    document.removeEventListener('visibilitychange', visible)
    interior = null
    soundtrack(null)
    player?.dispose()
    void player?.ctx.close()
    player = undefined
  }
}
export function interiorMusic(setting: Setting | null) {
  if (setting === interior) return
  interior = setting
  player?.sync()
}
export function soundtrack(area: number | null) {
  if (island === area) return
  island = area
  // Não empilha introduções quando o usuário arrasta o mapa de uma ilha para outra.
  clearTimeout(transition)
  if (area === null) player?.sync()
  else transition = window.setTimeout(() => player?.sync(), 185)
  listeners.forEach((fn) => fn())
}
export function setMix(settings: Mix) {
  mix = settings
  localStorage.setItem('bdi:silent', mix.muted ? '1' : '0')
  localStorage.setItem('bdi:music', String(mix.music))
  localStorage.setItem('bdi:effects', String(mix.effects))
  unlock()
  player?.sync()
  listeners.forEach((fn) => fn())
}
function audible() {
  return !document.hidden && !mix.muted && mix.effects > 0 && player
}
export function playNote(n: number) {
  if (audible()) player!.melody(n)
}
export function footstep(wood: boolean, right: boolean) {
  if (audible()) player!.step(wood, right)
}
export function playAction(setting: Setting) {
  if (audible()) player!.action(setting)
}
export function chime(type: Effect = 'click') {
  if (type === 'win' && !document.hidden && !mix.muted && mix.music && player?.finale()) return
  if (audible()) player!.cue(type)
}
