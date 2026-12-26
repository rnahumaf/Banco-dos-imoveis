import * as T from 'three'
import type { Kit, Parent } from './model'

export type Breeze = ReturnType<typeof breeze>

export function breeze(k: Kit, scene: Parent) {
  const vertices: number[] = [],
    colors: number[] = [],
    pins: number[] = [],
    weights: number[] = []
  const geometry = new T.BufferGeometry()
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.clock = k.clock
    shader.uniforms.clearDistance = k.clearDistance
    shader.uniforms.muted = k.muted
    // No giro da câmera, cada bandeirinha recolhe junto ao fio antes de
    // encobrir o visitante. Os nove vértices usam a mesma distância ao nó.
    shader.vertexShader =
      'uniform float clock, clearDistance; attribute float freeEdge; attribute vec3 pin;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float phase = dot(position.xz, vec2(.82, -.53)) - clock * 2.36;
         float swing = (.28 + sin(phase) * .32 + sin(phase * 2.21 + freeEdge) * .11) * freeEdge;
         transformed.xz += vec2(.29, -.22) * swing;
         transformed.y += .16 * swing * swing;
         float depthToPin = -(modelViewMatrix * vec4(pin, 1.)).z;
         float border = clamp(clearDistance, 2.8, 4.);
         transformed = mix(pin, transformed, smoothstep(border * .55, border, depthToPin));`,
      )
    shader.fragmentShader =
      'uniform float muted;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.21), muted);`,
      )
  }
  return {
    // Guarda as coordenadas antes de juntar os postes, sem reter referências aos grupos.
    flag(parent: Parent, color: string, x: number, y: number, z: number) {
      parent.updateWorldMatrix(true, false)
      const point = new T.Vector3(),
        pin = new T.Vector3(x, y, z).applyMatrix4(parent.matrixWorld),
        paint = new T.Color(color)
      function add(u: number, v: number, shade: number) {
        point.set(x + u, y - v * 0.44, z + 0.021 * Math.sin(v * Math.PI)).applyMatrix4(parent.matrixWorld)
        vertices.push(point.x, point.y, point.z)
        pins.push(pin.x, pin.y, pin.z)
        colors.push(paint.r * shade, paint.g * shade, paint.b * shade)
        weights.push(v)
      }
      add(-0.165, 0, 1)
      add(-0.083, 0.5, 0.93)
      add(0.165, 0, 1)
      add(0.165, 0, 1)
      add(-0.083, 0.5, 0.93)
      add(0.083, 0.5, 0.93)
      add(-0.083, 0.5, 0.93)
      add(0, 1, 1)
      add(0.083, 0.5, 0.93)
    },
    finish() {
      if (!vertices.length) return
      geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
      geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      geometry.setAttribute('pin', new T.Float32BufferAttribute(pins, 3))
      geometry.setAttribute('freeEdge', new T.Float32BufferAttribute(weights, 1))
      geometry.computeVertexNormals()
      scene.add(new T.Mesh(geometry, material))
      vertices.length = colors.length = pins.length = weights.length = 0
    },
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
