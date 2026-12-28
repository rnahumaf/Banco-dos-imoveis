import { useEffect, useRef, useSyncExternalStore } from 'react'
import type { Room } from '../../shared/game'
import { cityEvent } from '../../shared/manaus/business'
import { places } from '../../shared/manaus/map'
import type { Journey } from '../../shared/manaus/model'
import { legacyRank } from '../../shared/manaus/projects'
import { audioContext, chime, footstep, levels, onMix } from '../audio'
import { decode, musicGain } from '../music'
import { travel } from './trajectory'
import type { Visit } from './visits'

export const manausTrack = { title: 'Correnteza', url: '/audio/manaus-correnteza.mp3', maxGain: 1.3 } as const
type Loop = 'correnteza' | 'cidade' | 'mata' | 'chuva' | 'baia'
type Effect = 'aves' | 'barco' | 'porta' | 'cidade'

function landscape(ctx: AudioContext) {
  const bus = (output: AudioNode) => {
    const gain = ctx.createGain()
    gain.gain.value = 0
    gain.connect(output)
    return gain
  }
  const effects = bus(ctx.destination)
  const music = bus(ctx.destination)
  const controller = new AbortController()
  const { signal } = controller
  const clips = new Map<string, Promise<AudioBuffer | undefined>>()
  const active = new Set<AudioBufferSourceNode>()
  const timers: number[] = []

  async function load(name: Loop | Effect) {
    const url = name === 'correnteza' ? manausTrack.url
      : name === 'baia' ? '/audio/baia.mp3' : '/audio/manaus-' + name + '.mp3'
    try {
      const response = await fetch(url, { signal })
      if (response.ok) return await decode(ctx, await response.arrayBuffer())
    } catch {
      // A partida continua mesmo quando alguma gravação não está disponível.
    }
    clips.delete(name)
  }
  function clip(name: Loop | Effect) {
    if (!clips.has(name)) clips.set(name, load(name))
    return clips.get(name)!
  }
  function source(buffer: AudioBuffer, output: AudioNode) {
    const node = ctx.createBufferSource()
    node.buffer = buffer
    node.connect(output)
    active.add(node)
    node.onended = () => active.delete(node)
    return node
  }
  function layer(name: Loop, output = effects) {
    const gain = bus(output)
    let target = 0
    let started = false
    return async (level: number) => {
      target = level
      if (level && !started) {
        started = true
        const buffer = await clip(name)
        if (signal.aborted) return
        if (!buffer) {
          started = false
          return
        }
        const node = source(buffer, gain)
        node.loop = true
        node.start()
      }
      gain.gain.setTargetAtTime(target, ctx.currentTime, name === 'correnteza' ? 0.05 : 0.48)
    }
  }
  const track = layer('correnteza', music)
  const city = layer('cidade')
  const rain = layer('chuva')
  const river = layer('baia')
  const forest = layer('mata')

  function audible() {
    return !signal.aborted && !document.hidden && !levels().muted && levels().effects > 0
  }
  async function play(name: Effect, volume: number, duration?: number) {
    if (!audible()) return
    const buffer = await clip(name)
    if (!buffer || !audible()) return
    const gain = bus(effects)
    const node = source(buffer, gain)
    const now = ctx.currentTime
    node.playbackRate.value = 0.94 + Math.random() * 0.12
    if (duration) {
      // Recortes de trânsito ou do motor já em movimento até o fim do trecho.
      gain.gain.linearRampToValueAtTime(volume, now + 0.06)
      gain.gain.setTargetAtTime(0, now + duration, 0.075)
      node.start(now, name === 'cidade' ? 14.3 : 2.6)
      node.stop(now + duration + 0.45)
    } else {
      gain.gain.value = volume
      node.start()
    }
  }
  function move({ path, express }: Journey) {
    timers.splice(0).forEach((timer) => clearTimeout(timer))
    if (!audible() || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const route = travel(path)
    if (express) {
      void play('cidade', 0.19, route.duration)
      return
    }
    let step = 0
    for (const part of route.parts) {
      const at = (delay: number, cue: () => void) =>
        timers.push(window.setTimeout(cue, 1000 * (part.start + delay)))
      if (part.mode === 'barco') at(0, () => void play('barco', 0.32, part.duration))
      else for (let t = 0; t < part.duration; t += 0.3) at(t, () => footstep(false, ++step % 2 === 0))
    }
  }
  function sync(pos: number, raining: boolean, indoors: boolean) {
    const { muted, music: score, effects: fx } = levels()
    const quiet = muted || document.hidden
    music.gain.setTargetAtTime(quiet ? 0 : musicGain(score, manausTrack.maxGain), ctx.currentTime, 0.01)
    effects.gain.setTargetAtTime(quiet ? 0 : fx * 0.0082, ctx.currentTime, 0.01)
    if (!quiet && score) void track(1)
    if (!audible()) return
    const place = places[pos]
    const trees = place.experiences.some((e) => e === 'pesquisa' || e === 'igapó')
    const water = place.port || place.experiences.some((e) => e === 'orla' || e === 'encontro')
    const remote = trees || ['botos', 'encontro', 'lua', 'catalao'].includes(place.key)
    const outside = indoors ? 0.22 : 1
    void city(remote ? 0 : outside * (water ? 0.052 : 0.13))
    void forest(trees ? outside * 0.1 : 0)
    void river(water ? outside * 0.14 : 0)
    void rain(raining ? outside * 0.12 : 0)
    void clip('porta')
    if (water) void clip('barco')
    if (indoors || (!water && !trees)) return
    let timer: number
    function call() {
      timer = window.setTimeout(() => {
        if (water && !trees) void play('barco', 0.09)
        else void play('aves', raining ? 0.035 : 0.075)
        call()
      }, 16_000 + Math.random() * 25_000)
    }
    call()
    return () => clearTimeout(timer)
  }
  function dispose() {
    controller.abort()
    timers.forEach((timer) => clearTimeout(timer))
    music.disconnect()
    effects.disconnect()
    active.forEach((node) => node.stop())
  }
  return { sync, play, move, dispose }
}

export function useManausSound(room: Room, id: string, visit?: Visit) {
  const ctx = useSyncExternalStore(onMix, audioContext)
  const player = useRef<ReturnType<typeof landscape> | undefined>(undefined)
  const previous = useRef(room)
  const pos = room.players.find((p) => p.id === id)?.pos ?? room.players[room.turn].pos
  const rain = cityEvent(room.round).rain
  const indoors = visit === 'interior' || visit === 'teatro'

  useEffect(() => {
    if (!ctx) return
    player.current = landscape(ctx)
    return () => {
      player.current?.dispose()
      player.current = undefined
    }
  }, [ctx])
  useEffect(() => {
    if (!ctx) return
    let stop: (() => void) | undefined
    const sync = () => {
      stop?.()
      stop = player.current?.sync(pos, rain, indoors)
    }
    sync()
    const unsubscribe = onMix(sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      stop?.()
      unsubscribe()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [ctx, pos, rain, indoors])
  useEffect(() => {
    if (indoors) void player.current?.play('porta', 0.21)
    if (visit === 'pesquisa' || visit === 'igapó') void player.current?.play('aves', 0.12)
  }, [visit, indoors])
  useEffect(() => {
    const last = previous.current
    previous.current = room
    const before = last.manaus
    const city = room.manaus
    if (!before || !city || last.code !== room.code || room.status !== 'playing') return
    const trip = city.journey
    if (trip && trip.sequence !== before.journey?.sequence) {
      player.current?.move(trip)
      if (before.journals[trip.actor]?.contract?.target === trip.path.at(-1)) chime('bonus')
    }
    if (legacyRank(room, id) > legacyRank(last, id)) chime('concert')
    const actor = room.players[room.turn]
    if (last.players[last.turn].id !== actor.id || last.round !== room.round) return
    for (const project of city.projects) {
      const old = before.projects.find((p) => p.id === project.id && p.owner === project.owner)
      if (project.stage > (old?.stage ?? 0)) return chime('upgrade')
      if (project.contributions.length > (old?.contributions.length ?? 0)) return chime('bonus')
    }
    const from = last.lots[actor.pos]
    const to = room.lots[actor.pos]
    if (to && !from) chime('purchase')
    else if (from && !to) chime('deal')
    else if (from?.owner === to?.owner && from?.level !== to?.level) chime('upgrade')
    else if (city.worked && !before.worked) chime('bonus')
    if (city.visited && !before.visited)
      chime(city.visited === 'teatro' || city.visited === 'arena' ? 'concert' : 'bonus')
  }, [room, id])
}
