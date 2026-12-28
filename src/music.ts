// Calçada passa pelo ganho geral de 0,82. Correnteza vai direto à saída.
// Os dois máximos deixam a música perto de −20 LUFS, com espaço para os efeitos.
export const track = { title: 'Calçada', url: '/audio/calcada.mp3', maxGain: 1.8 } as const

export function musicGain(percent: number, maxGain: number) {
  // A metade inferior mantém o ajuste fino. Acima dela, o ganho cresce gradualmente.
  const x = percent / 100
  return maxGain * (x / 2 + 2 * Math.max(0, x - 0.5) ** 2)
}

export async function decode(ctx: AudioContext, bytes: ArrayBuffer) {
  // A trilha de Manaus (160 s) ocupa 39 MiB a 32 kHz e 59 MiB a 48 kHz.
  // A decodificação das faixas longas não altera a taxa de saída do aparelho.
  if (ctx.sampleRate > 32_000 && typeof OfflineAudioContext !== 'undefined') {
    try {
      const decoder = new OfflineAudioContext(2, 1, 32_000)
      return await decoder.decodeAudioData(bytes.slice(0))
    } catch {
      // Alguns aparelhos aceitam apenas a taxa nativa. O decodificador pode ter consumido a cópia.
    }
  }
  return ctx.decodeAudioData(bytes)
}

export function music(ctx: AudioContext, output: AudioNode) {
  const volume = ctx.createGain()
  volume.gain.value = 0
  volume.connect(output)
  let target = 0
  let source: AudioBufferSourceNode | undefined
  let request: AbortController | undefined
  let release: ReturnType<typeof setTimeout> | undefined

  function adjust() {
    volume.gain.setTargetAtTime(target, ctx.currentTime, target ? 0.06 : 0.01)
  }

  async function load(signal: AbortSignal) {
    try {
      const response = await fetch(track.url, { signal })
      if (!response.ok || signal.aborted) return
      const buffer = await decode(ctx, await response.arrayBuffer())
      if (signal.aborted) return
      const loop = ctx.createBufferSource()
      loop.buffer = buffer
      // A emenda já faz parte da gravação. O ciclo usa todas as amostras da faixa.
      loop.loop = true
      loop.connect(volume)
      loop.start()
      source = loop
      adjust()
    } catch {
      // Sem a faixa, os efeitos continuam disponíveis. A próxima sincronização permite nova tentativa.
    } finally {
      if (request?.signal === signal) request = undefined
    }
  }

  function dispose() {
    clearTimeout(release)
    release = undefined
    request?.abort()
    request = undefined
    source?.stop()
    source?.disconnect()
    source = undefined
  }

  function sync(active: boolean, muted: boolean, percent: number) {
    const level = active && !muted ? musicGain(percent, track.maxGain) : 0
    if (level !== target) {
      target = level
      if (source) adjust()
    }
    if (!active) {
      // Só sair da partida libera o áudio. Uma volta durante o fade mantém a mesma fonte.
      if (!source) dispose()
      else release ??= setTimeout(dispose, 100)
      return
    }
    clearTimeout(release)
    release = undefined
    if (!level || source || request) return
    request = new AbortController()
    void load(request.signal)
  }

  return { sync, dispose }
}
