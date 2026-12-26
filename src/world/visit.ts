import * as T from 'three'
import { avatarOf, type Player } from '../../shared/game'
import type { Inside } from '../../shared/venues'
import { character } from './characters'
import { resident } from './frontage'
import { interior } from './interiors'
import { kit } from './model'

// O painel ocupa a parte de baixo ou a lateral direita. A cena continua atrás
// dele, mas o eixo da câmera passa pelo centro do espaço que sobrou.
export function frameVisit(canvas: DOMRectReadOnly, panel?: DOMRectReadOnly, title?: DOMRectReadOnly) {
  const { width, height } = canvas
  const side = panel && panel.left - canvas.left > width * 0.35 && canvas.right - panel.right < width * 0.15
  const w = Math.max(1, side ? panel.left - canvas.left : width)
  const available = Math.max(1, panel && !side ? panel.top - canvas.top : height)
  // Os refletores ficam no quinto superior da cena. Mantenha a faixa livre
  // mesmo quando o título ocupa duas linhas ou o painel cresce.
  const top = title ? Math.max(0, title.bottom - canvas.top + 12 - available * 0.18) : 0
  const h = Math.max(1, available - top * 0.6)
  return { w, h, top, distance: Math.max(1, (0.9 * h) / w) }
}

export function visit(canvas: HTMLCanvasElement, tile: number, player: Player) {
  const k = kit()
  const scene = new T.Scene()
  scene.background = new T.Color('#714232')
  const camera = new T.PerspectiveCamera(38, 1, 0.1, 90)
  const key = new T.DirectionalLight('#ffe6c4', 1.7)
  key.position.set(-4, 6, 3)
  scene.add(key, new T.HemisphereLight('#ffedd6', '#f6cfb3', 1.84))
  const room = interior(k, scene, tile)
  const host = resident(k, scene, tile)
  const species = avatarOf(player)
  const guest = character(k, scene, species, player.color)
  host.body.position.copy(room.host)
  host.body.rotation.y = -0.66
  guest.outer.position.copy(room.visitor)
  const main = canvas.closest('main')
  let panel: HTMLElement | null = null
  const title = main?.querySelector<HTMLElement>('.venue-title')
  let distance = 1
  function resize() {
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const area = frameVisit(rect, panel?.getBoundingClientRect(), title?.getBoundingClientRect())
    distance = area.distance
    camera.setViewOffset(area.w, area.h, 0, -area.top, rect.width, rect.height)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  if (title) observer.observe(title)
  resize()
  let last = ''
  let elapsed = 0,
    reaction = 0
  return {
    tile,
    species,
    color: player.color,
    get active() {
      return reaction < 0.76 || elapsed < 0.7
    },
    update(inside: Inside) {
      const key = inside.variant + '/' + inside.picks.join(',')
      if (key === last) return
      last = key
      room.update(inside)
      reaction = 0
    },
    draw(renderer: T.WebGLRenderer, dt: number, time: number, reduced: boolean) {
      const next = main?.querySelector<HTMLElement>('[data-venue-panel]') ?? null
      if (panel !== next) {
        if (panel) observer.unobserve(panel)
        panel = next
        if (panel) observer.observe(panel)
        resize()
      }
      elapsed = reduced ? 1 : elapsed + dt
      reaction = reduced ? 1 : reaction + dt
      const arrive = 1 - T.MathUtils.smoothstep(elapsed, 0, 0.7)
      camera.position.copy(room.target).lerp(room.camera, distance * (1 + 0.087 * arrive))
      camera.lookAt(room.target)
      const progress = Math.min(1, reaction / 0.76)
      host.head.rotation.set(
        Math.sin(progress * Math.PI * 2) * Math.sin(progress * Math.PI) * 0.16,
        -0.19 + (reduced ? 0 : 0.06 * Math.sin(time * 1.8)),
        0,
      )
      guest.pose({
        dt,
        time,
        reduced,
        yaw: 0.82,
        gesture: elapsed < 0.76 ? 'wave' : 'nod',
        progress,
      })
      renderer.clear()
      renderer.render(scene, camera)
    },
    dispose() {
      observer.disconnect()
      room.dispose()
      k.dispose()
    },
  }
}
