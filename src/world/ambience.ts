import * as T from 'three'
import { group, deep, sun, white, tau, center, type Kit, type Parent } from './model'
import type { Trip } from '../../shared/routes'

// As montanhas e o céu ficam fora do caminho jogável.
export function shoreline(k: Kit, scene: T.Scene) {
  const { bulb, rock } = k
  const sky = new T.Mesh(
    new T.SphereGeometry(210, 32, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { warmth: k.warmth, muted: k.muted },
      vertexShader: `varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `
        uniform float warmth, muted;
        varying vec3 ray;
        void main(){
          vec3 v = normalize(ray);
          vec3 horizon = mix(vec3(.84, .95, .9), vec3(1., .75, .53), warmth);
          vec3 middle = mix(vec3(.21, .82, .97), vec3(.85, .42, .36), warmth);
          vec3 top = mix(vec3(.045, .49, .98), vec3(.16, .2, .53), warmth);
          vec3 color = mix(horizon, middle, smoothstep(.01, .22, v.y));
          color = mix(color, top, smoothstep(.10, .50, v.y));
          float d = distance(v, normalize(vec3(-.764, .42 - warmth * .28, .645)));
          color += vec3(1., .68, .26) * (.85 * exp(-5. * d) + 2. * (1. - smoothstep(.041, .046, d)));
          gl_FragColor = vec4(mix(color, vec3(.49, .54, .56), muted), 1.);
          #include <colorspace_fragment>
        }`,
    }),
  )
  sky.renderOrder = -3
  scene.add(sky)
  const ridge = group(scene),
    clouds = group(scene)
  for (let i = 0; i < 38; i++) {
    const a = (i * tau) / 38,
      r = 77 + Math.sin(12 * i) * 6,
      h = 6.8 + Math.cos(i * 1.46) * 4
    const x = r * Math.cos(a),
      z = r * Math.sin(a)
    rock(ridge, i % 3 ? '#3b93a2' : '#4faca0', x, -1, z, 7, h + 1.7, 6, 1)
    rock(ridge, '#70ba91', x, h * 0.53, z, 4.7, h * 0.59, 4.2, 1)
    if (i % 2) continue
    const cloud = group(
      clouds,
      x,
      7 + Math.sin(i * 3.7) * 2.85,
      z,
      1 + Math.cos(i * 0.42) * 0.39,
      Math.PI * 0.5 - a,
    )
    for (const j of [-2, -1, 0, 1, 2])
      bulb(cloud, '#fffdf5', j * 1.48, Math.cos(j * 1.16) * 0.51, 0, 2.17, 1.64 - 0.46 * Math.abs(j), 1.4)
  }
  k.batch(ridge, false)
  k.batch(clouds, false)
  const birds = Array.from({ length: 8 }, (_, i) => {
    const root = group(scene)
    const wings = [-1, 1].map((side) => {
      const wing = group(root)
      bulb(wing, white, side * 0.21, 0, 0, 0.27, 0.043, 0.099)
      bulb(wing, deep, side * 0.435, -0.04, -0.023, 0.117, 0.032, 0.072).rotation.z = -side * 0.29
      return { wing, side }
    })
    bulb(root, white, 0, -0.033, 0, 0.074, 0.056, 0.211)
    bulb(root, sun, 0, -0.02, 0.225, 0.031, 0.026, 0.075)
    return (t: number) => {
      const a = t * 0.116 + i * 0.216 + (i >= 4 ? Math.PI : 0)
      root.position.set(
        Math.sin(a) * (12 + i),
        4.1 + 0.57 * Math.sin(t * 0.4 + i) + i * 0.25,
        Math.cos(a) * 11,
      )
      root.rotation.y = a + Math.PI * 0.5
      for (const { wing, side } of wings) wing.rotation.z = side * (0.26 + Math.sin(t * 4 + i) * 0.34)
    }
  })
  const fog = new T.Fog('#e9f5ed', 8, 29)
  const air = new T.Color('#ecf9f0'),
    sunset = new T.Color('#ffd6b5')
  scene.fog = fog
  return {
    update(t: number, aerial: boolean, camera: T.Camera) {
      sky.position.copy(camera.position)
      clouds.rotation.y = t * 0.004
      sky.visible = ridge.visible = clouds.visible = !aerial
      fog.color.lerpColors(air, sunset, k.warmth.value)
      const height = Math.max(0, camera.position.y - 9)
      fog.near = aerial ? 430 : 8 + height * 1.1
      fog.far = aerial ? 530 : 29 + height * 1.45
      birds.forEach((fn) => fn(t))
    },
    dispose() {
      sky.geometry.dispose()
      sky.material.dispose()
    },
  }
}
// Balão de papel, labaredas e fumaça ficam no lote sorteado, fora da faixa de circulação.
export function lantern(k: Kit, scene: Parent) {
  const root = group(scene),
    paper = group(root)
  root.visible = false
  k.disc(paper, '#fd6129', 0, 0.53, 0, 0.19, 0.74, 3.1, 8)
  k.disc(paper, '#ffcb46', 0, 1.09, 0, 0.59, 0.38, 0.2, 8)
  k.disc(paper, '#ffea89', 0, 0.13, 0, 0.2, 0.11, 1, 8)
  const embers = Array.from({ length: 34 }, (_, i) =>
    k.disc(root, i % 4 === 0 ? '#ffdf47' : i % 2 ? '#fc4422' : '#ff9326', 0, 0, 0, 0.26, 0.92, 0.04, 6),
  )
  const smoke = Array.from({ length: 12 }, (_, i) =>
    k.rock(root, i % 2 ? '#665655' : '#918585', 0, 0, 0, 0.39, 0.4, 0.37, 1),
  )
  return (lot: T.Vector3 | undefined, seconds: number, roof: number) => {
    root.visible = !!lot
    if (!lot) return
    root.position.copy(lot)
    const t = Math.min(1, seconds / 1.54)
    paper.visible = t < 1
    paper.position.set((1 - t) * 0.93, roof + 0.08 + 3.6 * (1 - t * t), Math.sin(t * Math.PI) * 0.65)
    paper.rotation.z = 0.35 * Math.cos(t * 7)
    const heat = Math.min(1, Math.max(0, (seconds - 1.3) * 3), Math.max(0, (4 - seconds) * 2))
    embers.forEach((m, i) => {
      const a = i * 2.4,
        f = (seconds * 1.85 + 0.397 * i) % 1,
        r = 1.2 - 0.31 * f
      m.position.set(r * Math.sin(a), roof * 0.62 + 1.8 * f, r * Math.cos(a))
      const size = heat * (1 - f)
      m.scale.set(0.34 * size, (1.36 + (i % 3) * 0.42) * size, 0.34 * size)
      m.rotation.z = 0.33 * Math.sin(seconds * 16 + i)
    })
    smoke.forEach((m, i) => {
      const f = (seconds * 0.72 + i * 0.213) % 1
      m.position.set(0.77 * Math.sin(i * 2.4) + f, roof + 0.18 + 2.37 * f, 0.75 * Math.cos(i * 2.4))
      m.scale.setScalar(0.39 * heat * Math.sin(Math.PI * f))
    })
  }
}

export function hazards(k: Kit, root: Parent) {
  const rain = group(root),
    wind = group(root),
    slide = group(root)
  const pool = k.disc(rain, '#18bbe7', 0, 0.123, 0, 1.64, 0.13)
  const drops = Array.from({ length: 58 }, (_, i) =>
    k.disc(
      rain,
      '#82edff',
      Math.cos(i * 2.42) * (1 + (i % 5) * 0.23),
      0,
      Math.sin(i * 2.42) * (1 + (i % 4) * 0.34),
      0.022,
      0.228,
    ),
  )
  const leaves = Array.from({ length: 39 }, (_, i) =>
    k.rock(wind, i % 3 ? '#7fc841' : white, 0, 0, 0, 0.14, 0.035, 0.086),
  )
  const stones = Array.from({ length: 14 }, (_, i) =>
    k.rock(slide, i % 2 ? '#a15338' : '#84523b', 0, 0, 0, 0.18 + (i % 4) * 0.04),
  )
  return (event: Trip['event'], tile: number, progress: number) => {
    rain.visible = event?.disaster === 'flood'
    wind.visible = event?.disaster === 'wind'
    slide.visible = event?.disaster === 'slide'
    if (!event?.disaster) return
    const t = progress
    for (const effect of [rain, wind, slide]) effect.position.copy(center(tile))
    if (rain.visible) {
      pool.scale.setScalar(1 + Math.sin(t * 11) * 0.23)
      pool.scale.y = 0.17
      drops.forEach((d, i) => (d.position.y = ((i * 0.37 + 5 - t * 4) % 1) * 4))
    }
    if (wind.visible)
      leaves.forEach((leaf, i) => {
        const a = t * 14 + i * 2.41
        leaf.position.set(Math.cos(a) * 1.53, (i * 0.246 + t) % 2.94, Math.sin(a) * 1.51)
        leaf.rotation.set(a, a * 2, a)
      })
    if (slide.visible)
      stones.forEach((stone, i) => {
        const f = Math.min(1.3, Math.max(0, t * 2.1 - (i % 5) * 0.13))
        const a = (i * tau) / stones.length
        const height = f < 1 ? 3.2 * (1 - f * f) : 0.13 * Math.sin(((f - 1) * Math.PI) / 0.3)
        stone.position.set(Math.cos(a) * 1.41, 0.2 + (i % 4) * 0.04 + height, Math.sin(a) * 1.41)
        stone.rotation.set(a * f, f * 5, 0)
      })
  }
}
