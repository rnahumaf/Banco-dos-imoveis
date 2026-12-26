import * as T from 'three'
import { islands, solimoes } from '../../../shared/manaus/geodata'
import { shoreline } from './terrain'
import type { Point } from '../../../shared/manaus/model'
import { horizon } from './geometry'

// Um canal mede o afastamento da margem. Outro separa os dois rios pela
// linha do Catalão. Os limites vêm da mesma cartografia usada no terreno.
function hydrography() {
  const size = 768,
    reach = 20
  const data = new Uint8Array(size * size * 4).fill(255)
  const pixel = (point: Point) => [4 * point.x + size / 2, 4 * point.z + size / 2]
  for (const outline of [shoreline, ...islands]) {
    for (let i = 1; i < outline.length; i++) {
      const [x, z] = pixel(outline[i - 1]),
        [u, v] = pixel(outline[i])
      const dx = u - x,
        dz = v - z,
        lengthSq = dx * dx + dz * dz
      if (!lengthSq) continue
      const top = Math.max(0, Math.floor(Math.min(z, v) - reach))
      const left = Math.max(0, Math.floor(Math.min(x, u) - reach))
      for (let j = top; j < Math.min(size, Math.max(z, v) + reach); j++) {
        for (let k = left; k < Math.min(size, Math.max(x, u) + reach); k++) {
          const a = k + 0.5 - x,
            b = j + 0.5 - z
          const t = T.MathUtils.clamp((a * dx + b * dz) / lengthSq, 0, 1)
          const d = Math.sqrt((a - t * dx) ** 2 + (b - t * dz) ** 2)
          const address = 4 * (j * size + k)
          data[address] = Math.min(data[address], (255 * d) / reach)
        }
      }
    }
  }
  const limit = solimoes.slice(0, -1).map(pixel)
  let edge = 1,
    state = 56783
  for (let j = size - 1; j >= 0; j--) {
    while (edge < limit.length - 1 && j < limit[edge][1]) edge++
    const [x, z] = limit[edge - 1],
      [u, v] = limit[edge]
    const boundary = x + (u - x) * T.MathUtils.clamp((j + 0.5 - z) / (v - z), 0, 1)
    for (let k = 0; k < size; k++) {
      const offset = 4 * (j * size + k)
      data[offset + 1] = k + 0.5 < boundary ? 0 : 255
      // Ruído estável para quebrar as cristas, reutilizando a mesma textura.
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0
      data[offset + 2] = state >>> 24
      data[offset + 3] = state >>> 16
    }
  }
  const texture = new T.DataTexture(data, size, size, T.RGBAFormat)
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

export type Climate = { time: T.Uniform<number>; warmth: T.Uniform<number>; rain: T.Uniform<number> }

export function river(climate: Climate) {
  const field = hydrography()
  const material = new T.MeshLambertMaterial()
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, climate, { chart: { value: field } })
    shader.vertexShader =
      'varying vec2 riverPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n riverPoint = (modelMatrix * vec4(position,1.)).xz;',
      )
    shader.fragmentShader =
      `
      varying vec2 riverPoint;
      uniform sampler2D chart;
      uniform float time, warmth, rain;
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      vec2 p = riverPoint;
      vec2 wind = vec2(.83,-.55);
      vec2 q = vec2(dot(p, wind), dot(p, vec2(.55,.83)));
      float t = time * (1. + rain * .45);
      float swell = sin(q.x * .65 + q.y * .7 - t * .48);
      vec2 swirl = vec2(sin(q.x * 1.61 - .54*t + swell), cos(q.y * 2.41 + t*.59 + swell));
      float foam = sin(7.7*q.y + 1.6*swirl.x + .64*swirl.y + .45*t);
      vec2 uv = p/192. + .5;
      vec2 chop = texture2D(chart,fract(q*vec2(.0026,.0086)+vec2(-.0006,.00073)*t)).ba;
      float shore = texture2D(chart, uv).r * 5.;
      float silt = texture2D(chart, uv + (.39 * swirl + .054 * foam)/192.).g;
      float deep = smoothstep(.15,4.4,shore + swirl.x*.21);
      vec3 negro = mix(vec3(.024,.215,.29),vec3(.003,.064,.136),deep);
      vec3 whiteRiver = mix(vec3(.95,.63,.26),vec3(.61,.292,.082),deep);
      vec3 flow = mix(negro, whiteRiver, silt);
      float detail = 1. - smoothstep(.1,.44,length(fwidth(p)));
      flow *= .985 + .055*swirl.x + .063*swirl.y + .032*foam*detail;
      float bank = shore - .91 - .131*swirl.x - .095*swirl.y;
      float lace = 1. - smoothstep(.032,.11 + fwidth(bank),abs(bank));
      float crease = sin(q.y*15.2 + swirl.x + 2.7 * chop.x + t);
      float glint = smoothstep(.62,.96, .22*foam + .21*swirl.x + .12*swirl.y + .18*crease + .47*(chop.y-.35));
      vec3 sky = mix(vec3(.65,.94,1.),vec3(1.,.55,.23),warmth);
      float sun = exp(-.012*pow(abs(q.y-14.+swell+swirl.y),2.));
      flow += sky * (.007 + .008*swell + .006*crease*detail + .036*(chop.x-.42) + glint*detail*(.42+sun*.51) + .22*sun*warmth);
      diffuseColor.rgb = mix(max(flow,vec3(.002)), vec3(.88,.99,.84), lace * (.43 + .21*swirl.y));
    `,
      )
    shader.fragmentShader = horizon(shader.fragmentShader, 'riverPoint')
  }
  material.addEventListener('dispose', () => field.dispose())
  const surface = new T.Mesh(new T.PlaneGeometry(1200, 1200), material)
  surface.rotation.x = -Math.PI / 2
  surface.position.y = -0.35
  surface.receiveShadow = true
  return surface
}
