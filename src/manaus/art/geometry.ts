import * as T from 'three'
import type { Parent } from '../../world/model'

// Na vista de toda a cidade a borda do recorte geográfico se dissolve
// gradualmente na névoa, inclusive quando a câmera está sobre o rio.
export function horizon(shader: string, point: string) {
  return shader.replace(
    '#include <fog_fragment>',
    `
    #include <fog_fragment>
    #ifdef USE_FOG
      vec2 extent = abs(${point}) / vec2(92.,84.);
      float edge = smoothstep(.81, 1., max(extent.x, extent.y));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, edge);
    #endif
  `,
  )
}

// Preserva as cores e os índices das peças do kit. Um modelo pronto pode virar
// uma malha única (monumentos) ou um lote de instâncias (árvores e quarteirões).
export function sculpture(root: Parent) {
  const pieces: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>[] = []
  let count = 0,
    size = 0
  root.updateMatrixWorld(true)
  root.traverse((part) => {
    if (!(part instanceof T.Mesh)) return
    pieces.push(part)
    const n = part.geometry.attributes.position.count
    count += n
    size += part.geometry.index?.count ?? n
  })
  const coordinates = new Float32Array(count * 3),
    normals = new Float32Array(count * 3),
    colors = new Uint8Array(count * 3),
    indices = count > 65535 ? new Uint32Array(size) : new Uint16Array(size)
  const v = new T.Vector3(),
    matrix = new T.Matrix3()
  let base = 0,
    cursor = 0
  for (const mesh of pieces) {
    const { attributes, index } = mesh.geometry
    const { position, normal, color } = attributes
    const { r, g, b } = mesh.material.color
    matrix.getNormalMatrix(mesh.matrixWorld)
    for (let i = 0; i < position.count; i++) {
      const offset = (base + i) * 3
      v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).toArray(coordinates, offset)
      v.fromBufferAttribute(normal, i).applyNormalMatrix(matrix).toArray(normals, offset)
      colors[offset] = Math.round(255 * r * (color ? color.getX(i) : 1))
      colors[offset + 1] = Math.round(255 * g * (color ? color.getY(i) : 1))
      colors[offset + 2] = Math.round(255 * b * (color ? color.getZ(i) : 1))
    }
    const n = index?.count ?? position.count
    for (let i = 0; i < n; i++) indices[cursor++] = base + (index ? index.getX(i) : i)
    base += position.count
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(new T.BufferAttribute(indices, 1))
  geo.setAttribute('position', new T.BufferAttribute(coordinates, 3))
  geo.setAttribute('normal', new T.BufferAttribute(normals, 3))
  geo.setAttribute('color', new T.BufferAttribute(colors, 3, true))
  return geo
}

export function triangles() {
  const vertices: number[] = [],
    colors: number[] = []
  const paint = new T.Color()
  function face(color: string, ...points: [number, number, number][]) {
    paint.set(color)
    for (const point of points) {
      vertices.push(...point)
      colors.push(paint.r, paint.g, paint.b)
    }
  }
  return {
    face,
    finish() {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
      geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      geo.computeVertexNormals()
      return geo
    },
  }
}
