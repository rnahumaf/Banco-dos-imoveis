import * as T from 'three'
import { beaches, coast, forest, islands, land, places, rivers, runway } from '../../../shared/manaus/map'
import type { Point } from '../../../shared/manaus/model'
import { pos, tau, type Point as Vertex } from '../../world/model'
import { horizon, triangles } from './geometry'

export function inside(p: Point, polygon: Point[]) {
  let contained = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i],
      b = polygon[j]
    if (a.z > p.z !== b.z > p.z && p.x < a.x + ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z)) {
      contained = !contained
    }
  }
  return contained
}

function trace(points: Point[]) {
  const curve = new T.CatmullRomCurve3(points.map(({ x, z }) => pos(x, 0, z)))
  return curve.getSpacedPoints(Math.max(2, Math.ceil(curve.getLength() * 1.5)))
}

// A maquete mostra os três grandes eixos e o passeio da orla. Os trajetos
// locais permanecem na malha do jogo, exibidos quando o jogador escolhe a rota.
const west = { x: -9.44, z: 26.55 },
  north = { x: -10.2, z: -22.8 }
export const avenues = [
  {
    name: 'Av. Constantino Nery',
    path: trace([
      west,
      places[25],
      places[22],
      { x: -14.71, z: -1.5 },
      { x: -21.42, z: -5.04 },
      { x: -22.34, z: -11.88 },
      { x: -18.92, z: -18.6 },
      north,
    ]),
  },
  {
    name: 'Av. Djalma Batista',
    path: trace([
      places[24],
      { x: 6.72, z: 13.2 },
      places[23],
      places[21],
      places[20],
      north,
      places[19],
      places[8],
    ]),
  },
  {
    name: 'Av. das Torres',
    path: trace([
      places[24],
      places[27],
      { x: 17.34, z: 10.38 },
      places[31],
      places[33],
      places[45],
      places[38],
      places[9],
    ]),
  },
  {
    name: 'Orla',
    path: trace([
      places[8],
      { x: -33.4, z: -33.3 },
      places[18],
      { x: -41.33, z: -21.04 },
      places[5],
      { x: -43.12, z: -10.45 },
      { x: -38.09, z: -3.38 },
      places[6],
      { x: -28.11, z: 12.8 },
      places[14],
      { x: -15.93, z: 22.46 },
      west,
      places[1],
      { x: 0.58, z: 28.44 },
      { x: 4.92, z: 25.93 },
      places[24],
    ]),
  },
]

// No passeio do Encontro, o Lago do Aleixo e o rio compartilham a mesma
// superfície animada. Recorte as margens da foz no contorno do continente.
const lake = rivers.find(r => r.name === 'Lago do Aleixo')!
const [tip, neck, bend, mouth] = lake.points
const bank = coast.findIndex(p => p.x > mouth.x)
export const shoreline = [
  ...coast.slice(0, bank),
  { x: mouth.x - 1.4, z: mouth.z }, { x: bend.x - 1.2, z: bend.z - 0.7 },
  { x: neck.x - 1, z: neck.z - 0.6 }, { x: tip.x - 0.5, z: tip.z - 0.9 },
  { x: tip.x + 0.5, z: tip.z + 0.4 }, { x: neck.x + 0.9, z: neck.z + 0.7 },
  { x: bend.x + 1, z: bend.z + 0.7 }, { x: mouth.x + 1.4, z: mouth.z + 0.4 },
  ...coast.slice(bank),
]

