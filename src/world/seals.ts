import * as T from 'three'
import { places } from '../places'
import { colors, stars, type Room } from '../../shared/game'
import { drawStars } from './deeds'
import { nodes, facing, plaza, addresses } from './streets'
import type { Kit, Parent } from './model'

// Um único plano por praça. O desenho inteiro é impresso no mesmo atlas, sem discos sobrepostos.
const columns = 6
const rows = Math.ceil(places.length / columns)
const size = 336
export const padHeight = 0.018
export function sealTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = columns * size
  canvas.height = rows * size
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  for (const i of places.keys()) paint(map, i)
  return map
}
function paint(map: T.Texture, i: number, number = 0, rating = 0) {
  const { tint, symbol } = places[i]
  const ctx = (map.image as HTMLCanvasElement).getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.save()
  ctx.translate(((i % columns) + 0.5) * size, (Math.floor(i / columns) + 0.5) * size)
  ctx.scale(size / 384, size / 384)
  const disc = (r: number, color: string, y = 0) => {
    ctx.beginPath()
    ctx.arc(0, y, r, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  const ivory = '#fff4d3',
    ink = '#243343'
  disc(191, number ? colors[number - 1] : '#be844a')
  disc(number ? 178 : 185, ivory)
  disc(number ? 174 : 178, number ? colors[number - 1] : tint)
  disc(number ? 169 : 172, '#f5d6a0')
  disc(112, tint)
  disc(100, ivory)
  disc(95, tint)
  disc(84, '#ffedc1')
  function stamp(y: number, px: number) {
    ctx.font = '900 ' + px + 'px Arial, sans-serif'
    ctx.fillStyle = ink
    ctx.fillText(symbol, 0, y + px * 0.044)
  }
  stamp(0, 116)
  for (let n = 0; n < 4; n++) {
    if (number && n % 2 === 0) {
      ctx.save()
      if (n === 2) {
        ctx.translate(0, 280)
        ctx.rotate(Math.PI)
      }
      ctx.fillStyle = '#123745'
      ctx.beginPath()
      ctx.roundRect(-68, 115, 136, 49, 25)
      ctx.fill()
      ctx.save()
      ctx.translate(-43, -3)
      disc(21, ivory, 143)
      ctx.fillStyle = ink
      ctx.font = '900 32px Arial, sans-serif'
      ctx.fillText(String(number), 0, 145)
      ctx.restore()
      drawStars(ctx, rating, 19, 140, 14)
      ctx.restore()
    } else {
      disc(29, tint, 143)
      disc(23, ivory, 143)
      stamp(143, 34)
    }
    ctx.rotate(Math.PI * 0.25)
    for (const r of [124, 144, 164]) disc(5, tint, r)
    ctx.rotate(Math.PI * 0.25)
  }
  ctx.restore()
  map.needsUpdate = true
}
export function plazas(k: Kit, scene: Parent, map: T.Texture) {
  const geo = new T.CircleGeometry(plaza - 0.008, 64).rotateX(-Math.PI / 2)
  const offsets = new Float32Array(nodes.length * 2)
  const mat = new T.MeshLambertMaterial({ map })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.muted = k.muted
    shader.vertexShader =
      'attribute vec2 originUV;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
    vMapUv=originUV+(.5+(vMapUv-.5)*.986)/vec2(${columns}.0,${rows}.0);`,
      )
    shader.fragmentShader =
      'uniform float muted;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        '#include <map_fragment>\nif(muted>.5)diffuseColor.rgb=vec3(.04+.58*dot(diffuseColor.rgb,vec3(.21,.72,.07)));',
      )
  }
  const mesh = new T.InstancedMesh(geo, mat, nodes.length)
  const color = new T.Color()
  const states = new Uint8Array(nodes.length)
  for (const [i, loc] of nodes.entries()) {
    offsets[2 * i] = (i % columns) / columns
    offsets[2 * i + 1] = 1 - (Math.floor(i / columns) + 1) / rows
    const matrix = new T.Matrix4().makeRotationY(facing[i] + Math.PI)
    matrix.setPosition(loc.x, loc.y + padHeight, loc.z)
    mesh.setMatrixAt(i, matrix)
    mesh.setColorAt(i, color)
  }
  geo.setAttribute('originUV', new T.InstancedBufferAttribute(offsets, 2))
  mesh.receiveShadow = true
  scene.add(mesh)
  return {
    update(g: Room) {
      for (const [i, loc] of nodes.entries()) {
        const lot = g.lots[i]
        const owner = lot && g.players.find((p) => p.id === lot.owner)
        const number = owner ? owner.color + 1 : 0
        const state = number * 4 + stars(lot)
        if (states[i] === state) continue
        states[i] = state
        paint(map, i, number, stars(lot))
        const matrix = new T.Matrix4().makeRotationY(number ? addresses[i].yaw : facing[i] + Math.PI)
        matrix.setPosition(loc.x, loc.y + padHeight, loc.z)
        mesh.setMatrixAt(i, matrix)
        mesh.instanceMatrix.needsUpdate = true
      }
    },
    highlight(colors: (string | null)[] | null) {
      for (const [i] of nodes.entries()) {
        const tint = colors?.[i]
        mesh.setColorAt(i, tint ? color.set(tint).multiplyScalar(1.9).addScalar(0.08) : color.set('#fff'))
      }
      mesh.instanceColor!.needsUpdate = true
    },
    dispose() {
      mesh.dispose()
      mat.dispose()
      map.dispose()
      geo.dispose()
    },
  }
}
