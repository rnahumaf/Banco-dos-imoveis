import * as T from 'three'
import { backroads, forest, islands, land, links, places } from '../../../shared/manaus/map'
import type { Point } from '../../../shared/manaus/model'
import { tau, type Kit, type Parent, type Point as Vertex } from '../../world/model'
import { house } from './buildings'
import { horizon, sculpture, triangles } from './geometry'
import type { Parcels } from './parcels'
import type { Climate } from './river'
import { avenues, inside } from './terrain'

function fronds() {
  const { face, finish } = triangles()
  for (let i = 0; i < 11; i++) {
    const t = i * 2.4
    const length = 1.07 + 0.34 * Math.sin(i)
    const point = (r: number, y: number, side = 0): Vertex => [
      Math.sin(t) * r * length + Math.cos(t) * side,
      y + r * (1 - length),
      Math.cos(t) * r * length - Math.sin(t) * side,
    ]
    const a = point(0, 0),
      b = point(0.52, 0.44),
      c = point(1, -0.14)
    const l = point(0.52, 0.27, -0.218),
      r = point(0.52, 0.27, 0.218)
    face(i % 2 ? '#64b732' : '#339646', a, b, r, b, c, r)
    face(i % 2 ? '#8ace34' : '#55bf36', a, l, b, b, l, c)
  }
  return finish()
}

function plant(k: Kit, g: Parent, kind: number) {
  if (kind === 4) {
    const leaf = k.geometry('manaus-canopy', () => new T.IcosahedronGeometry(1))
    k.part(g, leaf, '#447e39', 0, 0.56, 0, 1.03, 0.76, 0.88)
    k.part(g, leaf, '#71b13b', -0.13, 1, 0.1, 0.77, 0.61, 0.76)
    return
  }
  if (kind === 0) {
    k.line(g, '#a16a39', [0, -0.16, 0], [0.17, 1.38, 0], 0.123, 0.73)
    k.line(g, '#bb8248', [0.17, 1.38, 0], [0.06, 2.49, 0], 0.09, 0.77)
    k.part(g, k.geometry('manaus-palms', fronds), '#ffffff', 0.06, 2.46, 0)
    for (let j = 0; j < 3; j++)
      k.rock(g, '#ab7133', Math.sin(2 * j) * 0.15, 2.38, Math.cos(2 * j) * 0.14, 0.12)
    return
  }
  const canopy = k.geometry('manaus-canopy', () => new T.IcosahedronGeometry(1))
  const leaves = [
    ['#165b45', '#198456', '#4ba743'],
    ['#398038', '#67af37', '#9fcc38'],
    ['#ae4057', '#f3667e', '#ffae97'],
  ][kind - 1]
  k.disc(g, '#875631', 0, 0.52, 0, 0.137, 1.39, 0.62, 5)
  k.part(g, canopy, leaves[0], 0, 1.04, 0, 0.96, 0.66, 0.91)
  for (let i = 0; i < 3; i++) {
    k.part(g, canopy, leaves[1], Math.sin(i * 2.09) * 0.42, 1.32, Math.cos(i * 2.09) * 0.39, 0.59, 0.56, 0.61)
  }
  k.part(g, canopy, leaves[2], -0.12, 1.69, 0.084, 0.68, 0.49, 0.66)
}

