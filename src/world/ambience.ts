import * as T from 'three'
import { group, deep, sun, white, rose, tau, center, pos, type Kit, type Parent } from './model'
import type { Trip } from '../../shared/routes'
import { worldScale, islands } from './layout'
import { links, type Lots } from './streets'

// As montanhas e o céu ficam fora do caminho jogável.
export function shoreline(k: Kit, scene: T.Scene) {
  const { bulb, rock } = k
  const sky = new T.Mesh(
    new T.SphereGeometry(210, 32, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 ray;
    void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `varying vec3 ray;
  void main(){
    vec3 v=normalize(ray);
    vec3 col=mix(vec3(.87,.985,.995),vec3(.022,.49,.99),smoothstep(-.055,.28,v.y));
    float d=distance(v,normalize(vec3(-.74,.185,-.7)));
    col+=vec3(1.,.73,.28)*(.3*exp(-7.*d)+1.4*(1.-smoothstep(.046,.05,d)));
    gl_FragColor=vec4(col,1.);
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
  scene.fog = fog
  return {
    update(t: number, aerial: boolean, camera: T.Camera) {
      sky.position.copy(camera.position)
      clouds.rotation.y = t * 0.004
      sky.visible = ridge.visible = clouds.visible = !aerial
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
export function avenue(k: Kit, root: Parent, lots: Lots) {
  const { box, line, rock, disc, bulb } = k
  const shades = ['#119f9c', rose, '#f09814', '#7155c9']
  for (const [x, y, z, a] of [
    [-2.96, 0, 10.27, 0.1],
    [-8.87, 0, 6.39, -0.21],
    [-11.4, 1, -4.55, 0.6],
    [-6.15, 1, -4.11, -0.55],
    [2.37, 2, -7.8, 0.03],
    [9.66, 2, -6.97, 1.8],
    [11.65, 3, 3.19, 0.4],
    [5.25, 3, 6.04, -0.45],
  ]) {
    const near = lots.nearest(pos(x * worldScale, islands[y].y, z * worldScale), 1.245, y, 5.65, 'feira')
    if (!near) continue
    const g = group(root, near.x, near.y, near.z, 1.22, a)
    box(g, '#b9592e', 0, 0.314, 0, 1.34, 0.58, 0.657)
    box(g, '#ffe697', 0, 0.64, 0, 1.422, 0.077, 0.693)
    for (const side of [-1, 1]) disc(g, '#724329', side * 0.57, 0.98, 0, 0.04, 1.14)
    for (let j = 0; j < 7; j++) {
      const c = j % 2 ? white : shades[y]
      box(g, c, (j - 3) * 0.222, 1.49, 0, 0.222, 0.084, 1.07).rotation.x = 0.205
      box(g, c, (j - 3) * 0.222, 1.328, 0.51, 0.222, 0.16, 0.049)
      bulb(g, c, (j - 3) * 0.222, 1.258, 0.508, 0.111, 0.086, 0.04)
      for (let n = 0; n < 2; n++)
        bulb(
          g,
          [sun, '#9aca3a', rose][Math.floor((j * 3) / 7)],
          (j - 3) * 0.165,
          0.75 + n * 0.09,
          n * 0.183 - 0.13,
          0.102,
        )
    }
  }
  // Os mastros ficam do lado de fora da calçada, com vão livre por cima da pista.
  for (const road of links) {
    if (road.bridge || road.i % 3 === 1) continue
    const d = road.length * 0.55
    const sites = [-1, 1].map((s) => road.point(d, s * 2.46))
    if (!sites.every((p) => lots.free(p, 0.156))) continue
    const p = road.point(d)
    const portal = group(root, p.x, p.y, p.z, 1, road.heading)
    for (const site of sites) {
      lots.mark(site, 0.156, 'mastro')
      disc(root, '#975325', site.x, site.y + 1.82, site.z, 0.058, 4.04)
      bulb(root, sun, site.x, site.y + 3.88, site.z, 0.128)
    }
    for (let n = 0; n < 15; n++) {
      const x = (n - 7) * 0.328
      const h = 3.31 + x * x * 0.086
      line(
        portal,
        deep,
        [x - 0.164, 3.31 + (x - 0.164) ** 2 * 0.086, 0],
        [x + 0.164, 3.31 + (x + 0.164) ** 2 * 0.086, 0],
        0.016,
      )
      const flag = disc(portal, [rose, sun, '#168ac2', '#29ad69'][n % 4], x, h - 0.197, 0, 0.18, 0.39, 3.4, 3)
      flag.scale.x = 0.056
      flag.scale.z = 0.012
    }
  }
  for (const road of links)
    for (const s of [-1, 1])
      for (let d = 2.5; d < road.length - 2; d += 0.65) {
        if (road.bridge) continue
        const p = road.point(d, s * 2.54, -0.134)
        if (!lots.free(p, 0.255)) continue
        lots.mark(p, 0.255, 'flores')
        const area = road.i % 4
        const g = group(root, p.x, p.y, p.z, 1, road.heading)
        for (let n = 0; n < 4; n++) {
          const s = (n - 1.5) * 0.1
          rock(g, '#42863d', s, 0.079, 0, 0.056, 0.136, 0.059).rotation.z = 1 - n * 0.51
          rock(g, n % 2 ? white : shades[area], s, 0.177 + 0.037 * Math.sin(n * 2), 0, 0.062)
        }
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
  return (lot: T.Vector3 | undefined, seconds: number) => {
    root.visible = !!lot
    if (!lot) return
    root.position.copy(lot)
    const t = Math.min(1, seconds / 1.54)
    paper.visible = t < 1
    paper.position.set((1 - t) * 1.7, 4.15 - 3.18 * t * t, Math.sin(t * Math.PI))
    paper.rotation.z = 0.35 * Math.cos(t * 7)
    const heat = Math.min(1, Math.max(0, (seconds - 1.3) * 3), Math.max(0, (4 - seconds) * 2))
    embers.forEach((m, i) => {
      const a = i * 2.4,
        f = (seconds * 1.85 + 0.397 * i) % 1,
        r = 1.2 - 0.31 * f
      m.position.set(r * Math.sin(a), 0.46 + 1.8 * f, r * Math.cos(a))
      const size = heat * (1 - f)
      m.scale.set(0.34 * size, (1.36 + (i % 3) * 0.42) * size, 0.34 * size)
      m.rotation.z = 0.33 * Math.sin(seconds * 16 + i)
    })
    smoke.forEach((m, i) => {
      const f = (seconds * 0.72 + i * 0.213) % 1
      m.position.set(0.77 * Math.sin(i * 2.4) + f, 1.45 + 2.37 * f, 0.75 * Math.cos(i * 2.4))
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
  const stones = Array.from({ length: 22 }, (_, i) =>
    k.rock(slide, i % 2 ? '#a15338' : '#84523b', 0, 0, 0, 0.18 + (i % 4) * 0.051),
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
        const f = Math.min(1, t * 1.8 - (i % 5) * 0.13),
          a = i * 2.41
        stone.position.set(
          Math.cos(a) * 1.41,
          Math.max(0.16, 3.2 - f * f * 3.13),
          Math.sin(a) * 1.32 + f * 0.6,
        )
        stone.rotation.set(a * f, f * 5, 0)
      })
  }
}
