import {
  cross, dot, geometry, labels, normalize, plus, rotate, scale, tray, unit,
  type Frame, type Quaternion, type Sides, type Vec,
} from '../../shared/die'
import { sides, type Roll } from '../../shared/specials'

export const dieTheme = (kind: Roll) => kind === 'special' ? 'symbol' :
  kind === 'gain' || kind === 'loss' ? 'money' : 'brick'

type Pen = CanvasRenderingContext2D
type Point = [number, number]
type Facet = { normal: Vec; corners: number[] }
const eye: Vec = unit([0, 1, .22])
const light: Vec = unit([-.47, 1, -.54])
const vertical: Vec = [0, -eye[2], eye[1]]
const project = (p: Vec): Point => [p[0], dot(vertical, p)]
export const resting = normalize([.23, -.14, -.24, 1])
export const initialPose = (n: Sides): Quaternion => n === 4 ? normalize([.18, -.34, .12, 1]) : resting

// Malha convexa. Vértices, normais e raios das arestas vêm do modelo de colisão.
function facets(n: Sides): Facet[] {
  const { points, up } = geometry[n]
  return up.map(axis => {
    const normal = n === 4 ? scale(axis, -1) : axis
    const u = unit(cross(normal, Math.abs(normal[1]) < .9 ? [0,1,0] : [0,0,1]))
    const v = cross(normal, u)
    const angle = (a: Vec) => Math.atan2(dot(a, v), dot(a, u))
    const corners = points.map((_, i) => i).filter(i => dot(points[i], normal) > 0)
      .sort((a, b) => angle(points[a]) - angle(points[b]))
    return { normal, corners }
  })
}
const mesh = { 4: facets(4), 6: facets(6) }
const pips = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]]
function polygon(ctx: Pen, points: Point[]) {
  ctx.beginPath()
  for (const [x,y] of points) ctx.lineTo(x,y)
  ctx.closePath()
}
function circle(ctx: Pen, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 2*Math.PI)
}
function symbol(ctx: Pen, face: number) {
  ctx.lineWidth = .105
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#452074'
  ctx.fillStyle = '#452074'
  if (face === 1) {
    ctx.beginPath()
    ctx.roundRect(-.3, -.24, .42, .59, .07)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(-.13,-.4)
    ctx.lineTo(.29,-.4)
    ctx.lineTo(.29,.16)
    ctx.stroke()
  } else if (face === 2) {
    // Uma seta curva continua distinta da reta mesmo de cabeça para baixo.
    ctx.lineWidth = .125
    ctx.beginPath()
    ctx.moveTo(-.14, -.38)
    ctx.lineTo(-.42, -.1)
    ctx.lineTo(-.14, .18)
    ctx.moveTo(-.42, -.1)
    ctx.lineTo(.14, -.1)
    ctx.bezierCurveTo(.52, -.1, .52, .38, .14, .38)
    ctx.lineTo(.02, .38)
    ctx.stroke()
  } else if (face === 3) {
    ctx.lineWidth = .16
    ctx.beginPath()
    ctx.moveTo(0, .4)
    ctx.lineTo(0, -.4)
    ctx.moveTo(-.32, 0)
    ctx.lineTo(0, -.4)
    ctx.lineTo(.32, 0)
    ctx.stroke()
  } else {
    circle(ctx, 0, 0, .4)
    ctx.stroke()
    ctx.beginPath()
    if (face === 6) {
      ctx.moveTo(-.28,-.28)
      ctx.lineTo(.28,.28)
    } else {
      ctx.moveTo(-.21,0)
      ctx.lineTo(.21,0)
      if (face === 4) {
        ctx.moveTo(0,-.21)
        ctx.lineTo(0,.21)
      }
    }
    ctx.stroke()
  }
}

// Base ortográfica da própria face. Cada marca é presa à malha, inclusive nas quinas do D4.
function plane(ctx: Pen, center: Vec, right: Vec, down: Vec) {
  const [x,y] = project(center)
  ctx.transform(...project(right), ...project(down), x, y)
}
// Cada fileira de tijolos gira com a face. O recorte usa a própria malha do dado.
function brickwork(ctx: Pen, face: Facet, verts: Vec[], normal: Vec) {
  const [a, b] = face.corners.map(i => verts[i])
  const right = unit(plus(b, scale(a, -1)))
  ctx.save()
  polygon(ctx, face.corners.map(i => project(verts[i])))
  ctx.clip()
  plane(ctx, scale(normal, dot(normal, a)), right, cross(right, normal))
  for (let row = -4; row < 4; row++) {
    for (let col = -3; col < 3; col++) {
      const x = .78*col + (row%2)*.39 - .22, y = .42*row - .24
      ctx.fillStyle = (row+col)%3 ? '#fff4b616' : '#5a10072e'
      ctx.fillRect(x, y, .78, .42)
      ctx.strokeStyle = '#ffd6a187'
      ctx.lineWidth = .024
      ctx.strokeRect(x, y, .78, .42)
    }
  }
  ctx.restore()
}

