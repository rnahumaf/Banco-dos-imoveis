import * as T from 'three'
import { plazas, sealTexture } from './seals'
import { forks } from '../../shared/routes'
import { group, white, sun, type Kit, type Parent } from './model'
import { halfWidth, plaza, links, nodes, clearance, arrowDistance, type Street, type Lots } from './streets'

// Uma estampa contínua para cada material, com juntas, ladrilhos e o calçadão em ondas.
export type SurfaceTexture = (type: 'bridge' | 'street' | 'seals') => T.Texture
function pavingTexture(type: Parameters<SurfaceTexture>[0]) {
  if (type === 'seals') return sealTexture()
  const bridge = type === 'bridge'
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = bridge ? '#905131' : '#425c66'
  ctx.fillRect(0, 0, 512, 512)
  let state = 492
  const rand = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  for (let row = 0; row < 16; row++) {
    const w = bridge ? 512 : 64
    for (let x = bridge ? 0 : -(row % 2) * 32; x < 512; x += w) {
      ctx.fillStyle = bridge
        ? ['#dca466', '#dfab77', '#e0a76b', '#dda16a'][Math.floor(rand() * 4)]
        : ['#627883', '#607683', '#607681', '#627886', '#597381'][Math.floor(rand() * 5)]
      ctx.fillRect(x + 0.4, row * 32 + 0.4, w - 0.75, 31)
      ctx.fillStyle = '#fff5d866'
      ctx.fillRect(x + 1, row * 32 + 1, w - 2, 1.4)
    }
  }
  for (let i = 0; i < 21000; i++) {
    ctx.fillStyle = i % 2 ? '#fff4b531' : '#ae68301a'
    ctx.fillRect(rand() * 512, rand() * 512, 1 + rand() * 3, 1 + rand() * 2)
  }
  for (let side = 0; side < 2; side++) {
    ctx.save()
    if (side) {
      ctx.translate(512, 0)
      ctx.scale(-1, 1)
    }
    ctx.fillStyle = bridge ? '#915631' : '#fff5d8'
    ctx.fillRect(0, 0, 53, 512)
    ctx.fillStyle = bridge ? '#fcbd51' : '#af7443'
    ctx.fillRect(57, 0, 4, 512)
    ctx.fillStyle = '#fff4d3'
    ctx.fillRect(63, 0, 4, 512)
    if (!bridge) {
      ctx.beginPath()
      for (let y = 0; y <= 512; y += 2) ctx.lineTo(26 + 12 * Math.sin((y * Math.PI) / 64), y)
      ctx.lineWidth = 16
      ctx.strokeStyle = '#27646b'
      ctx.stroke()
      ctx.fillStyle = '#926c4e44'
      for (let i = 0; i < 52; i++) ctx.fillRect(0, i * 10, 53, 0.9)
      for (let i = 1; i < 6; i++) ctx.fillRect(i * 9, 0, 0.9, 512)
    } else {
      ctx.fillStyle = '#683f30'
      for (let y = 16; y < 512; y += 32) {
        ctx.beginPath()
        ctx.arc(31, y, 4, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.restore()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}
// Em um encontro oblíquo, a faixa lateral começa só depois que as duas pistas se separam.
function joint(road: Street, side: number, start: boolean) {
  const i = start ? road.i : road.j
  const forward = road.forward.clone().multiplyScalar(start ? 1 : -1)
  let distance = 0
  for (const other of links) {
    if (other === road || (other.i !== i && other.j !== i)) continue
    const v = other.forward.clone().multiplyScalar(other.i === i ? 1 : -1)
    const offset = v.dot(road.side) * side
    if (offset > 0) distance = Math.max(distance, (halfWidth * offset) / (1 - forward.dot(v)))
  }
  return distance
}
export function pavement(
  k: Kit,
  scene: Parent,
  trim: Parent,
  lots: Lots,
  texture: SurfaceTexture = pavingTexture,
) {
  const surfaces = [false, true].map((bridge) => {
    const map = texture(bridge ? 'bridge' : 'street')
    const mat = new T.MeshLambertMaterial({ map, side: T.DoubleSide })
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.muted = k.muted
      shader.fragmentShader =
        'uniform float muted;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          '#include <map_fragment>\n if(muted>.5){diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.21,.72,.07))*.82);}',
        )
    }
    const coords: number[] = [],
      uv: number[] = []
    for (const [index, road] of links.entries()) {
      if (road.bridge !== bridge) continue
      const { point, length } = road
      for (const side of [-1, 1]) {
        const start = joint(road, side, true),
          end = length - joint(road, side, false)
        const breaks = [
          0,
          plaza,
          length - plaza,
          length,
          ...[start, end].filter((d) => d > 0 && d < length),
        ].sort((a, b) => a - b)
        for (let j = 1; j < breaks.length; j++) {
          const s = breaks[j - 1],
            e = breaks[j]
          const edge = s < start || e > end ? 0.36 : 0.5
          const left = side < 0 ? -1 : 0,
            right = side > 0 ? 1 : 0
          for (const [d, x] of [
            [s, left],
            [e, left],
            [e, right],
            [s, left],
            [e, right],
            [s, right],
          ]) {
            const v = point(d, x * halfWidth, index * 0.00013)
            coords.push(v.x, v.y, v.z)
            uv.push(0.5 + x * edge, d / (2 * halfWidth))
          }
        }
      }
      const slab = group(trim, 0, 0, 0, 1, road.heading)
      slab.position.copy(point(length * 0.5, 0, -0.129))
      slab.rotation.order = 'YXZ'
      slab.rotation.x = Math.atan2(road.a.y - road.b.y, length - plaza * 2)
      k.box(
        slab,
        bridge ? '#894527' : '#b49069',
        0,
        0,
        0,
        halfWidth * 2,
        0.235,
        Math.hypot(length - plaza * 2, road.b.y - road.a.y) + 0.18,
      )
      const n = Math.ceil((length - plaza * 2) / 0.76)
      for (const side of [-1, 1]) {
        for (let h = 0; h < n; h++) {
          const len = (length - plaza * 2) / n
          const d = plaza + (h + 0.5) * len
          const place = point(d, side * (halfWidth + 0.055))
          if (clearance(place, road) < 0.27) continue
          const curb = group(trim, place.x, place.y, place.z, 1, road.heading)
          curb.rotation.order = 'YXZ'
          curb.rotation.x = slab.rotation.x
          k.box(
            curb,
            bridge ? '#a46231' : h % 3 ? '#ecd6a8' : '#fae7bc',
            0,
            -0.048,
            0,
            0.161,
            0.24,
            len - 0.009,
          )
          if (bridge) {
            const a = d - len * 0.5,
              b = d + len * 0.5
            for (const height of [0.42, 0.8])
              k.line(
                trim,
                height === 0.8 ? white : '#d8944f',
                point(a, side * (halfWidth + 0.055), height).toArray(),
                point(b, side * (halfWidth + 0.055), height).toArray(),
                0.046,
              )
            k.disc(curb, '#854723', 0, -0.58, 0, 0.085, 2.85)
            k.disc(curb, sun, 0, 0.878, 0, 0.117, 0.116)
            lots.mark(place, 0.135, 'guarda-corpo')
          }
        }
      }
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.computeVertexNormals()
    const mesh = new T.Mesh(geometry, mat)
    mesh.receiveShadow = true
    scene.add(mesh)
    return () => {
      geometry.dispose()
      mat.dispose()
      map.dispose()
    }
  })
  for (const loc of nodes) k.disc(trim, '#b47f54', loc.x, loc.y - 0.121, loc.z, plaza, 0.259, 1, 64)
  const pads = plazas(k, scene, texture('seals'))
  return {
    highlight: pads.highlight,
    update: pads.update,
    dispose() {
      pads.dispose()
      surfaces.forEach((dispose) => dispose())
    },
  }
}

// Pintura no plano da pista. O ponto de interação acompanha o centro do desenho.
export function floorArrow(k: Kit, parent: Parent, way: number) {
  const root = group(parent)
  const shape = new T.Shape()
  const path = [
    [0, 1.54],
    [-1.08, 0.16],
    [-0.49, 0.16],
    [-0.49, -0.99],
    [0.49, -0.99],
    [0.49, 0.16],
    [1.08, 0.16],
  ]
  path.forEach(([x, z], i) => (i ? shape.lineTo(x, z) : shape.moveTo(x, z)))
  shape.closePath()
  const geo = k.geometry('street-arrow', () => new T.ShapeGeometry(shape).rotateX(Math.PI / 2))
  const paint = new T.MeshBasicMaterial({ color: way ? '#ce187f' : '#0757d4', side: T.DoubleSide })
  const cream = new T.MeshBasicMaterial({ color: '#fffef3', side: T.DoubleSide })
  function layer(mat: T.MeshBasicMaterial, scale: number, y: number) {
    const arrow = new T.Mesh(geo, mat)
    arrow.scale.set(scale, 1, scale)
    arrow.position.y = y
    root.add(arrow)
  }
  layer(cream, 1.22, 0.025)
  layer(paint, 1, 0.034)
  for (let n = 0; n < 2; n++)
    k.box(root, way ? '#cf1f7d' : '#1657bd', 0, 0.024, -1.34 - 0.248 * n, 0.977, 0.012, 0.145)
  const anchor = new T.Vector3()
  const outline = [...path, [-0.49, -1.4], [0.49, -1.4]].map(
    ([x, z]) => new T.Vector3(x * 1.22, 0.028, z * 1.22),
  )
  function posAt(road: Street) {
    return road.point(arrowDistance(road))
  }
  return {
    root,
    anchor,
    outline,
    place(road: Street, hot: boolean) {
      if (!forks.includes(road.i)) return
      anchor.copy(posAt(road))
      root.position.copy(anchor)
      root.rotation.y = road.heading
      root.scale.set(hot ? 1.135 : 1, 1, 1)
      paint.color.set(way ? (hot ? '#fa188a' : '#c32074') : hot ? '#1287ff' : '#1157cb')
    },
    dispose() {
      paint.dispose()
      cream.dispose()
    },
  }
}
