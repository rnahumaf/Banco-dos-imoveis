import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { group, deep, rose, tau, type Kit } from './model'
export function diceOverlay(k: Kit) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-6, 6, 5, -5, 0.1, 40)
  camera.position.set(0, 0, 15)
  const light = new T.DirectionalLight('#fff7ee', 2.48)
  light.position.set(-5, 8, 6)
  scene.add(light, new T.HemisphereLight('#ffffff', '#bfb7b2', 2.15))
  const faces = [
    [0, 0],
    [0, Math.PI / 2],
    [Math.PI / 2, 0],
    [-Math.PI / 2, 0],
    [0, -Math.PI / 2],
    [0, Math.PI],
  ]
  const dice = [0, 1].map(() => {
    const cube = group(scene)
    k.part(
      cube,
      k.geometry('dice', () => new RoundedBoxGeometry(2, 2, 2, 4, 0.28)),
      '#fff9e2',
      0,
      0,
      0,
    )
    faces.forEach(([x, y], i) => {
      const face = group(cube)
      face.rotation.set(x, y, 0)
      const points = [
        [0, 0],
        [-1, -1],
        [1, 1],
        [-1, 1],
        [1, -1],
        [-1, 0],
        [1, 0],
      ]
      const n = i + 1
      points.forEach(([a, b], j) => {
        if (j === 0 ? n % 2 === 1 : j <= n - (n % 2))
          k.disc(
            face,
            n === 1 ? rose : deep,
            a * 0.485,
            b * 0.485,
            1.002,
            n === 1 ? 0.235 : 0.148,
            0.02,
          ).rotation.x = Math.PI / 2
      })
    })
    return k.batch(cube, false)
  })
  return {
    draw(renderer: T.WebGLRenderer, values: number[], t: number, x: number, y: number, w: number, h: number) {
      const rot = Math.pow(Math.max(0, 1 - t * 1.62), 2)
      const bounce = Math.abs(Math.sin(t * 3 * Math.PI)) * rot * 3.3
      dice.forEach((cube, i) => {
        cube.visible = i < values.length
        if (!cube.visible) return
        const sign = i ? 1 : -1,
          [x, y] = faces[values[i] - 1]
        cube.rotation.set(
          -x + 0.22 + rot * tau * 1.623,
          -y - sign * 0.27 + rot * tau * 2.141,
          sign * 0.11 + sign * rot * tau,
          'ZXY',
        )
        cube.scale.setScalar(Math.max(0.01, Math.min(1, t * 8, (1 - t) * 7)))
        cube.updateMatrix()
        const m = cube.matrix.elements
        // Extensão projetada do cubo, inclusive quando uma quina aponta para o outro dado.
        const side = Math.abs(m[0]) + Math.abs(m[4]) + Math.abs(m[8]) + 0.085
        cube.position.set(
          values.length === 1 ? 0 : sign * Math.max(side, 1.46 + rot * 1.16),
          bounce - rot * 2.5,
          0,
        )
      })
      const size = Math.min(400, w * 0.87, h * 0.66)
      renderer.clearDepth()
      renderer.setViewport(x + w * 0.5 - size * 0.5, y + h * 0.5 - size * 0.5, size, size)
      renderer.render(scene, camera)
    },
  }
}