function ink(ctx: Pen, n: Sides, face: Facet, verts: Vec[], normal: Vec, values: number[], index: number, theme: ReturnType<typeof dieTheme>) {
  if (theme === 'brick') brickwork(ctx, face, verts, normal)
  if (n === 4) {
    ctx.fillStyle = '#fff7d1'
    ctx.font = '.47px "Lilita One", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const center = scale(normal, dot(verts[face.corners[0]], normal))
    for (const i of face.corners) {
      const down = unit(plus(center, scale(verts[i], -1)))
      ctx.save()
      plane(ctx, plus(verts[i], scale(down, .52)), cross(normal, down), down)
      ctx.strokeStyle = '#772c15'
      ctx.lineWidth = .057
      ctx.strokeText(String(i+1), 0, .025)
      ctx.fillText(String(i+1), 0, .025)
      ctx.restore()
    }
    return
  }
  const [a, b] = face.corners.map(i => verts[i])
  const right = unit(plus(b, scale(a, -1)))
  ctx.save()
  plane(ctx, scale(normal, dot(normal, a)), right, cross(right, normal))
  if (theme === 'money') {
    ctx.strokeStyle = '#ffeb91ad'
    ctx.lineWidth = .023
    ctx.beginPath()
    ctx.roundRect(-.595,-.595,1.19,1.19,.12)
    ctx.stroke()
  }
  if (theme === 'symbol') symbol(ctx, values[index])
  else for (const p of pips[values[index] - 1]) {
    const x = (p % 3 - 1) * .41, y = (Math.floor(p / 3) - 1) * .41
    circle(ctx, x, y+.018, .126)
    ctx.fillStyle = theme === 'money' ? '#00452b' : '#692112'
    ctx.fill()
    circle(ctx, x, y, .124)
    const inset = ctx.createLinearGradient(x, y - .12, x, y + .12)
    inset.addColorStop(0, theme === 'money' ? '#fff9b3' : '#ffffff')
    inset.addColorStop(1, theme === 'money' ? '#ffbd36' : '#ffe3ae')
    ctx.fillStyle = inset
    ctx.fill()
  }
  ctx.restore()
}

function shadow(ctx: Pen, height: number, width: number) {
  ctx.save()
  ctx.translate(height * .26, height * .24)
  ctx.scale(width + height * .22, width * .81 + height * .18)
  const g = ctx.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0, 'rgba(2,17,20,' + .7/(height*.65+1) + ')')
  g.addColorStop(1, 'rgba(2,17,20,0)')
  ctx.fillStyle = g
  ctx.fillRect(-1,-1,2,2)
  ctx.restore()
}

// Rasterização das faces visíveis em Canvas para usar o mesmo modelo em aparelhos sem WebGL.
export function drawDie(canvas: HTMLCanvasElement, kind: Roll, frame: Frame, orientation: number, aspect?: number) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const n = sides(kind)
  const { points, radius } = geometry[n]
  const { p, q } = frame
  const values = labels(n, orientation)
  const theme = dieTheme(kind)
  const width = canvas.width, height = canvas.height
  const size = aspect ? Math.min(width / (2 * tray(aspect).x), height / (2 * tray(aspect).z))
    : Math.min(width, height) / (n === 4 ? 3.02 : 2.5)
  ctx.setTransform(1,0,0,1,0,0)
  ctx.clearRect(0,0,width,height)
  ctx.translate(width/2, height/2)
  ctx.scale(size,size)
  ctx.translate(p[0], p[2]*eye[1])
  shadow(ctx, p[1], n === 4 ? 1.43 : 1.24)
  if (aspect) ctx.translate(0, -eye[2]*(p[1] - 1.2))
  const verts = points.map(point => rotate(q, point))
  const faces = mesh[n].map((face,i) => {
    const normal = rotate(q, face.normal)
    return { face, i, normal, depth: dot(normal, eye) }
  }).filter(f => f.depth > 0).sort((a,b) => a.depth-b.depth)
  ctx.lineJoin = 'round'
  for (const { face, i, normal, depth } of faces) {
    const outline = face.corners.map(k => project(verts[k]))
    const luminance = Math.max(0, dot(normal, light))
    const shine = Math.max(0, dot(normal, unit(plus(light, eye)))) ** 18
    const hue = theme === 'symbol' ? 270 : theme === 'brick' ? 14 : 147
    const lit = theme === 'symbol' ? 58 + 26*luminance : (theme === 'brick' ? 29 : 19) + 24*luminance
    const color = (extra: number) => 'hsl(' + hue + ', ' + (theme === 'symbol' ? 96 : 78) + '%, ' + Math.min(97, lit+extra) + '%)'
    polygon(ctx, outline)
    ctx.lineWidth = 2*radius
    ctx.strokeStyle = color(-12)
    ctx.stroke()
    ctx.lineWidth = 1.55*radius
    ctx.strokeStyle = color(4 + 12*shine)
    ctx.stroke()
    const enamel = ctx.createLinearGradient(-.6,-.86,.45,.86)
    enamel.addColorStop(0, color(14 + 24*shine))
    enamel.addColorStop(.42, color(4 + 10*shine))
    enamel.addColorStop(1, color(-6))
    ctx.fillStyle = enamel
    ctx.fill()
    ctx.lineWidth = .014
    ctx.strokeStyle = '#fffbe675'
    ctx.stroke()
    if (depth > .04) ink(ctx, n, face, verts, normal, values, i, theme)
  }
}
