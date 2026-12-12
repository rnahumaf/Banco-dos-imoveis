import * as T from 'three'
import { stops, ground } from './layout'
export const center = (i: number) => pos(stops[i][0], ground(i) + 0.31, stops[i][1])
export type Parent = T.Object3D
export type Point = [number, number, number]
export const tau = Math.PI * 2
export const up = new T.Vector3(0, 1, 0)
export const pos = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
export const white = '#fff6d6',
  sun = '#ffbe16',
  deep = '#124860',
  rose = '#ec4935'
export function group(parent: Parent, x = 0, y = 0, z = 0, scale = 1, yaw = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  g.scale.setScalar(scale)
  g.rotation.y = yaw
  parent.add(g)
  return g
}

export function kit() {
  const geos = new Map<string, T.BufferGeometry>()
  const whiteMat = new T.MeshLambertMaterial()
  // Abre uma linha de visão até o peão sem ocultar o chão e os detalhes laterais.
  const streets = whiteMat.clone()
  const clearDistance = { value: 0 }
  streets.onBeforeCompile = (shader) => {
    shader.uniforms.clearDistance = clearDistance
    shader.fragmentShader =
      'uniform float clearDistance;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
      if(clearDistance>0.0 && vViewPosition.z<clearDistance) {
        float d=length(vViewPosition.xy/vec2(.95,1.55));
        if (vViewPosition.z<clearDistance-1.6 || d<1.06) discard;
      }`,
      )
  }
  const mats = new Map<string, T.MeshLambertMaterial>()
  const instanced: T.InstancedMesh[] = []
  const props: { batch: T.InstancedMesh; index: number; tile: number; matrix: T.Matrix4 }[] = []
  function occupied(stops: Set<number>) {
    const small = new T.Matrix4().makeScale(0, 0, 0)
    for (const { batch, index, tile, matrix } of props) {
      batch.setMatrixAt(index, stops.has(tile) ? small : matrix)
      batch.instanceMatrix.needsUpdate = true
    }
  }
  function geometry(key: string, make: () => T.BufferGeometry) {
    if (!geos.has(key)) geos.set(key, make())
    return geos.get(key)!
  }
  function part(
    g: Parent,
    geo: T.BufferGeometry,
    c: string,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
  ) {
    if (!mats.has(c)) mats.set(c, new T.MeshLambertMaterial({ color: c }))
    const mesh = new T.Mesh(geo, mats.get(c)!)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    g.add(mesh)
    return mesh
  }
  const box = (g: Parent, c: string, x: number, y: number, z: number, w: number, h: number, d: number) =>
    part(
      g,
      geometry('box', () => new T.BoxGeometry()),
      c,
      x,
      y,
      z,
      w,
      h,
      d,
    )
  const bulb = (g: Parent, c: string, x: number, y: number, z: number, w: number, h = w, d = w) =>
    part(
      g,
      geometry('ball', () => new T.SphereGeometry(1, 16, 12)),
      c,
      x,
      y,
      z,
      w,
      h,
      d,
    )
  const rock = (g: Parent, c: string, x: number, y: number, z: number, w: number, h = w, d = w, detail = 0) =>
    part(
      g,
      geometry('rock' + detail, () => new T.DodecahedronGeometry(1, detail)),
      c,
      x,
      y,
      z,
      w,
      h,
      d,
    )
  const disc = (
    g: Parent,
    c: string,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    ratio = 1,
    segments = 20,
  ) =>
    part(
      g,
      geometry('c' + ratio + '_' + segments, () => new T.CylinderGeometry(ratio, 1, 1, segments)),
      c,
      x,
      y,
      z,
      r,
      h,
      r,
    )
  const ring = (g: Parent, c: string, x: number, y: number, z: number, r: number, thickness: number) => {
    const mesh = part(
      g,
      geometry('rim' + thickness, () => new T.TorusGeometry(1, thickness, 6, 36)),
      c,
      x,
      y,
      z,
      r,
      r,
      r,
    )
    mesh.rotation.x = Math.PI / 2
    return mesh
  }
  function line(g: Parent, c: string, a: Point, b: Point, r: number, ratio = 1) {
    const dir = pos(...b).sub(pos(...a)),
      mid = pos(...b)
        .add(pos(...a))
        .multiplyScalar(0.5)
    const m = disc(g, c, mid.x, mid.y, mid.z, r, dir.length(), ratio, 8)
    m.quaternion.setFromUnitVectors(up, dir.normalize())
    return m
  }
  // Uma chamada de desenho por geometria compartilhada, mesmo em bairros com centenas de peças.
  function batch(g: T.Group, shadows = true, street = false) {
    g.updateWorldMatrix(true, true)
    const inverse = g.matrixWorld.clone().invert()
    const sets = new Map<T.BufferGeometry, T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>[]>()
    g.traverse((m) => {
      if (!(m instanceof T.Mesh)) return
      if (!sets.has(m.geometry)) sets.set(m.geometry, [])
      sets.get(m.geometry)!.push(m as T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>)
    })
    const start = instanced.length
    for (const [geo, items] of sets) {
      const pack = new T.InstancedMesh(geo, street ? streets : whiteMat, items.length)
      items.forEach((m, i) => {
        const matrix = m.matrixWorld.clone().premultiply(inverse)
        pack.setMatrixAt(i, matrix)
        let obj: Parent | null = m
        while (obj && obj !== g) {
          if (obj.userData.building !== undefined) {
            props.push({ batch: pack, index: i, tile: obj.userData.building, matrix })
            break
          }
          obj = obj.parent
        }
        pack.setColorAt(i, m.material.color)
      })
      pack.castShadow = shadows
      pack.receiveShadow = shadows
      pack.computeBoundingSphere()
      instanced.push(pack)
    }
    g.clear()
    for (const item of instanced.slice(start)) g.add(item)
    return g
  }
  function dispose() {
    for (const geo of geos.values()) geo.dispose()
    for (const mat of mats.values()) mat.dispose()
    for (const pack of instanced) pack.dispose()
    streets.dispose()
    whiteMat.dispose()
  }
  return { clearDistance, occupied, geometry, part, box, bulb, rock, disc, ring, line, batch, dispose }
}
export type Kit = ReturnType<typeof kit>