export function terrain() {
  const { face, finish } = triangles()
  const grade = (p: Point, h: number): Vertex => [p.x, h, p.z]
  function polygon(points: Point[], y: number, tint: string) {
    const vertices = points.map(({ x, z }) => new T.Vector2(x, -z))
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(vertices, [])) {
      face(tint, grade(points[a], y), grade(points[b], y), grade(points[c], y))
    }
  }
  function strip(points: Point[], width: number, y: number, tint: string, dashes = false) {
    let left: Vertex, right: Vertex
    points.forEach((p, i) => {
      const a = points[i - 1] ?? p,
        b = points[i + 1] ?? p
      const r = width / (2 * (Math.hypot(b.x - a.x, b.z - a.z) || 1))
      const dx = (a.z - b.z) * r,
        dz = (b.x - a.x) * r
      const l: Vertex = [p.x + dx, y, p.z + dz],
        u: Vertex = [p.x - dx, y, p.z - dz]
      if (i && (!dashes || i % 2 === 1)) face(tint, left, l, u, left, u, right)
      left = l
      right = u
    })
  }
  function spot({ x, z }: Point, radius: number, y: number, color: string) {
    const arc = (a: number): Vertex => [x + Math.sin(a) * radius, y, z + Math.cos(a) * radius]
    for (let i = 0; i < 24; i++) face(color, [x, y, z], arc((i * tau) / 24), arc(((i + 1) * tau) / 24))
  }
  const mainland = [...shoreline, ...land.slice(coast.length)]
  for (const surface of [mainland, ...islands]) {
    polygon(surface, -0.122, surface === mainland ? '#99bd62' : '#448c43')
    const edge = [...surface, surface[0]]
    strip(edge, 0.57, -0.229, '#e7b76a')
    strip(edge, 0.94, -0.317, '#f4ce89')
    for (let i = 1; i < edge.length; i++) {
      const a = edge[i - 1],
        b = edge[i]
      const top = grade(a, -0.122),
        bottom = grade(a, -0.36)
      const end = grade(b, -0.122),
        base = grade(b, -0.36)
      face('#b78248', top, end, bottom, bottom, end, base, top, bottom, end, base, end, bottom)
    }
  }
  polygon(forest, -0.112, '#448946')
  for (const path of beaches) {
    strip(trace(path), 3.7, -0.215, '#f2c37a')
    strip(trace(path), 2.65, -0.102, '#ffe2a1')
  }
  for (const creek of rivers) {
    if (creek === lake) continue
    const { points, width } = creek
    const path = trace(points)
    strip(path, width + 0.54, -0.094, '#6aa456')
    strip(path, width + 0.19, -0.084, '#4aafa2')
    strip(path, width, -0.075, '#2f7683')
    for (const end of [points[0], points.at(-1)!]) spot(end, width / 2, -0.075, '#2f7683')
  }
  const igapo = places.find((p) => p.key === 'igapo')!
  spot({ x: igapo.x + 0.9, z: igapo.z + 0.6 }, 3.62, -0.075, '#2f7683')
  for (const { path } of avenues) {
    strip(path, 1.85, -0.048, '#ebc483')
    strip(path, 1.58, -0.038, '#fff1cd')
  }
  strip(runway, 1.86, -0.026, '#465869')
  strip(trace(runway), 0.072, -0.02, '#f9fffe', true)
  // Ondas do calçamento do Largo de São Sebastião, em pedra clara e escura.
  const square = places.find((p) => p.key === 'largo')!
  const wave = (j: number, n: number): Vertex => {
    const x = j * 0.17
    return [square.x + x, -0.012, square.z - 1.18 + n * 0.32 + Math.sin(x * 2.4) * 0.19]
  }
  for (let j = -19; j < 19; j++) {
    for (let i = -15; i < 9; i++) {
      const a = wave(j, i),
        b = wave(j + 1, i),
        c = wave(j + 1, i + 1),
        d = wave(j, i + 1)
      face(i % 2 ? '#fff5d8' : '#646971', a, d, c, a, c, b)
    }
  }
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 garden;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n garden = position.xz;',
      )
    shader.fragmentShader =
      'varying vec2 garden;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 p = garden;
      float shade = sin(.34*p.x + sin(p.y*.47)) * cos(.22*p.y - .29*p.x);
      float grass = smoothstep(.025,.27,diffuseColor.g-diffuseColor.r);
      diffuseColor.rgb *= 1. + (.12*shade + .038*sin(2.4*p.y)*cos(3.8*p.x))*grass;
    `,
      )
    shader.fragmentShader = horizon(shader.fragmentShader, 'garden')
  }
  const mesh = new T.Mesh(finish(), material)
  mesh.receiveShadow = true
  return mesh
}
