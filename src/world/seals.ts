import * as T from 'three'
import { places } from '../places'
import { colors, board, money, stars, type Room } from '../../shared/game'
import { drawStars } from './deeds'
import { nodes, plaza, streetYaw } from './streets'
import type { Kit, Parent } from './model'

// Um único plano por praça. O desenho inteiro é impresso no mesmo atlas, sem discos sobrepostos.
const columns = 6
const rows = Math.ceil(places.length / columns)
const size = 512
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
  const ivory = '#fff3ce',
    tile = board[i]
  disc(192, number ? colors[number - 1] : tint)
  disc(184, '#eee3c2')
  // A parte transparente recebe a cor da praça no shader. Caminhar não reenvia o atlas inteiro.
  ctx.globalCompositeOperation = 'destination-out'
  disc(180, '#ffffff')
  ctx.globalCompositeOperation = 'source-over'
  const caption = (text: string, y: number, px: number, max: number, fill = ivory) => {
    ctx.fillStyle = fill
    ctx.font = '900 ' + px + 'px Arial, sans-serif'
    ctx.fillText(text.toLocaleUpperCase('pt-BR'), 0, y, max)
  }
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(139 * side, 0)
    disc(29, tint)
    disc(22, ivory)
    caption(symbol, 2, 31, 40, '#163637')
    ctx.restore()
  }
  const price = tile.price && !number ? '  ·  ' + money(tile.price) : ''
  caption('Casa ' + (i + 1) + price, 62, 18, 133)
  caption(tile.name, 84, 13, 130, '#dcf6e4')
  if (number) {
    ctx.fillStyle = '#163d43'
    ctx.beginPath()
    ctx.roundRect(-71, -122, 142, 53, 25)
    ctx.fill()
    ctx.save()
    ctx.translate(-46, -95)
    disc(19, colors[number - 1])
    caption(String(number), 1, 26, 36)
    ctx.restore()
    drawStars(ctx, rating, 18, -95, 14)
  } else {
    for (const y of [-87, -109]) {
      ctx.beginPath()
      ctx.moveTo(-31, y)
      ctx.lineTo(0, y - 17)
      ctx.lineTo(31, y)
      ctx.lineWidth = 8
      ctx.strokeStyle = '#caebdb'
      ctx.stroke()
    }
  }
  ctx.restore()
  map.needsUpdate = true
}
export function plazas(k: Kit, scene: Parent, map: T.Texture) {
  const geo = new T.CircleGeometry(plaza - 0.008, 64).rotateX(-Math.PI / 2)
  const offsets = new Float32Array(nodes.length * 2)
  const floors = new T.InstancedBufferAttribute(new Float32Array(nodes.length * 3), 3)
  const muted = new T.Color('#586f80'),
    open = new T.Color('#186875'),
    here = new T.Color('#137557')
  const mat = new T.MeshLambertMaterial({ map })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.muted = k.muted
    shader.vertexShader =
      'attribute vec2 originUV; attribute vec3 floorTint; varying vec3 vFloor;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
    vFloor=floorTint;
    vMapUv=originUV+(.5+(vMapUv-.5)*.986)/vec2(${columns}.0,${rows}.0);`,
      )
    shader.fragmentShader =
      'uniform float muted; varying vec3 vFloor;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         diffuseColor.rgb=mix(vFloor,diffuseColor.rgb,diffuseColor.a);
         diffuseColor.a=1.;
         if(muted>.5)diffuseColor.rgb=vec3(.04+.58*dot(diffuseColor.rgb,vec3(.21,.72,.07)));`,
      )
  }
  const mesh = new T.InstancedMesh(geo, mat, nodes.length)
  const color = new T.Color()
  const states = new Uint8Array(nodes.length)
  for (const [i, loc] of nodes.entries()) {
    offsets[2 * i] = (i % columns) / columns
    offsets[2 * i + 1] = 1 - (Math.floor(i / columns) + 1) / rows
    const matrix = new T.Matrix4().makeRotationY(streetYaw(i))
    matrix.setPosition(loc.x, loc.y + padHeight, loc.z)
    mesh.setMatrixAt(i, matrix)
    mesh.setColorAt(i, color)
    floors.setXYZ(i, muted.r, muted.g, muted.b)
  }
  geo.setAttribute('originUV', new T.InstancedBufferAttribute(offsets, 2))
  geo.setAttribute('floorTint', floors)
  mesh.receiveShadow = true
  scene.add(mesh)
  return {
    update(g: Room) {
      for (const i of nodes.keys()) {
        const lot = g.lots[i]
        const owner = lot && g.players.find((p) => p.id === lot.owner)
        const number = owner ? owner.color + 1 : 0
        const tint = g.players[g.turn].pos === i ? here : g.walk?.tiles.includes(i) ? open : muted
        floors.setXYZ(i, tint.r, tint.g, tint.b)
        const state = number * 4 + stars(lot)
        if (states[i] === state) continue
        states[i] = state
        paint(map, i, number, stars(lot))
      }
      floors.needsUpdate = true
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
