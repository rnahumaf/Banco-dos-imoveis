// Um corpo rígido livre. Y aponta para cima. A menor dimensão útil da mesa mede
// 8,8 unidades. A mesma geometria serve às colisões, ao desenho e à leitura.
export type Vec = [number, number, number]
export type Quaternion = [number, number, number, number]
export type Sides = 4 | 6
export type Gesture = {
  aspect: number
  x: number
  z: number
  rotation: Quaternion
  velocity: Vec
  spin: Vec
}
export type Launch = { motion: Gesture; surface: number; orientation: number }
export type Frame = { p: Vec; q: Quaternion; hit: number }
export const hz = 120
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = ([x, y, z]: Vec, [u, v, w]: Vec): Vec => [y*w - z*v, z*u - x*w, x*v - y*u]
export const scale = ([x, y, z]: Vec, k: number): Vec => [x*k, y*k, z*k]
export const plus = ([x, y, z]: Vec, [u, v, w]: Vec): Vec => [x+u, y+v, z+w]
export const unit = (a: Vec) => scale(a, 1 / (Math.sqrt(dot(a, a)) || 1))

export function rotate([x, y, z, w]: Quaternion, [a, b, c]: Vec): Vec {
  const u = 2*(y*c - z*b), v = 2*(z*a - x*c), t = 2*(x*b - y*a)
  return [a + w*u + y*t - z*v, b + w*v + z*u - x*t, c + w*t + x*v - y*u]
}
export function normalize([x, y, z, w]: Quaternion): Quaternion {
  const k = 1 / Math.sqrt(x*x + y*y + z*z + w*w)
  return [x*k, y*k, z*k, w*k]
}
export function turn([x, y, z, w]: Quaternion, [a, b, c]: Vec, dt = 1): Quaternion {
  const h = dt / 2
  return normalize([x+h*(a*w+b*z-c*y), y+h*(b*w+c*x-a*z), z+h*(c*w+a*y-b*x), w-h*(a*x+b*y+c*z)])
}
export function tray(aspect: number) {
  return { x: 4.4 * Math.max(1, aspect / 1000), z: 4.4 * Math.max(1, 1000 / aspect) }
}
const axes: Vec[] = [[0,1,0],[0,0,1],[1,0,0],[-1,0,0],[0,0,-1],[0,-1,0]]
const corners: Vec[] = [[1,1,1],[-1,-1,1],[-1,1,-1],[1,-1,-1]]
export const geometry = {
  4: { points: corners.map(v => scale(v, .78)), up: corners.map(unit), radius: .065, inverseInertia: 3.55 },
  6: { points: corners.flatMap(v => [scale(v, .635), scale(v, -.635)]), up: axes, radius: .095, inverseInertia: 2.82 },
}

// As 24 orientações do cubo são equiprováveis antes de começar o gesto.
// A numeração de cada face é mantida durante toda a trajetória.
function cubeLabels(top: number, front: number) {
  const right = axes.findIndex(v => dot(v, cross(axes[top], axes[front])) === 1)
  return [top+1, front+1, right+1, 6-right, 6-front, 6-top]
}
const orientations = axes.flatMap((n, i) => axes.flatMap((m, j) => dot(n, m) ? [] : [cubeLabels(i, j)]))
export const labels = (sides: Sides, orientation = 0) => sides === 4 ? [1, 2, 3, 4] : orientations[orientation]
export function upper(q: Quaternion, sides: Sides) {
  let index = 0, height = -1
  geometry[sides].up.forEach((a, i) => {
    const h = rotate(q, a)[1]
    if (h > height) { height = h; index = i }
  })
  return { index, height }
}

export function isGesture(m: Gesture) {
  const valid = (n: number, min: number, max: number) => Number.isInteger(n) && min <= n && n <= max
  const vector = (v: number[], length: number, max: number) =>
    Array.isArray(v) && v.length === length && v.every(n => valid(n, -max, max))
  return !!m && typeof m === 'object' && Object.keys(m).length === 6 &&
    valid(m.aspect, 550, 1800) && valid(m.x, -1000, 1000) && valid(m.z, -1000, 1000) &&
    vector(m.rotation, 4, 10000) && Math.abs(m.rotation.reduce((a,b) => a + b*b, 0) - 1e8) < 40000 &&
    vector(m.velocity, 3, 2000) && valid(m.velocity[1], 150, 800) && vector(m.spin, 3, 4200) &&
    dot(m.spin, m.spin) >= 400**2 && dot(m.velocity, m.velocity) <= 2400**2
}

export function grip(sides: Sides, aspect: number, x: number, z: number, q: Quaternion): Frame {
  const half = tray(aspect)
  const margin = sides === 4 ? 1.43 : 1.22
  return { p: [x*(half.x - margin)/1000, 2.8, z*(half.z - margin)/1000], q, hit: 0 }
}

