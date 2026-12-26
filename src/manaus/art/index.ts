import * as T from 'three'
import { cityEvent } from '../../../shared/manaus/business'
import { group, kit } from '../../world/model'
import { sculpture } from './geometry'
import { surroundings } from './grove'
import { landmarks, lots } from './parcels'
import { river } from './river'
import { terrain } from './terrain'
import { traffic } from './traffic'
import { weather } from './weather'
export { avenues } from './terrain'

export function buildCity(scene: T.Scene, landmarkScale = 1) {
  const town = group(scene)
  const climate = {
    time: new T.Uniform(0),
    warmth: new T.Uniform(0.13),
    rain: new T.Uniform(0),
  }
  const sun = new T.DirectionalLight('#ffefd2', 2.19)
  sun.position.set(-56, 102, 57)
  sun.castShadow = true
  const { shadow } = sun
  Object.assign(shadow.camera, { left: -83, right: 83, top: 81, bottom: -81, near: 0.5, far: 249 })
  shadow.camera.updateProjectionMatrix()
  shadow.mapSize.setScalar(2048)
  shadow.normalBias = 0.04
  shadow.bias = -0.00024
  shadow.radius = 1.58
  shadow.intensity = 0.86
  const sky = new T.HemisphereLight('#fffbea', '#9bbacf', 1.78)
  const rim = new T.DirectionalLight('#fff4d6', 0.66)
  rim.position.set(35, 31, -68)
  town.add(sun, sky, rim)
  const initialFog = scene.fog
  const fog = new T.Fog(scene.background instanceof T.Color ? scene.background : '#c6edf2', 127, 189)
  scene.fog = fog
  const parcels = lots()
  const k = kit(),
    models = new T.Group()
  const { centers, heights } = landmarks(k, models, parcels, landmarkScale)
  const buildings = new T.Mesh(sculpture(models), new T.MeshLambertMaterial({ vertexColors: true }))
  buildings.castShadow = buildings.receiveShadow = true
  town.add(terrain(), river(climate), buildings)
  const cull = surroundings(k, town, parcels, climate)
  const vehicles = traffic(k, town)
  const shower = weather(town, climate)
  k.dispose()
  const light = new T.Color('#ffefd2'),
    dusk = new T.Color('#ffad6c')
  const clear = new T.Color('#fffbea'),
    cloudy = new T.Color('#d9ecff')
  let previous = 0
  function update(seconds: number, round: number, reduced: boolean, camera?: T.Camera, indoor = false) {
    if (camera) cull(camera)
    const elapsed = Math.max(0, seconds - previous)
    const blend = reduced || !previous ? 1 : 1 - Math.exp(-elapsed * 1.65)
    previous = seconds
    const event = cityEvent(Math.max(1, round))
    climate.time.value = reduced ? 0 : seconds
    climate.rain.value += (Number(event.rain) - climate.rain.value) * blend
    shower(reduced || indoor)
    vehicles(climate.time.value)
    const gold = event.zone === 'orla' || round % 8 === 7 ? 1 : 0.13
    climate.warmth.value += (gold - climate.warmth.value) * blend
    sun.color.lerpColors(light, dusk, climate.warmth.value)
    sky.color.lerpColors(clear, cloudy, climate.rain.value)
    sun.intensity = 2.2 - 0.75 * climate.rain.value
    fog.near = 127 - 48 * climate.rain.value
  }
  function dispose() {
    scene.remove(town)
    if (scene.fog === fog) scene.fog = initialFog
    const materials = new Set<T.Material>()
    town.traverse((node) => {
      if (node instanceof T.InstancedMesh) node.dispose()
      if (!(node instanceof T.Mesh || node instanceof T.LineSegments)) return
      node.geometry.dispose()
      materials.add(node.material)
    })
    materials.forEach((material) => material.dispose())
    shadow.dispose()
  }
  return { centers, heights, update, dispose }
}
