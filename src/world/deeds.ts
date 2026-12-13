import * as T from 'three'
import { money, type Room } from '../../shared/game'
import { deed, type Deed } from '../ownership'
import { group, sun, deep, type Kit, type Parent } from './model'
import { addresses } from './streets'

export function drawStars(ctx: CanvasRenderingContext2D, stars: number, x: number, y: number, r: number) {
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineWidth = r * 0.12
  for (let j = 0; j < 3; j++) {
    ctx.beginPath()
    for (let p = 0; p < 10; p++) {
      const angle = (p * Math.PI) / 5,
        d = p % 2 ? r * 0.5 : r
      ctx.lineTo(x + (j - 1) * r * 2.22 + Math.sin(angle) * d, y - Math.cos(angle) * d)
    }
    ctx.closePath()
    ctx.fillStyle = j < stars ? '#ffcb29' : '#285064'
    ctx.strokeStyle = j < stars ? '#fff29a' : '#96b5bf'
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()
}

// A frente e o verso leem a mesma pintura, ambos com o texto na direção certa.
function paint(map: T.CanvasTexture, info: Deed) {
  const canvas = map.image as HTMLCanvasElement
  const ctx = canvas.getContext('2d')!
  const { color, number, name, stars, status, amount } = info
  ctx.fillStyle = '#fff8de'
  ctx.fillRect(0, 0, 512, 320)
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 512, 99)
  ctx.fillStyle = 'rgba(0,0,0,.35)'
  ctx.fillRect(0, 0, 512, 99)
  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.font = '900 69px Arial, sans-serif'
  ctx.fillText(status.toLocaleUpperCase('pt-BR'), 256, 54, 468)
  ctx.fillStyle = '#123745'
  ctx.fillRect(0, 212, 512, 108)
  ctx.beginPath()
  ctx.arc(65, 155, 43, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 61px Arial, sans-serif'
  ctx.fillText(String(number), 65, 159)
  ctx.fillStyle = '#123745'
  ctx.font = '900 74px Arial, sans-serif'
  const letters = Array.from(name)
  while (letters.length > 1 && ctx.measureText(letters.join('') + '…').width > 510) letters.pop()
  ctx.fillText(
    letters.join('').trimEnd() + (letters.length < Array.from(name).length ? '…' : ''),
    302,
    162,
    353,
  )
  drawStars(ctx, stars, 142, 266, 39)
  ctx.fillStyle = '#fff8dc'
  ctx.font = 'bold 56px Arial, sans-serif'
  ctx.fillText(money(amount), 386, 270, 207)
  map.needsUpdate = true
}

function sign(k: Kit, root: Parent, i: number) {
  const { pos, yaw } = addresses[i]
  const site = group(root, pos.x, pos.y, pos.z, 1, yaw)
  const trim = new T.MeshLambertMaterial()
  const ring = k.ring(site, deep, 0, 0.13, 0, 1.365, 0.064)
  ring.material = trim
  const frame = group(site, 0, 0.13, -0.55)
  const post = k.box(frame, deep, -1.11, 1.8, 0, 0.13, 3.68, 0.136)
  k.bulb(frame, sun, -1.11, 3.73, 0, 0.112)
  k.box(frame, deep, 0.01, 3.59, 0, 2.4, 0.103, 0.112)
  for (const x of [-0.62, 0.74]) k.disc(frame, sun, x, 3.47, 0, 0.033, 0.21)
  const plaque = group(frame, 0.08, 2.78, 0)
  const backing = k.box(plaque, deep, 0, 0, 0, 2.15, 1.386, 0.11)
  backing.userData.tile = i
  backing.material = post.material = trim
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 320
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const face = new T.MeshBasicMaterial({ map })
  const geo = k.geometry('placa', () => new T.PlaneGeometry(2.04, 1.275))
  for (const side of [-1, 1]) {
    const surface = new T.Mesh(geo, face)
    surface.position.z = side * 0.066
    surface.rotation.y = side === 1 ? 0 : Math.PI
    plaque.add(surface)
  }
  const barrier = group(site, 0, 0.13, 1.06)
  for (const x of [-0.39, 0.39]) k.box(barrier, deep, x, 0.38, 0, 0.08, 0.76, 0.08)
  const rails = [0.35, 0.69].map((y) => {
    const rail = group(barrier, 0, y, 0.054)
    k.box(rail, '#fffbe7', 0, 0, 0, 1.17, 0.22, 0.055)
    for (const j of [-1, 0, 1])
      k.box(rail, '#e24927', 0.365 * j, 0, 0.032, 0.163, 0.22, 0.012).rotation.z = -0.47
    return rail
  })
  let cache = ''
  return {
    site,
    backing,
    refresh(info: Deed, damage = 0) {
      const key = JSON.stringify(info)
      if (cache !== key) {
        trim.color.set(info.color)
        paint(map, info)
        cache = key
      }
      barrier.visible = !!damage
      rails[1].visible = damage === 2
    },
    dispose() {
      site.removeFromParent()
      map.dispose()
      face.dispose()
      trim.dispose()
    },
  }
}

export function signsFor(k: Kit, scene: Parent) {
  const root = group(scene)
  const signs = new Map<number, ReturnType<typeof sign>>()
  const center = new T.Vector3()
  const ray = new T.Raycaster()
  return {
    pick(camera: T.Camera, x: number, y: number): number | undefined {
      if (!root.visible) return
      ray.setFromCamera(new T.Vector2(x, y), camera)
      const plates = [...signs.values()].filter((s) => s.site.visible).map((s) => s.backing)
      return ray.intersectObjects(plates, false)[0]?.object.userData.tile
    },
    update(g: Room) {
      for (const [i, marker] of signs) {
        if (!g.lots[i]) {
          marker.dispose()
          signs.delete(i)
        }
      }
      for (const i of Object.keys(g.lots).map(Number)) {
        const info = deed(g, i)
        if (!info) continue
        if (!signs.has(i)) signs.set(i, sign(k, root, i))
        signs.get(i)!.refresh(info, g.lots[i].damage)
      }
    },
    draw(camera: T.Camera, near: number, aerial: boolean) {
      root.visible = !aerial
      if (aerial) return
      for (const { site } of signs.values()) {
        center.copy(site.position).y += 1.67
        center.applyMatrix4(camera.matrixWorldInverse)
        // A placa também sai do caminho se passar entre a câmera e o personagem.
        site.visible =
          -center.z < 29 && !(near > 0 && -center.z < near && Math.hypot(center.x, center.y * 0.7) < 2.45)
      }
    },
    dispose() {
      for (const marker of signs.values()) marker.dispose()
    },
  }
}
