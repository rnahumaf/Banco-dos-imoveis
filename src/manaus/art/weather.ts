import * as T from 'three'
import { avenues } from './terrain'
import type { Climate } from './river'

export function weather(parent: T.Group, climate: Climate) {
  const lines = new Float32Array(930 * 6)
  for (let i = 0; i < lines.length; i += 6) {
    const x = (i * 0.618034) % 1,
      y = (i * 0.414214) % 1
    lines.set([x, y, 0, x, y, 1], i)
  }
  const streaks = new T.BufferGeometry()
  streaks.setAttribute('position', new T.BufferAttribute(lines, 3))
  const drops = new T.LineSegments(
    streaks,
    new T.ShaderMaterial({
      uniforms: climate,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
      uniform float time;
      varying float fade;
      void main(){
        float speed = .6 + .65 * fract(position.x * 121.4);
        float t = time * speed;
        vec2 tip = fract(position.xy + vec2(.125,-.93) * t) * 2.1 - 1.05;
        gl_Position = vec4(tip + vec2(-.005,.037) * position.z * speed, 0., 1.);
        fade = (1. - position.z) * speed;
      }`,
      fragmentShader: `
      uniform float rain;
      varying float fade;
      void main(){
        gl_FragColor = vec4(.72,.91,1., .44 * rain * fade);
        #include <colorspace_fragment>
      }`,
    }),
  )
  drops.frustumCulled = false
  drops.renderOrder = 2
  parent.add(drops)
  const material = new T.ShaderMaterial({
    uniforms: climate,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 puddle;
      void main(){
        puddle = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float rain, time;
      varying vec2 puddle;
      void main(){
        float radius = length(puddle) + .12*sin(9.*puddle.x + 2.*puddle.y);
        float ring = fract(2.6*length(puddle + vec2(.27,.06)) - .9*time);
        float reflection = smoothstep(.78,.98,ring);
        float amount = (1.-smoothstep(.64,.87,radius))*rain;
        gl_FragColor = vec4(mix(vec3(.18,.47,.69),vec3(.91,.96,1.),reflection), .62*amount);
        #include <colorspace_fragment>
      }`,
  })
  const spots = avenues.flatMap(({ path }) => path.filter((_, i) => i % 7 === 4))
  const puddles = new T.InstancedMesh(new T.PlaneGeometry(2, 2), material, spots.length)
  const rotation = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2)
  spots.forEach((p, i) => {
    const wet = p.clone().setY(-0.023)
    wet.x += 0.27 * Math.sin(i)
    puddles.setMatrixAt(
      i,
      new T.Matrix4().compose(wet, rotation, new T.Vector3(0.45 + (i % 3) * 0.12, 0.31, 1)),
    )
  })
  parent.add(puddles)
  return (reduced: boolean) => {
    puddles.visible = climate.rain.value > 0.01
    drops.visible = puddles.visible && !reduced
  }
}
