// Intervalos em segundos. O ponto de contato de cada passo fica no início do recorte.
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
  applause: [0, 1.6, 1],
} as const
type Sample = keyof typeof cuts

export function samples(ctx: AudioContext) {
  const loading = new AbortController()
  const last = new Map<Sample, number>()
  const buffers = new Map<string, AudioBuffer>()
  const reading = new Set<string>()

  async function load(file: string) {
    if (reading.has(file) || buffers.has(file)) return
    reading.add(file)
    try {
      const response = await fetch('/audio/' + file, { signal: loading.signal })
      if (response.ok) buffers.set(file, await ctx.decodeAudioData(await response.arrayBuffer()))
    } catch {
      // Enquanto o arquivo estiver indisponível, o estúdio mantém a síntese local.
    } finally {
      reading.delete(file)
    }
  }

  function preload() {
    return Promise.all([load('objetos.wav'), load('palmas.mp3')])
  }

  function play(name: Sample, bus: AudioNode, gain: number, delay = 0, speed = 1) {
    const buffer = buffers.get(name === 'applause' ? 'palmas.mp3' : 'objetos.wav')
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

  return { preload, play, dispose: () => loading.abort() }
}
