import * as T from 'three'
import { stops, ground } from './layout'
export const center = (i: number) => pos(stops[i][0], ground(i) + 0.16, stops[i][1])
export type Parent = T.Object3D
export type PosePart = (tile: number, pose: T.Matrix4) => void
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
    // Testa o volume do objeto inteiro. Cortar por fragmento deixava fatias da fachada no giro.
    shader.vertexShader =
      'uniform float clearDistance;\nattribute vec4 obstacle;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        if(clearDistance>0.0){
          vec3 ctr=(modelViewMatrix*vec4(obstacle.xyz,1.)).xyz;
          float r=obstacle.w;
          if(-ctr.z<clearDistance && ctr.z<r && length(ctr.xy/vec2(1.,1.35))<r+.56)
            gl_Position=vec4(2.,2.,2.,1.);
        }`,
      )
  }
  const mats = new Map<string, T.MeshLambertMaterial>()
  const instanced: T.InstancedMesh[] = []
  type Palette = { pack: T.InstancedMesh; source: Float32Array; tiles: Int16Array; indices?: Uint32Array }
  const palettes: Palette[] = []
  const districts: Array<(camera: T.Vector3, focus: T.Vector3, aerial: boolean) => void> = []
  let accents: (T.Color | null)[] | undefined
  const muted = { value: 0 }
  const base = new T.Color()
  const fade = (color: T.Color) => {
    const l = 0.032 + 0.49 * (color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722)
    return color.setRGB(l * 0.92, l, l * 1.025)
  }
  function paint({ pack, source, tiles, indices }: Palette) {
    for (let i = 0; i < pack.count; i++) {
      const orig = indices ? indices[i] : i
      base.fromArray(source, orig * 3)
      if (accents) {
        const accent = accents[tiles[orig]]
        if (accent) base.lerp(accent, 0.76).multiplyScalar(1.3)
        else fade(base)
      }
      pack.setColorAt(i, base)
    }
    pack.instanceColor!.needsUpdate = true
  }
  // Atualiza apenas as cores das instâncias ao mudar de realce. A malha permanece a mesma.
  function highlight(colors: (string | null)[] | null) {
    muted.value = colors ? 1 : 0
    accents = colors?.map((c) => (c ? new T.Color(c) : null))
    palettes.forEach(paint)
    for (const [original, mat] of mats) {
      mat.color.set(original)
      if (accents) fade(mat.color)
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
  function batch(g: T.Group, shadows = true, street = false, radius = 0, poses?: PosePart[]) {
    g.updateWorldMatrix(true, true)
    const inverse = g.matrixWorld.clone().invert()
    const sets = new Map<T.BufferGeometry, T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>[]>()
    g.traverse((m) => {
      if (!(m instanceof T.Mesh)) return
      if (!sets.has(m.geometry)) sets.set(m.geometry, [])
      sets.get(m.geometry)!.push(m as T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>)
    })
    const obstacles = new Map<Parent, T.Vector4>()
    if (street || radius)
      for (const block of g.children) {
        const bounds = new T.Box3().setFromObject(block).applyMatrix4(inverse)
        const c = bounds.getCenter(new T.Vector3()),
          size = bounds.getSize(new T.Vector3())
        obstacles.set(block, new T.Vector4(c.x, c.y, c.z, Math.max(size.x, size.y, size.z) * 0.54))
      }
    const start = instanced.length
    for (const [geo, items] of sets) {
      const volumes = street || radius ? new Float32Array(items.length * 4) : null
      const pack = new T.InstancedMesh(geo, street ? streets : whiteMat, items.length)
      const tiles = new Int16Array(items.length).fill(-1)
      items.forEach((m, i) => {
        const matrix = m.matrixWorld.clone().premultiply(inverse)
        pack.setMatrixAt(i, matrix)
        let obj: Parent | null = m
        while (obj && obj !== g) {
          if (obj.userData.tile !== undefined) tiles[i] = obj.userData.tile
          if (volumes && obj.parent === g) obstacles.get(obj)!.toArray(volumes, 4 * i)
          obj = obj.parent
        }
        pack.setColorAt(i, m.material.color)
      })
      const palette: Palette = { pack, tiles, source: Float32Array.from(pack.instanceColor!.array) }
      palettes.push(palette)
      const bounds = street && volumes ? new T.InstancedBufferAttribute(volumes.slice(), 4) : null
      if (bounds) geo.setAttribute('obstacle', bounds)
      if (radius && volumes) {
        // Compacta o lote de instâncias antes do envio à GPU. Cada fachada ou morador entra por inteiro.
        const source = Float32Array.from(pack.instanceMatrix.array)
        const indices = (palette.indices = Uint32Array.from(items, (_, i) => i))
        if (poses && items.some((m) => m.parent?.userData.joint)) {
          const joints = items.map((m) => (m.parent?.userData.joint ? true : false))
          const base = new T.Matrix4()
          const changed: number[] = []
          // A compactação pode trocar os índices entre dois quadros. Restaura
          // a pose de cada peça pela matriz de origem, sem acumular rotação.
          poses.push((tile, pose) => {
            const reset = changed.length > 0
            for (const slot of changed) pack.setMatrixAt(slot, base.fromArray(source, indices[slot] * 16))
            changed.length = 0
            if (tile >= 0)
              for (let slot = 0; slot < pack.count; slot++) {
                const i = indices[slot]
                if (joints[i] && tiles[i] === tile) {
                  pack.setMatrixAt(slot, base.fromArray(source, i * 16).premultiply(pose))
                  changed.push(slot)
                }
              }
            if (reset || changed.length) pack.instanceMatrix.needsUpdate = true
          })
        }
        districts.push((camera, focus, aerial) => {
          if (aerial && street && pack.count === indices.length) return
          const center = street ? camera : focus
          let count = 0
          let changed = false
          for (let j = 0; j < indices.length; j++) {
            const v = j * 4,
              dx = volumes[v] - center.x,
              dz = volumes[v + 2] - center.z
            const range = radius + volumes[v + 3]
            if (!(aerial && street) && dx * dx + dz * dz > range * range) continue
            if (indices[count] !== j) {
              changed = true
              for (let n = 0; n < 16; n++) pack.instanceMatrix.array[count * 16 + n] = source[j * 16 + n]
              if (bounds) for (let n = 0; n < 4; n++) bounds.array[count * 4 + n] = volumes[v + n]
              indices[count] = j
            }
            count++
          }
          const added = count > pack.count
          pack.count = count
          if (changed || added) paint(palette)
          if (!changed) return
          pack.instanceMatrix.needsUpdate = true
          if (bounds) bounds.needsUpdate = true
        })
      }
      pack.castShadow = shadows
      pack.receiveShadow = shadows
      pack.computeBoundingSphere()
      instanced.push(pack)
    }
    g.clear()
    for (const item of instanced.slice(start)) g.add(item)
    return g
  }
  const eye = pos(Infinity, 0, 0),
    anchor = eye.clone()
  let overview = false
  function cull(camera: T.Vector3, focus: T.Vector3, aerial: boolean) {
    if (overview === aerial && eye.distanceToSquared(camera) < 6.25 && anchor.distanceToSquared(focus) < 4)
      return
    eye.copy(camera)
    anchor.copy(focus)
    overview = aerial
    for (const update of districts) update(eye, anchor, aerial)
  }
  function dispose() {
    for (const geo of geos.values()) geo.dispose()
    for (const mat of mats.values()) mat.dispose()
    for (const pack of instanced) pack.dispose()
    streets.dispose()
    whiteMat.dispose()
  }
  return {
    cull,
    clearDistance,
    clock: { value: 0 },
    warmth: { value: 0.18 },
    muted,
    highlight,
    geometry,
    part,
    box,
    bulb,
    rock,
    disc,
    ring,
    line,
    batch,
    dispose,
  }
}
export type Kit = ReturnType<typeof kit>
