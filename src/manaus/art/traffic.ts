import * as T from 'three'
import { glass, gold, ivory } from '../../world/architecture'
import { group, pos, type Kit, type Parent } from '../../world/model'
import { sculpture } from './geometry'
import { avenues } from './terrain'

// Rodas, faróis e janelas viajam na mesma geometria que a carroceria.
export function vehicle(k: Kit, bus: boolean) {
  const chassis = new T.Group()
  const { box, disc } = k
  const length = bus ? 1.16 : 0.73
  box(chassis, bus ? '#ffad22' : ivory, 0, 0.154, 0, 0.41, 0.19, length)
  box(chassis, glass, 0, 0.3, 0, 0.371, bus ? 0.26 : 0.16, bus ? 1.11 : 0.46)
  box(chassis, ivory, 0, bus ? 0.45 : 0.388, 0, 0.41, 0.043, bus ? 1.16 : 0.49)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      disc(chassis, '#2b343f', s * 0.192, 0.084, t * length * 0.29, 0.087, 0.058, 1, 8).rotation.z =
        Math.PI / 2
    }
    box(chassis, gold, s * 0.138, 0.163, length / 2, 0.078, 0.055, 0.027)
    if (bus) for (let i = -2; i <= 2; i++) box(chassis, ivory, s * 0.19, 0.33, i * 0.18, 0.019, 0.22, 0.024)
  }
  return sculpture(chassis)
}

export function traffic(k: Kit, parent: Parent) {
  const root = group(parent, 0, -0.024, 0)
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  const road = avenues.map(({ path }) => path)
  const models = [false, true].map((bus) => {
    const count = bus ? 5 : 24
    const batch = new T.InstancedMesh(vehicle(k, bus), material, count)
    const colors = ['#faf7ed', '#f86147', '#3eaff3', '#fbcb45', '#79c7bc']
    batch.frustumCulled = false
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    if (!bus) for (let i = 0; i < count; i++) batch.setColorAt(i, new T.Color(colors[i % colors.length]))
    root.add(batch)
    return batch
  })
  const center = pos(0, 0, 0),
    matrix = new T.Matrix4(),
    size = pos(1, 1, 1)
  return (seconds: number) => {
    for (const [j, model] of models.entries()) {
      for (let i = 0; i < model.count; i++) {
        const path = road[i % road.length],
          length = path.length - 1
        const sign = Math.floor(i / road.length) % 2 ? -1 : 1
        const progress = (0.21 + 0.618 * i + j * 0.43 + (seconds * (j ? 1.24 : 1.8)) / length) % 1
        const index = (sign === 1 ? progress : 1 - progress) * length
        const start = Math.min(Math.floor(index), length - 1)
        const a = path[start],
          b = path[start + 1]
        center.lerpVectors(a, b, index - start)
        const yaw = Math.atan2((b.x - a.x) * sign, (b.z - a.z) * sign)
        center.x += Math.cos(yaw) * 0.39
        center.z -= Math.sin(yaw) * 0.39
        const scale = Math.min(1, progress * length * 0.39, (1 - progress) * length * 0.39)
        matrix.makeRotationY(yaw).scale(size.setScalar(scale)).setPosition(center)
        model.setMatrixAt(i, matrix)
      }
      model.instanceMatrix.needsUpdate = true
    }
  }
}
