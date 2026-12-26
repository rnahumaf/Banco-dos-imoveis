import * as T from 'three'
import type { Kit } from './model'

// Manhã, meio-dia, tarde e entardecer. A sombra das fachadas permanece em cache.
const warmthByRound = [0.18, 0, 0.48, 1]

export function daylight(k: Kit, sun: T.DirectionalLight, sky: T.HemisphereLight, rim: T.DirectionalLight) {
  const noon = new T.Color('#fff6e3'),
    dusk = new T.Color('#ffbf85')
  const blue = new T.Color('#acc8e8'),
    violet = new T.Color('#b8abc9')
  const fill = new T.Color('#fbfeff'),
    peach = new T.Color('#ffead3')
  const gold = new T.Color('#ffedc3'),
    amber = new T.Color('#ffac5b')
  let previous: number | undefined
  return (round: number, dt: number, reduced: boolean) => {
    const target = warmthByRound[Math.max(0, round - 1) % warmthByRound.length]
    const value = k.warmth.value
    k.warmth.value =
      reduced || previous === undefined || Math.abs(target - value) < 0.001
        ? target
        : T.MathUtils.damp(value, target, 1.6, dt)
    const light = k.muted.value ? -2 : k.warmth.value
    if (light === previous) return
    previous = light
    if (light < 0) {
      sun.color.set('#ffffff')
      sky.color.set('#ffffff')
      sky.groundColor.set('#cecece')
      rim.color.set('#ebebeb')
    } else {
      sun.color.lerpColors(noon, dusk, light)
      sky.color.lerpColors(fill, peach, light)
      sky.groundColor.lerpColors(blue, violet, light)
      rim.color.lerpColors(gold, amber, light)
    }
    sun.intensity = 2.22 - 0.25 * Math.max(0, light)
    sky.intensity = 1.8 - 0.13 * Math.max(0, light)
    rim.intensity = 0.57 + 0.35 * Math.max(0, light)
  }
}
