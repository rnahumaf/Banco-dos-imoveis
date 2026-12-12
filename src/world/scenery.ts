import * as T from 'three'
import { board, districts } from '../../shared/game'
import { exits, forks, journeys } from '../../shared/routes'
import { balloon, boat, plane } from './characters'
import { islands, radius, stops } from './layout'
import { center, deep, group, rose, sun, tau, white, type Kit, type Parent } from './model'
import { property } from './properties'
import { landmarks } from './town'
import { avenue } from './ambience'

function coast(k: Kit, g: Parent) {
  islands.forEach(({ y, outline, grass }, index) => {
    const curve = new T.CatmullRomCurve3(
      outline.map(([x, z]) => new T.Vector3(x, 0, z)),
      true,
    )
    const shape = new T.Shape(curve.getSpacedPoints(65).map((v) => new T.Vector2(v.x, -v.z)))
    const bands: [string, number, number][] = [
      ['#26d4cf', 0.02, 0.95],
      ['#b5ffff', 0.06, 0.65],
      ['#f4cb79', 0.18, 0.44],
      ['#ffdf8d', 0.29, 0.27],
      ['#c78042', y - 0.13, 0.08],
      [grass, y, 0],
    ]
    for (const [color, top, edge] of bands) {
      const geometry = k.geometry('island' + index + color, () =>
        new T.ExtrudeGeometry(shape, {
          depth: top + 0.16,
          bevelEnabled: true,
          bevelSegments: 2,
          bevelThickness: 0.11,
          bevelSize: 0.12 + edge,
        }).rotateX(-Math.PI / 2),
      )
      k.part(g, geometry, color, 0, -0.27, 0)
    }
  })
}
export function ocean() {
  const material = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 } },
    vertexShader: `varying vec2 plane;
      void main(){plane=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float clock;
    varying vec2 plane;
    float noise(vec2 point){return fract(sin(dot(point,vec2(21.131,19.729)))*3549.7);}
    void main(){
      float t=clock*.53;
      vec2 q=plane;
      float a=.5+.5*sin(q.x*.46+cos(q.y*.36+t)*.72+t*.25)*cos(q.y*.76-.34*t);
      float b=clamp(.76-length(q)*.027+.25*a,0.,1.);
      vec3 col=mix(vec3(.018,.327,.715),vec3(.015,.785,.761),b);
      vec2 p=q*vec2(.56,1.18);
      p.x+=.12*sin(t+p.y*2.2);
      vec2 cell=floor(p);
      float r=noise(cell);
      vec2 u=fract(p)-.5;
      float w=.42+.58*sin(r*17.+t*3.);
      float sparkle=(1.-smoothstep(.5,.7,length(vec2((u.x-.15*sin(r*6.))*(4.-2.*w),(u.y-.19*sin(r*7.)+.026*cos(u.x*12.))*21.))))*max(w,0.);
      col+=sparkle*vec3(.42,.41,.34);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(370, 370), material)
  mesh.rotation.x = -Math.PI / 2
  return mesh
}
function roads(k: Kit, parent: Parent) {
  const { box, disc, ring, line } = k
  for (const [i, tile] of board.entries()) {
    const a = center(i)
    for (const j of exits(i)) {
      const b = center(j)
      const h = a.clone().lerp(b, 0.5)
      const bridge = Math.abs(a.y - b.y) > 0.01
      const length = a.distanceTo(b)
      const road = group(parent, h.x, h.y - 0.27, h.z, 1, Math.atan2(b.x - a.x, b.z - a.z))
      road.rotation.x = Math.asin((a.y - b.y) / length)
      const alt = i >= 24 || j >= 24
      const w = bridge ? 1.04 : alt ? 0.56 : 0.72
      box(road, bridge ? '#954621' : alt ? '#ffdc86' : '#e6a85a', 0, 0, 0, w + 0.15, 0.13, length)
      box(road, bridge ? '#dc7f35' : alt ? '#fff2b0' : '#ffdf9e', 0, 0.063, 0, w, 0.071, length)
      if (bridge) {
        for (let z = -length / 2 + 0.4; z < length / 2 - 0.2; z += 0.25)
          box(road, '#ffe2a7', 0, 0.111, z, w, 0.06, 0.192)
        for (const s of [-1, 1]) {
          for (let z = -length / 2 + 0.66; z < length / 2 - 0.54; z += 0.68) {
            disc(road, '#91472b', s * 0.54, 0.113, z, 0.071, 0.79)
            disc(road, sun, s * 0.54, 0.496, z, 0.082, 0.096)
          }
          line(road, white, [s * 0.54, 0.4, -length / 2 + 0.6], [s * 0.54, 0.4, length / 2 - 0.6], 0.034)
        }
      }
      for (const s of [-1, 1]) {
        const arrow = box(
          road,
          bridge ? '#b35121' : alt ? '#ca7b0d' : '#d88739',
          s * 0.079,
          bridge ? 0.16 : 0.109,
          0.02,
          0.079,
          0.02,
          0.244,
        )
        arrow.rotation.y = -s * 0.766
      }
    }
    const r = radius(i),
      base = group(parent, a.x, a.y, a.z)
    const color =
      districts[tile.group] ??
      (i === 0 ? '#0a9664' : journeys[i] ? '#763ddb' : i === 12 ? '#d53f45' : '#ef8b18')
    disc(base, '#71402a', 0, -0.203, 0, r, 0.235)
    disc(base, color, 0, -0.081, 0, r, 0.18)
    disc(base, '#fff0c6', 0, 0.007, 0, r * 0.97, 0.042)
    disc(base, color, 0, 0.036, 0, r * 0.841, 0.021)
    ring(base, white, 0, 0.051, 0, r * 0.787, 0.026)
    if (forks.includes(i)) {
      for (const s of [-1, 1]) {
        const post = group(base, s * r * 0.87, 0, -0.5, 0.82)
        disc(post, deep, 0, 0.63, 0, 0.044, 1.25)
        disc(post, sun, 0, 1.26, 0, 0.093, 0.12)
        box(post, s < 0 ? '#ff8350' : '#15ad95', s * 0.222, 1.057, 0, 0.45, 0.287, 0.044)
        box(post, white, s * 0.163, 1.057, 0.031, 0.09, 0.287, 0.05)
      }
    }
    const g = group(base)
    g.userData.building = i
    if (tile.kind === 'property') {
      property(k, g, i, tile.group)
    } else if (journeys[i]) {
      const type = journeys[i].vehicle
      if (type === 'balloon') balloon(k, g, 0, 0.08, 0, 0.63)
      else if (type === 'plane') {
        const m = plane(k, g)
        m.scale.setScalar(0.523)
        m.rotation.set(0.05, -0.62, 0.23)
        m.position.y = 0.407
      } else boat(k, g, 0, 0.205, 0, 0.747).rotation.y = -0.895
    } else if (i > 0) {
      if (i === 12) {
        const bank = group(g, 0, 0.06, 0, 0.82, -0.333)
        box(bank, white, 0, 0.091, 0, 1.53, 0.183, 0.846)
        for (const x of [-0.52, -0.174, 0.174, 0.52]) disc(bank, white, x, 0.494, 0.24, 0.09, 0.76)
        box(bank, white, 0, 0.875, 0, 1.5, 0.183, 0.797)
        disc(bank, deep, 0, 1.08, 0, 0.994, 0.886, 0.306, 4).rotation.y = Math.PI * 0.25
      } else {
        for (let n = 0; n < 3; n++) coin(k, g, 0.102 + n * 0.152, 0.485)
        if (i === 34)
          for (let n = 0; n < 4; n++)
            k.bulb(g, '#d94021', Math.sin((n * tau) / 4) * 0.29, 0.592, Math.cos((n * tau) / 4) * 0.22, 0.159)
        else {
          const token = group(g, 0, 0.975, 0, 1, 0.41)
          token.rotation.x = 1.27
          coin(k, token, 0, 0.494)
        }
      }
    }
  }
}
function coin(k: Kit, g: Parent, h: number, r: number) {
  k.disc(g, '#e08008', 0, h, 0, r, 0.154)
  k.disc(g, '#ffce16', 0, h + 0.061, 0, r, 0.099)
  k.ring(g, '#fff383', 0, h + 0.113, 0, r * 0.784, 0.047)
  k.box(g, '#fff089', 0, h + 0.111, 0, 0.146, 0.034, 0.431)
}

export function landscape(k: Kit, scene: Parent) {
  const terrain = group(scene),
    town = group(scene)
  coast(k, terrain)
  roads(k, town)
  const { bulb, disc, rock, line } = k
  let seed = 72134
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function palm(parent: Parent, x: number, z: number, y: number, s = 1) {
    const g = group(parent, x, y, z, s, random() * tau)
    line(g, '#a25a2c', [0, 0, 0], [0.16, 1.523, 0], 0.116, 0.59)
    line(g, '#cd763b', [0.16, 1.523, 0], [0.426, 2.22, 0], 0.085, 0.78)
    for (let j = 0; j < 8; j++) {
      const leaf = group(g, 0.426, 2.206, 0, 1, (j * tau) / 8)
      const tint = ['#138949', '#3ab83d', '#a4da32', '#189448'][j % 4]
      rock(leaf, tint, 0, 0.15, 0.385, 0.213, 0.138, 0.519).rotation.x = -0.39
      rock(leaf, tint, 0, 0.068, 0.92, 0.207, 0.1, 0.518).rotation.x = 0.625
    }
    for (let n = 0; n < 3; n++)
      bulb(g, '#914d25', 0.426 + Math.sin(n * 2) * 0.17, 2, Math.cos(n * 2) * 0.17, 0.123)
  }
  function tree(parent: Parent, x: number, z: number, y: number, s: number, tint: number) {
    const g = group(parent, x, y, z, s, random() * tau)
    disc(g, '#a35521', 0, 0.427, 0, 0.094, 0.945, 0.613, 7)
    const palette = [
      ['#087749', '#25ac49', '#69c936'],
      ['#df407f', '#f869ab', '#ffafc3'],
      ['#068144', '#50b331', '#9dda30'],
      ['#7951b7', '#a761d4', '#cd8bfb'],
    ][tint]
    rock(g, palette[0], 0, 0.99, 0, 0.67, 0.641, 0.621, 1)
    rock(g, palette[1], -0.15, 1.235, 0.05, 0.59, 0.594, 0.597, 1)
    rock(g, palette[2], -0.27, 1.509, 0.013, 0.44, 0.373, 0.445)
  }
  const planters: [number, number, number, number, number][] = [
    [-14.75, 6.15, 0, 0.81, -1],
    [-12, 5.6, 0, 0.81, -1],
    [-11.7, 8.8, 0, 0.63, 1],
    [-9.65, 5.13, 0, 0.89, 0],
    [-7.48, 3.45, 0, 0.72, -1],
    [-4.12, 7.82, 0, 0.82, 0],
    [-1.069, 7.537, 0, 0.58, -1],
    [-15.33, -3.08, 1, 1.08, -1],
    [-15.02, -6.69, 1, 0.92, -1],
    [-15.39, 0.059, 1, 0.735, -1],
    [-10.35, -2, 1, 0.82, 1],
    [-7.74, -9.82, 1, 0.92, 0],
    [-6.21, -5.35, 1, 0.81, 3],
    [-11.26, -8.95, 1, 1.12, -1],
    [-0.82, -10.12, 2, 0.85, 3],
    [2.94, -10.68, 2, 0.856, 0],
    [6.54, -10.51, 2, 0.849, 1],
    [9.88, -9.05, 2, 0.82, 2],
    [13.61, -8.12, 2, 1, 0],
    [14.55, -6.63, 2, 0.564, 3],
    [6.1, -5.76, 2, 0.97, 2],
    [2.031, -6.1, 2, 0.826, 1],
    [13.796, -1.068, 3, 0.97, -1],
    [14.56, 3.23, 3, 0.87, 3],
    [11.768, 6.165, 3, 1, -1],
    [8.38, 9.32, 3, 0.865, -1],
    [6.53, 7.52, 3, 0.826, 1],
    [4.854, 5.961, 3, 0.912, 0],
    [10.21, 0.11, 3, 0.84, 2],
    [3.84, 3.104, 3, 0.734, 3],
    [-2.1, 1.38, 4, 0.75, -1],
    [-0.697, 2.114, 4, 0.774, -1],
    [1.1, 1.82, 4, 0.776, 1],
    [2.39, 0.52, 4, 0.83, 0],
    [2.814, -1.2, 4, 0.752, -1],
  ]
  for (const [x, z, island, s, tint] of planters) {
    const y = islands[island].y
    if (tint < 0) palm(town, x, z, y, s)
    else tree(town, x, z, y, s, tint)
    for (let n = 0; n < 4; n++)
      rock(
        town,
        n % 2 ? '#6ac331' : '#319438',
        x + random() * 0.72 - 0.36,
        y + 0.109,
        z + random() * 0.72 - 0.36,
        0.307,
        0.188,
        0.301,
      )
  }
  // Desenha moitas e pedras costeiras sem preencher as trilhas.
  for (const { outline, y } of islands)
    for (let i = 0; i < outline.length; i++) {
      const [x, z] = outline[i]
      if (stops.some(([a, b]) => Math.hypot(a - x, b - z) < 1.49)) continue
      const size = random() * 0.388 + 0.148
      for (let j = 0; j < 3; j++) {
        rock(
          town,
          j % 2 ? '#316b5b' : '#79927b',
          x + random() * 0.82 - 0.41,
          y - 0.06,
          z + random() * 0.82 - 0.41,
          size,
          size * 0.91,
          size,
        )
        rock(
          town,
          j % 2 ? '#51b448' : '#7ec639',
          x + random() * 0.75 - 0.4,
          y + 0.068,
          z + random() * 0.75 - 0.4,
          size * 0.75,
          size * 0.66,
          size * 0.75,
        )
      }
    }
  for (let n = 0; n < 36; n++) {
    const a = random() * tau,
      r = 1.1 + random() * 0.85
    const x = Math.sin(a) * r * 15.65,
      z = Math.cos(a) * r * 12
    if (Math.abs(x) < 17.2 && Math.abs(z) < 13.2) continue
    const s = random() * 0.51 + 0.163
    k.disc(terrain, '#57e2db', x, 0.013, z, s * 1.64, 0.029)
    k.disc(terrain, '#9efbde', x, 0.03, z, s * 1.22, 0.023)
    rock(town, '#53848b', x, 0, z, s, s * 1.4, s)
    rock(town, '#9ab2a1', x + s * 0.89, 0, z + 0.12, 0.467 * s, 0.71 * s, 0.5 * s)
  }
  avenue(k, town)
  landmarks(k, town)
  k.batch(terrain)
  k.batch(town, true, true)
  const floating = [
    [-16.86, 3.9, -0.9],
    [16.446, -1.7, 1.1],
    [1.4, 12.11, -1.1],
    [-6.97, -13.6, -1.75],
  ].map(([x, z, a]) => {
    const m = boat(k, scene, x, 0.11, z, 0.84)
    m.rotation.y = a
    return k.batch(m, false)
  })
  const air = balloon(k, scene, -15.8, 3.82, -7.1, 1.04)
  k.batch(air, false)
  const car = group(scene)
  k.box(car, rose, 0, 0, 0, 0.619, 0.596, 0.523)
  k.box(car, '#245781', 0, 0.062, 0, 0.629, 0.257, 0.534)
  k.box(car, white, 0, 0.31, 0, 0.663, 0.089, 0.578)
  line(car, deep, [0, 0.31, 0], [0, 0.677, 0], 0.03)
  k.batch(car, false)
  return (time: number) => {
    floating.forEach((m, i) => {
      m.position.y = 0.147 + 0.052 * Math.sin(time * 1.9 + i)
      m.rotation.z = 0.062 * Math.sin(time * 1.1 + i)
    })
    air.position.y = 3.8 + Math.sin(time * 0.586) * 0.34
    air.rotation.y = time * 0.223
    car.position
      .set(-1.568, 3.474, -0.5)
      .lerp(new T.Vector3(2.033, 2.539, -0.343), 0.5 + 0.45 * Math.sin(time * 0.641))
  }
}
