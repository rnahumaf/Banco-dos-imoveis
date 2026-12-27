import { music } from './music'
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
let playing = false
const listeners = new Set<() => void>()
export const levels = () => mix
export function onMix(callback: () => void) {
  listeners.add(callback)
  return () => {
    listeners.delete(callback)
  }
}

function studio() {
  const ctx = new AudioContext()
  const master = ctx.createGain(),
    effects = ctx.createGain()
  master.gain.value = 0.82
  effects.gain.value = 0
  master.connect(ctx.destination)
  effects.connect(master)
  const background = music(ctx, master)
  const bank = samples(ctx)
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const noiseData = buffer.getChannelData(0)
  for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1
  const wave = (...harmonics: number[]) =>
    ctx.createPeriodicWave(new Float32Array(harmonics.length + 1), Float32Array.of(0, ...harmonics))
  const waves = {
    guitar: wave(1, 0.52, 0.31, 0.18, 0.08, 0.035),
    keys: wave(1, 0.16, 0.03, 0.07, 0.015, 0.036),
    flute: wave(1, 0.11, 0.075, 0.02),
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
    const body = voice === 'guitar' ? 0.11 : 0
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
  function sync() {
    const quiet = mix.muted || document.hidden
    const level = quiet ? 0 : mix.effects / 100
    effects.gain.setTargetAtTime(level, ctx.currentTime, 0.01)
    if (level) void bank.preload()
    background.sync(playing, quiet, mix.music)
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
  function impact(speed: number) {
    const strength = Math.min(1, speed / 16)
    noise(effects, ctx.currentTime, 1600 + 550*strength, .066, .22*strength, .001)
    tone(effects, ctx.currentTime, 380 + 110*strength, .07, .14*strength, undefined, 146)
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
    if (type === 'rain' || type === 'owl') {
      noise(effects, t, type === 'rain' ? 2400 : 3900, .82, .1, .12)
      if (type === 'rain') noise(effects, t + .21, 95, .95, .23, .06)
      return
    }
    if (type === 'urutau' || type === 'matinta' || type === 'song') {
      // Chamados curtos e estilizados, no mesmo controle de volume dos outros efeitos.
      if (type === 'urutau') tone(effects, t, 870, .91, .085, 'flute', 297)
      if (type === 'matinta') tone(effects, t, 1340, .63, .072, undefined, 2450)
      if (type === 'song') for (let i = 0; i < 4; i++)
        tone(effects, t + i * .11, 1380 + i * 130, .19, .046, undefined, 2780)
      return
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
    if (type === 'view') {
      // Os dois tempos do obturador da câmera no mirante.
      if (!bank.play('switch', effects, 0.12, 0, 1.12)) noise(effects, t, 2050, 0.05, 0.08)
      noise(effects, t + 0.068, 1120, 0.12, 0.11)
      return
    }
    if (type === 'concert' || type === 'win') {
      bank.play('applause', effects, type === 'win' ? 0.18 : 0.15)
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
  function dispose() {
    background.dispose()
    bank.dispose()
    void ctx.close().catch(() => {})
  }
  return { ctx, sync, cue, step, impact, melody, action, dispose }
}

type Effect =
  | 'rain' | 'owl' | 'urutau' | 'matinta' | 'song'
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
export const audioContext = () => player?.ctx
function unlock() {
  if (!window.AudioContext || mix.muted || document.hidden) return
  try {
    if (!player) {
      player = studio()
      listeners.forEach((fn) => fn())
    }
    if (player.ctx.state !== 'running') void player.ctx.resume().catch(() => {})
  } catch {
    // Um aparelho sem áudio disponível ainda pode jogar.
  }
}
export function listenToAudio() {
  function visible() {
    if (!player) return
    player.sync()
    if (document.hidden) void player.ctx.suspend().catch(() => {})
    // Enfileira a retomada mesmo se a suspensão anterior ainda não terminou.
    else if (!mix.muted) void player.ctx.resume().catch(() => {})
  }
  document.addEventListener('click', unlock, true)
  document.addEventListener('keydown', unlock, true)
  document.addEventListener('visibilitychange', visible)
  return () => {
    document.removeEventListener('click', unlock, true)
    document.removeEventListener('keydown', unlock, true)
    document.removeEventListener('visibilitychange', visible)
    playing = false
    player?.dispose()
    player = undefined
  }
}
export function soundtrack(active: boolean) {
  if (playing === active) return
  playing = active
  player?.sync()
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
export function dieImpact(speed: number) {
  if (audible()) player!.impact(speed)
}
export function footstep(wood: boolean, right: boolean) {
  if (audible()) player!.step(wood, right)
}
export function playAction(setting: Setting) {
  if (audible()) player!.action(setting)
}
export function chime(type: Effect = 'click') {
  if (audible()) player!.cue(type)
}