function groveMaterial(climate: Climate) {
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, climate)
    shader.vertexShader =
      'uniform float time, rain; varying vec2 grove;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec3 anchor = instanceMatrix[3].xyz;
        grove = anchor.xz;
        float pulse = dot(anchor.xz,vec2(.61,.48)) - time*1.78;
        float gust = sin(pulse) + .33*sin(1.7*pulse + position.y);
        transformed.xz += vec2(.017,-.009)*gust*position.y*position.y*(1.+rain);
      `,
      )
    shader.fragmentShader = 'varying vec2 grove;\n' + horizon(shader.fragmentShader, 'grove')
  }
  return material
}

export function surroundings(k: Kit, root: Parent, lots: Parcels, climate: Climate) {
  let seed = 62462
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const models = Array.from({ length: 11 }, () => [] as T.Matrix4[])
  const walks = links
    .filter(({ mode }) => mode === 'rua')
    .flatMap(({ a, b, via }) => {
      const path = [places[a], ...(via ?? []), places[b]]
      return path.slice(1).map((end, i) => {
        const { x, z } = path[i],
          dx = end.x - x,
          dz = end.z - z
        return { x, z, dx, dz, lengthSq: dx * dx + dz * dz }
      })
    })
  // A folga da copa é maior do que a do tronco. Protege a caminhada nas
  // vias locais e a linha de visão da câmera no destino, mesmo na mata.
  function blocksWalk(p: Point, radius: number, height: number) {
    for (const segment of walks) {
      const { x, z, dx, dz, lengthSq } = segment
      const u = p.x - x,
        v = p.z - z
      const t = T.MathUtils.clamp((u * dx + v * dz) / (lengthSq || 1), 0, 1)
      if ((u - t * dx) ** 2 + (v - t * dz) ** 2 < (radius + 0.19) ** 2) return true
    }
    return places.some(({ x, z }) => {
      const front = p.z - z
      return front > 0 && front < height * 1.54 && Math.abs(p.x - x - front * 0.08) < radius + 0.24
    })
  }
  function place(kind: number, p: Point, size: number, yaw: number) {
    const matrix = new T.Matrix4().makeRotationY(yaw)
    const vertical = size * (0.84 + random() * 0.39)
    const radius = size * (kind === 0 ? 0.38 : kind < 5 ? 1.03 : 1.38)
    if (blocksWalk(p, radius, vertical * (kind === 0 ? 2.76 : 2.12))) return
    matrix.scale(new T.Vector3(size, vertical, size))
    matrix.setPosition(p.x, -0.11, p.z)
    models[kind].push(matrix)
  }
  function tree(p: Point, size: number, palm: boolean, blossom: boolean) {
    const kind = palm ? 0 : blossom ? 3 : random() > 0.56 ? 2 : 1
    place(kind, p, size, random() * tau)
    lots.reserve(p, (palm ? 0.36 : 0.65) * size)
  }
  const streets = [
    ...avenues.map(({ path }) => path),
    ...backroads.map((points) => {
      const curve = new T.CatmullRomCurve3(points.map(({ x, z }) => new T.Vector3(x, 0, z)))
      return curve.getSpacedPoints(Math.ceil(curve.getLength() * 1.5))
    }),
  ]
  for (const path of streets) {
    for (let i = 1; i < path.length - 1; i += 2) {
      const d = path[i + 1]
        .clone()
        .sub(path[i - 1])
        .normalize()
      for (const side of [-1, 1]) {
        const a = side * (1.96 + random() * 1.42)
        const p = { x: path[i].x + d.z * a, z: path[i].z - d.x * a }
        if (lots.free(p) < 0.44 || !inside(p, land) || inside(p, forest)) continue
        const s = 0.48 + random() * 0.36
        if (lots.free(p) > s * 1.17 && random() < 0.68) {
          place(5 + Math.floor(random() * 6), p, s, Math.atan2(-d.z * side, d.x * side))
          lots.reserve(p, s * 1.28)
        } else tree(p, s * 0.94, random() < 0.25, random() < 0.09)
      }
    }
  }
  const reserves = places.filter((p) => p.key === 'bosque' || p.key === 'ducke' || p.key === 'musa')
  for (let j = 0; j < 4400; j++) {
    const p = { x: (random() - 0.5) * 168, z: (random() - 0.5) * 156 }
    const mainland = inside(p, land)
    if (!mainland && !islands.some((island) => inside(p, island))) continue
    const dense =
      !mainland ||
      inside(p, forest) ||
      p.z < -48 ||
      p.x > 48 ||
      p.x < -49 ||
      reserves.some(({ x, z }) => (x - p.x) ** 2 + (z - p.z) ** 2 < 39)
    const waterfront = !mainland && p.z < 58 && p.x > -23 && p.x < 18
    const size = dense && !waterfront ? 1.07 + random() * 1.17 : 0.59 + random() * 0.56
    if (lots.free(p) < size * 0.7) continue
    tree(p, size, random() < (dense ? 0.035 : 0.22) && mainland, !dense && random() < 0.06)
  }
  // O sub-bosque fecha os claros com dois volumes por planta. As palmeiras
  // se concentram nas praças e na orla, onde a silhueta é visível.
  for (let i = 0; i < 14200; i++) {
    const p = { x: (random() - 0.5) * 150, z: (random() - 0.5) * 138 }
    if (lots.free(p) < 0.18) continue
    const mainland = inside(p, land)
    if (!mainland && !islands.some((polygon) => inside(p, polygon))) continue
    const edge = (!mainland && (p.z > 58 || p.x < -23 || p.x > 18)) || p.z < -47 || Math.abs(p.x) > 43
    const size = edge ? 1.16 + random() * 1.23 : 0.34 + random() * 0.56
    if (lots.free(p) < size * 0.49) continue
    place(4, p, size, random() * tau)
    lots.reserve(p, size * 0.42)
  }
  for (const [x, z, s] of [
    [-2.58, 22.56, 0.84],
    [3.94, 22.62, 0.86],
    [-1.99, 26.72, 0.62],
    [3.98, 26.76, 0.76],
    [-8.48, 30.32, 0.89],
    [1.21, 32.76, 0.81],
  ]) {
    place(2, { x, z }, s, random() * tau)
  }
  const leaves = groveMaterial(climate)
  const walls = new T.MeshLambertMaterial({ vertexColors: true })
  const filters: Array<(camera: T.Camera) => void> = []
  for (const [i, entries] of models.entries()) {
    if (!entries.length) continue
    const template = new T.Group()
    if (i < 5) plant(k, template, i)
    else house(k, template, i - 5)
    const batch = new T.InstancedMesh(sculpture(template), i < 5 ? leaves : walls, entries.length)
    for (const [j, m] of entries.entries()) {
      batch.setMatrixAt(j, m)
      batch.setColorAt(j, new T.Color().setScalar(0.78 + random() * 0.33))
    }
    batch.castShadow = batch.receiveShadow = true
    batch.computeBoundingSphere()
    filters.push(limitToCamera(batch))
    root.add(batch)
  }
  return (camera: T.Camera) => {
    camera.updateMatrixWorld()
    for (const filter of filters) filter(camera)
  }
}

// O primeiro passe de sombra usa todas as instâncias. No passe de cor
// compactamos apenas quando a câmera muda, mantendo um único lote por modelo.
function limitToCamera(mesh: T.InstancedMesh) {
  const matrices = mesh.instanceMatrix.array.slice()
  const colors = mesh.instanceColor!.array.slice()
  const last = new T.Matrix4(),
    current = new T.Matrix4()
  const point = new T.Vector3()
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
  return (camera: T.Camera) => {
    current.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (current.equals(last)) return
    last.copy(current)
    const e = current.elements
    const xLimit = 1 + 4.6 * Math.hypot(e[0], e[4], e[8])
    const yLimit = 1 + 4.6 * Math.hypot(e[1], e[5], e[9])
    let n = 0
    for (let i = 0; i < matrices.length / 16; i++) {
      point.fromArray(matrices, 16 * i + 12).applyMatrix4(current)
      if (Math.abs(point.x) > xLimit || Math.abs(point.y) > yLimit) continue
      for (let j = 0; j < 16; j++) mesh.instanceMatrix.array[16 * n + j] = matrices[16 * i + j]
      for (let j = 0; j < 3; j++) mesh.instanceColor!.array[3 * n + j] = colors[3 * i + j]
      n++
    }
    mesh.count = n
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true
  }
}
