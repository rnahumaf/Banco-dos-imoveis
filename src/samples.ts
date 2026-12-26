import type { Setting } from '../shared/venues'
import { themes } from './music'

// Intervalos em segundos no arquivo PCM. O ponto de contato de cada passo fica no início do recorte.
const cuts = {
  paving: [0, 0.28, 4],
  wood: [1.12, 0.28, 4],
  dice: [2.24, 0.72, 2],
  coins: [3.68, 0.48, 2],
  paper: [4.64, 0.22, 1],
  keys: [4.86, 0.5, 2],
  hammer: [5.86, 0.48, 1],
  switch: [6.34, 0.16, 2],
  pour: [6.66, 0.38, 2],
} as const
type Sample = keyof typeof cuts
const loops = { baia: 15, jardim: 12, cafe: 24 }
type Loop = keyof typeof loops
type File = 'objetos.wav' | 'volta.mp3' | `${Loop}.mp3`

export function samples(ctx: AudioContext, music: AudioNode, room: AudioNode, refresh: () => void) {
  const loading = new AbortController()
  const files = new Map<File, AudioBuffer | null>()
  const playing = new Map<Loop, { source: AudioBufferSourceNode; volume: GainNode }>()
  const last = new Map<Sample, number>()
  let ending: AudioBufferSourceNode | undefined

  function read(name: File) {
    if (!files.has(name)) {
      files.set(name, null)
      void fetch('/audio/' + name, { signal: loading.signal })
        .then(async (response) => {
          if (!response.ok) return
          const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
          if (loading.signal.aborted) return
          files.set(name, buffer)
          if (name !== 'objetos.wav' && name !== 'volta.mp3') refresh()
        })
        .catch(() => {
          // Enquanto o arquivo estiver indisponível, o estúdio mantém a síntese local.
        })
    }
    return files.get(name)
  }

  function play(name: Sample, bus: AudioNode, gain: number, delay = 0, speed = 1) {
    const buffer = read('objetos.wav')
    if (!buffer) return false
    const [start, length, variants] = cuts[name]
    const index = ((last.get(name) ?? -1) + 1) % variants
    last.set(name, index)
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = speed * (0.965 + Math.random() * 0.07)
    const volume = ctx.createGain()
    volume.gain.value = gain
    source.connect(volume).connect(bus)
    source.start(ctx.currentTime + delay, start + index * length, length)
    return true
  }

  function loop(name: Loop, gain: number, theater = false) {
    const active = playing.get(name)
    const now = ctx.currentTime
    if (active) {
      active.volume.gain.setTargetAtTime(gain, now, 0.16)
      if (!gain) {
        playing.delete(name)
        active.source.stop(now + 0.95)
      }
      return true
    }
    if (!gain) return false
    const buffer = read(`${name}.mp3`)
    if (!buffer) return false
    const source = ctx.createBufferSource()
    source.buffer = buffer
    // As duas extremidades têm 250 ms extras do próprio ciclo, fora da emenda.
    source.loop = true
    source.loopStart = 0.25
    source.loopEnd = source.loopStart + loops[name]
    const volume = ctx.createGain()
    volume.gain.value = 0
    volume.gain.setTargetAtTime(gain, now, 0.18)
    source.connect(volume).connect(music)
    if (theater) volume.connect(room)
    source.start(now, source.loopStart)
    playing.set(name, { source, volume })
    return true
  }

  function background(area: number | null, setting: Setting | null, effects: boolean) {
    if (effects) read('objetos.wav')
    if (area !== null) {
      read('volta.mp3')
      ending?.stop()
      ending = undefined
    }
    const [waves, leaves] = area === null ? [0, 0] : themes[area].ambience
    const inside = area !== null && setting !== null
    loop('baia', !inside ? waves : setting === 'harbor' ? 0.085 : 0)
    loop('jardim', !inside ? leaves : setting === 'market' || setting === 'plaza' ? 0.04 : 0)
    return loop('cafe', inside ? 0.56 : 0, setting === 'theater') && inside
  }

  function finale() {
    const buffer = read('volta.mp3')
    if (!buffer) return false
    ending?.stop()
    ending = ctx.createBufferSource()
    ending.buffer = buffer
    const gain = ctx.createGain()
    gain.gain.value = 0.75
    ending.connect(gain).connect(music)
    ending.start()
    return true
  }
  return { background, play, finale, dispose: () => loading.abort() }
}
