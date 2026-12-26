import * as T from 'three'
import { islands } from './layout'
import type { Kit } from './model'

// Mede a faixa de mar raso uma vez, a partir das mesmas curvas usadas pela areia.
// O canal vermelho guarda a distância até 6 m. Longe da praia, a borda fica constante.
function shallows() {
  const width = 512,
    height = 384,
    scale = 5,
    reach = 6 * scale
  const data = new Uint8Array(width * height).fill(255)
  for (const { outline } of islands) {
    const curve = new T.CatmullRomCurve3(
      outline.map(([x, z]) => new T.Vector3(x, 0, z)),
      true,
    )
    const points = curve.getSpacedPoints(65)
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]
      const x = a.x * scale + width / 2 - 0.5,
        y = a.z * scale + height / 2 - 0.5
      const dx = (b.x - a.x) * scale,
        dy = (b.z - a.z) * scale
      const minX = Math.max(0, Math.floor(x + Math.min(0, dx) - reach))
      const maxX = Math.min(width - 1, Math.ceil(x + Math.max(0, dx) + reach))
      const minY = Math.max(0, Math.floor(y + Math.min(0, dy) - reach))
      const maxY = Math.min(height - 1, Math.ceil(y + Math.max(0, dy) + reach))
      for (let j = minY; j <= maxY; j++) {
        for (let k = minX; k <= maxX; k++) {
          const u = k - x,
            v = j - y
          const t = Math.min(1, Math.max(0, (u * dx + v * dy) / (dx * dx + dy * dy)))
          const distance = Math.sqrt((u - t * dx) ** 2 + (v - t * dy) ** 2)
          const index = j * width + k
          data[index] = Math.min(data[index], Math.round((distance * 255) / reach))
        }
      }
    }
  }
  const map = new T.DataTexture(data, width, height, T.RedFormat)
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return { map, uv: new T.Vector2(scale / width, scale / height) }
}

export function ocean(k: Kit) {
  const { map, uv } = shallows()
  const material = new T.ShaderMaterial({
    uniforms: {
      muted: k.muted,
      clock: k.clock,
      warmth: k.warmth,
      shore: { value: map },
      shoreScale: { value: uv },
    },
    vertexShader: `
      varying vec3 point;
      void main() {
        point = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(point, 1.);
      }`,
    fragmentShader: `
      uniform float clock, muted, warmth;
      uniform sampler2D shore;
      uniform vec2 shoreScale;
      varying vec3 point;
      void main() {
        vec2 q = point.xz;
        float t = clock * .84;
        vec3 eye = normalize(cameraPosition - point);
        vec2 swell = sin(vec2(dot(q, vec2(.21, .37)) + t * .32, dot(q, vec2(-.33, .17)) - t * .23));
        vec2 wave = sin(vec2(dot(q, vec2(.37, 1.52)) - t, dot(q, vec2(-1.38, .49)) + t * .77) + swell * 2.5);
        float ripple = sin(q.y * 7.8 + wave.y * 1.65 + swell.x + t * 1.64) * .5 + .5;
        float detail = 1. - smoothstep(.08, .4, length(fwidth(q)));
        float d = texture2D(shore, q * shoreScale + .5).r * 6.;
        float depth = smoothstep(.85, 6., d + .3 * wave.x);
        vec3 sea = mix(vec3(.063, .76, .667), vec3(.008, .39, .61), depth);
        sea += vec3(.004, .019, .015) * (wave.x + wave.y * .65 + detail * ripple + swell.x);
        float edge = 1. - clamp(eye.y + wave.x * .037, 0., 1.);
        vec3 sky = mix(vec3(.58, .91, .98), vec3(1., .67, .37), warmth);
        sea = mix(sea, sky, .07 + .56 * edge * edge * edge);
        float front = d - 1.31 - wave.x * .14 - wave.y * .075;
        float aa = max(.035, fwidth(front));
        float foam = 1. - smoothstep(.045, .12 + aa, abs(front));
        sea = mix(sea, vec3(.89, 1., .93), foam * (.55 + .23 * wave.y));
        float along = max(0., dot(eye.xz, vec2(.764, -.645)));
        float glint = smoothstep(.87, 1., ripple * (.74 + wave.x * .13 + wave.y * .09 + swell.x * .04)) * detail;
        sea += vec3(1., .91, .61) * (glint * (.34 + along) + .19 * pow(along, 12.));
        float haze = smoothstep(14., 43., distance(cameraPosition.xz, q)) * (1. - smoothstep(9., 23., cameraPosition.y));
        sea = mix(sea, mix(vec3(.84, .95, .9), vec3(1., .75, .53), warmth), haze);
        gl_FragColor = vec4(mix(sea, vec3(.11, .15, .16) + (1. - depth) * .05, muted), 1.);
        #include <colorspace_fragment>
      }`,
  })
  material.addEventListener('dispose', () => map.dispose())
  const mesh = new T.Mesh(new T.PlaneGeometry(1200, 1200), material)
  mesh.rotation.x = -Math.PI / 2
  return mesh
}
