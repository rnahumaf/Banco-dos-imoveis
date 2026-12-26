import * as T from 'three'
import { kit } from '../../world/model'
import { sculpture } from '../art/geometry'

/** Uma malha por peça móvel. A geometria e as cores ficam compartilhadas entre cópias. */
export function models() {
  const k = kit()
  const paint = new T.MeshLambertMaterial({ vertexColors: true })
  function piece(name: string, draw: (g: T.Group) => void) {
    const geometry = k.geometry(name, () => {
      const root = new T.Group()
      draw(root)
      return sculpture(root)
    })
    const mesh = new T.Mesh(geometry, paint)
    mesh.receiveShadow = true
    return mesh
  }
  return {
    k,
    piece,
    dispose() {
      paint.dispose()
      k.dispose()
    },
  }
}
export type Models = ReturnType<typeof models>