const walls: Vec[] = [[0,1,0], [1,0,0], [-1,0,0], [0,0,1], [0,0,-1]]
type Contact = { normal: Vec; arm: Vec; bounce: number; impulse: number; friction: Vec }
const dt = 1 / hz

// Passo fixo, massa unitária e inércia isotrópica para os dois sólidos regulares.
export function simulate(sides: Sides, launch: Launch, frames?: Frame[]) {
  return integrate(sides, launch.motion, frames, launch)
}

// Enquanto a resposta da sala viaja, só o voo livre é conhecido.
export function freeFlight(sides: Sides, motion: Gesture) {
  const frames: Frame[] = []
  integrate(sides, motion, frames)
  return frames
}

function integrate(sides: Sides, motion: Gesture, frames?: Frame[], launch?: Launch) {
  const surface = launch?.surface ?? 0
  const { points, radius, inverseInertia } = geometry[sides]
  const { p, q: initial } = grip(sides, motion.aspect, motion.x, motion.z, normalize(motion.rotation))
  const half = tray(motion.aspect)
  const limits = [0, half.x, half.x, half.z, half.z]
  let q = initial, v = scale(motion.velocity, .01), w = scale(motion.spin, .01)
  // Pequenas diferenças entre lançamentos são propriedades do feltro, nunca uma face sorteada.
  const elasticity = .31 + (surface & 255) * .0005
  const friction = .33 + (surface >>> 8 & 255) * .0006
  let stable = 0
  const speed = (r: Vec) => plus(v, cross(w, r))
  function impulse(r: Vec, j: Vec) {
    v = plus(v, j)
    w = plus(w, scale(cross(r, j), inverseInertia))
  }
  function mass(r: Vec, n: Vec) {
    const axis = cross(r, n)
    return 1 / (1 + inverseInertia * dot(axis, axis))
  }
  frames?.push({ p: [...p], q, hit: 0 })
  for (let step = 0; step < hz * 8; step++) {
    v[1] -= 35 * dt
    for (let i = 0; i < 3; i++) p[i] += v[i]*dt
    q = turn(q, w, dt)
    const vertices = points.map(point => rotate(q, point))
    const contacts: Contact[] = []
    let hit = 0
    for (let i = 0; i < walls.length; i++) {
      const normal = walls[i]
      const clearance = dot(p, normal) + limits[i] - radius
      if (clearance > 1.4) continue
      let depth = 0
      for (const point of vertices) {
        const distance = clearance + dot(point, normal)
        if (distance > .001) continue
        if (!launch) return
        depth = Math.max(depth, -distance)
        const arm = plus(point, scale(normal, -radius))
        const closing = -dot(speed(arm), normal)
        const bounce = closing > 1.3 ? closing * (i ? .57 : elasticity) : 0
        hit = Math.max(hit, closing)
        contacts.push({ normal, arm, bounce, impulse: 0, friction: [0,0,0] })
      }
      for (let k = 0; k < 3; k++) p[k] += depth * normal[k]
    }
    // Impulsos acumulados por vértice. A fricção transforma o deslize em rotação.
    const iterations = contacts.length >= 3 ? 10 : 5
    for (let pass = 0; pass < iterations; pass++) {
      for (const c of contacts) {
        const { normal, arm } = c
        const delta = (c.bounce - dot(speed(arm), normal)) * mass(arm, normal)
        const change = Math.max(-c.impulse, delta)
        c.impulse += change
        impulse(arm, scale(normal, change))
        const velocity = speed(arm)
        const tangent = plus(velocity, scale(normal, -dot(velocity, normal)))
        const trial = plus(c.friction, scale(tangent, -mass(arm, unit(tangent))))
        const limit = c.impulse * friction
        const next = dot(trial, trial) > limit*limit ? scale(unit(trial), limit) : trial
        impulse(arm, plus(next, scale(c.friction, -1)))
        c.friction = next
      }
    }
    const grounded = contacts.some(c => c.normal[1])
    w = scale(w, grounded ? .975 : .996)
    v = scale(v, grounded ? .986 : .999)
    frames?.push({ p: [...p], q, hit })
    if (grounded && dot(v,v) < .018 && dot(w,w) < .032) {
      const up = upper(q, sides)
      if (up.height > .999) {
        if (++stable === 10) return labels(sides, launch?.orientation)[up.index]
      } else if (step % 30 === 0) {
        // Um dado encostado na borda e apoiado só na aresta precisa se desprender.
        v = [-Math.sign(p[0])*2, 2.8, -Math.sign(p[2])*2]
        w = plus(w, [2, 1, -2])
      }
    } else stable = 0
  }
  return undefined
}
