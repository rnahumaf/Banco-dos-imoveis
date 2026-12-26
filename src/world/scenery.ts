import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { board, regionOf } from '../../shared/game'
import { places } from '../places'
import { journeys } from '../../shared/routes'
import { balloon, boat, plane } from './characters'
import { islands, worldScale } from './layout'
import { addresses, blocks, links, clearance, along } from './streets'
import { pavement, type SurfaceTexture } from './paving'
import { pos, deep, group, rose, tau, white, type Kit, type Parent } from './model'
import { property } from './properties'
import { neighbors } from './frontage'
import { landmarks } from './town'
import { neighborhood, pavilion } from './quarters'
import { breeze } from './wind'
export { ocean } from './water'

export function coast(k: Kit, g: Parent) {
  const strips = new Map<string, T.BufferGeometry[]>()
  islands.forEach(({ y, outline, grass }) => {
    const curve = new T.CatmullRomCurve3(
      outline.map(([x, z]) => new T.Vector3(x, 0, z)),
      true,
    )
    const shape = new T.Shape(curve.getSpacedPoints(65).map((v) => new T.Vector2(v.x, -v.z)))
    const bands: [string, number, number][] = [
      ['#26d4cf', 0.02, 0.95],
      ['#b5ffff', 0.06, 0.65],
      ['#f4cb79', 0.18, 0.44],
      ['#ffdf8d', 0.29, 0.27],
      ['#c78042', y - 0.13, 0.08],
      [grass, y, 0],
    ]
    for (const [color, top, edge] of bands) {
      const geometry = new T.ExtrudeGeometry(shape, {
        depth: top + 0.16,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelThickness: 0.11,
        bevelSize: 0.12 + edge,
      }).rotateX(-Math.PI / 2)
      if (!strips.has(color)) strips.set(color, [])
      strips.get(color)!.push(geometry)
    }
  })
  // As cinco ilhas compartilham as faixas de espuma, areia e terra.
  for (const [color, parts] of strips) {
    const geometry = k.geometry('coast' + color, () =>
      parts.length === 1 ? parts[0] : mergeGeometries(parts),
    )
    for (const piece of parts) if (piece !== geometry) piece.dispose()
    k.part(g, geometry, color, 0, -0.27, 0)
  }
}

function buildings(k: Kit, parent: Parent) {
  const roofs: number[] = []
  const box3 = new T.Box3()
  for (const [i, tile] of board.entries()) {
    const site = addresses[i],
      base = group(parent, site.pos.x, site.pos.y, site.pos.z, 1, site.yaw)
    base.userData.tile = i
    const { disc, box } = k
    disc(base, '#bb8751', 0, -0.94, 0, 1.423, 1.85)
    disc(base, '#fff1c6', 0, 0.001, 0, 1.46, 0.083)
    disc(base, places[i].tint, 0, 0.056, 0, 1.33, 0.081)
    disc(base, '#ffedc9', 0, 0.104, 0, 1.196, 0.036)
    const g = group(base, 0, 0.11, 0, 1.43)
    if (!i) pavilion(k, base)
    else if (tile.kind === 'property') property(k, base, i)
    else if (journeys[i]) {
      const type = journeys[i].vehicle
      if (type === 'balloon') balloon(k, g, 0, 0.08, 0, 0.63)
      else if (type === 'plane') {
        const m = plane(k, g)
        m.scale.setScalar(0.523)
        m.rotation.set(0.05, -0.62, 0.23)
        m.position.y = 0.407
      } else boat(k, g, 0, 0.205, 0, 0.747).rotation.y = -0.895
    } else if (i > 0) {
      if (i === 12) {
        const bank = group(g, 0, 0.06, 0, 0.82, -0.333)
        box(bank, white, 0, 0.091, 0, 1.53, 0.183, 0.846)
        for (const x of [-0.52, -0.174, 0.174, 0.52]) disc(bank, white, x, 0.494, 0.24, 0.09, 0.76)
        box(bank, white, 0, 0.875, 0, 1.5, 0.183, 0.797)
        disc(bank, deep, 0, 1.08, 0, 0.994, 0.886, 0.306, 4).rotation.y = Math.PI * 0.25
      } else {
        for (let n = 0; n < 3; n++) coin(k, g, 0.098 + n * 0.173, 0.485)
        if (i === 34)
          for (let n = 0; n < 4; n++)
            k.bulb(g, '#d94021', Math.sin((n * tau) / 4) * 0.29, 0.592, Math.cos((n * tau) / 4) * 0.22, 0.159)
        else {
          const token = group(g, 0, 0.975, 0, 1, 0.41)
          token.rotation.x = 1.27
          coin(k, token, 0, 0.494)
        }
      }
    }
    // Meça antes de juntar os prédios. O telhado define a placa e o fim da queda do balão.
    roofs.push(box3.setFromObject(base, true).max.y - site.pos.y)
  }
  return roofs
}
function coin(k: Kit, g: Parent, h: number, r: number) {
  // Borda, face e relevo ocupam raios e alturas diferentes, inclusive no verso.
  k.disc(g, '#e89409', 0, h, 0, r, 0.118, 1, 40)
  for (const side of [-1, 1]) {
    k.disc(g, '#ffcb15', 0, h + side * 0.058, 0, r * 0.946, 0.026, 1, 40)
    k.ring(g, '#fff18a', 0, h + side * 0.071, 0, r * 0.8, 0.035)
    k.box(g, '#fff089', 0, h + side * 0.073, 0, 0.114, 0.022, 0.427)
  }
}

export function landscape(k: Kit, scene: Parent, texture?: SurfaceTexture) {
  const terrain = group(scene),
    town = group(scene)
  coast(k, terrain)
  const lots = blocks()
  const { dispose, highlight, update } = pavement(k, scene, terrain, lots, texture)
  const roofs = buildings(k, town)
  landmarks(k, town, lots)
  const wind = breeze(k, scene)
  neighborhood(k, town, lots, wind)
  wind.finish()
  const greet = neighbors(k, scene)
  const { disc, rock, line } = k
  let seed = 72134
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function palm(parent: Parent, x: number, z: number, y: number, s = 1) {
    const g = group(parent, x, y, z, s, random() * tau)
    line(g, '#a25a2c', [0, 0, 0], [0.16, 1.523, 0], 0.116, 0.526)
    line(g, '#cd763b', [0.16, 1.523, 0], [0.426, 2.22, 0], 0.079, 0.526)
    for (let j = 0; j < 8; j++) {
      const leaf = group(g, 0.426, 2.206, 0, 1, (j * tau) / 8)
      const tint = ['#138949', '#3ab83d', '#a4da32', '#189448'][j % 4]
      rock(leaf, tint, 0, 0.15, 0.385, 0.213, 0.138, 0.519).rotation.x = -0.39
      rock(leaf, tint, 0, 0.068, 0.92, 0.207, 0.1, 0.518).rotation.x = 0.625
    }
    for (let n = 0; n < 3; n++)
      rock(g, '#914d25', 0.426 + Math.sin(n * 2) * 0.17, 2, Math.cos(n * 2) * 0.17, 0.123)
  }
  function tree(parent: Parent, x: number, z: number, y: number, s: number, tint: number) {
    const g = group(parent, x, y, z, s, random() * tau)
    disc(g, '#a35521', 0, 0.427, 0, 0.094, 0.945, 0.613, 7)
    const palette = [
      ['#087749', '#25ac49', '#69c936'],
      ['#df407f', '#f869ab', '#ffafc3'],
      ['#b47915', '#efa527', '#ffdc45'],
      ['#7951b7', '#a761d4', '#cd8bfb'],
    ][tint]
    rock(g, palette[0], 0, 0.99, 0, 0.639, 0.592, 0.609)
    for (let n = 0; n < 5; n++) {
      const angle = (n * tau) / 5
      const branch = group(g, 0, 1.206 + 0.093 * Math.sin(n * 3.27), 0, 1, angle)
      rock(branch, palette[1], 0, 0, 0.306, 0.354, 0.373, 0.318)
      rock(branch, palette[2], 0, 0.204, 0.343, 0.267, 0.24, 0.277)
    }
    rock(g, palette[2], -0.048, 1.481, 0.013, 0.399, 0.352, 0.421)
  }
  for (let n = 0; n < 260; n++) {
    const island = n % 4,
      shape = islands[island]
    const i = Math.floor(random() * shape.outline.length)
    const [x, z] = shape.outline[i],
      [u, v] = shape.outline[(i + 1) % shape.outline.length]
    const p = pos(x, shape.y, z).lerp(pos(u, shape.y, v), random())
    const s = 0.68 + random() * 0.75
    const coconut = island < 2 && n % 3 !== 1
    const spot = lots.nearest(p, s * (coconut ? 1.99 : 0.78), island, 1.45, coconut ? 'coqueiro' : 'árvore')
    if (!spot) continue
    if (coconut) palm(town, spot.x, spot.z, spot.y, s)
    else tree(town, spot.x, spot.z, spot.y, s, (island + Math.floor(random() * 2)) % 4)
  }
  for (const road of links) {
    const area = regionOf(road.i)
    if (road.bridge) continue
    for (let i = 0; i < 10; i++) {
      const p = road.point(road.length * random(), (i % 2 ? -1 : 1) * (2.82 + 4.75 * random()), -0.16)
      const s = 0.45 + random() * 0.72
      const palmSite =
        area < 2 && i % 3 === 0 ? lots.nearest(p, s * 1.538, area, 1.07, 'coqueiro') : undefined
      if (palmSite) {
        palm(town, palmSite.x, palmSite.z, palmSite.y, s * 0.767)
        continue
      }
      const place = lots.nearest(p, s * 0.84, area, 1.07, 'ipê')
      if (place) tree(town, place.x, place.z, place.y, s, random() < 0.64 ? area : 0)
    }
  }
  for (const { outline, y } of islands)
    for (const [x, z] of outline) {
      const p = pos(x, y, z)
      if (!lots.free(p, 1.1)) continue
      lots.mark(p, 1.1, 'rocha')
      for (let n = 0; n < 3; n++) {
        const b = along(p, tau * random(), 0.43),
          s = 0.31 + random() * 0.33
        rock(town, n % 2 ? '#638060' : '#4c7566', b.x, y - 0.05, b.z, s, s * 0.69, s)
      }
    }
  for (let n = 0; n < 48; n++) {
    const a = random() * tau,
      r = 1.1 + random() * 0.85
    const x = Math.sin(a) * r * 40,
      z = Math.cos(a) * r * 30
    if ((Math.abs(x) < 44 && Math.abs(z) < 34) || clearance(pos(x, 0, z)) < 3) continue
    const s = random() * 0.97 + 0.29
    k.disc(terrain, '#57e2db', x, 0.013, z, s * 1.64, 0.029)
    k.disc(terrain, '#9efbde', x, 0.03, z, s * 1.22, 0.023)
    rock(town, '#53848b', x, 0, z, s, s * 1.4, s)
  }
  // Prolonga a margem por baixo dos sobrados, sem elevar o terreno até o piso das pontes.
  let shore = 0
  for (const { pos: p, kind } of lots.occupied) {
    if (kind !== 'casario' && kind !== 'sobrado') continue
    const y = 0.57 + 0.003 * (shore++ % 19)
    k.disc(terrain, '#f6ca83', p.x, y - 0.48, p.z, 4.76, 0.27, 0.92, 16)
    k.disc(terrain, '#b9844f', p.x, y / 2, p.z, 4.34, y, 0.96, 16)
    k.disc(terrain, '#81bb59', p.x, y, p.z, 4.18, 0.074, 1, 16)
    k.disc(terrain, '#dfc49b', p.x, (p.y - 0.12) / 2, p.z, 2.81, p.y - 0.12, 0.96, 16)
  }
  k.batch(terrain)
  k.batch(town, true, true, 37)
  const floating = [
    [-16.86, 3.9, -0.9],
    [16.446, -1.7, 1.1],
    [1.4, 12.11, -1.1],
    [-6.97, -13.6, -1.75],
  ].map(([x, z, a]) => {
    const m = boat(k, scene, x * worldScale * 1.09, 0.11, z * worldScale * 1.09, 1.6)
    m.rotation.y = a
    return k.batch(m, false)
  })
  const air = balloon(k, scene, -15.8 * worldScale, 6, -7.1 * worldScale, 1.65)
  k.batch(air, false)
  const car = group(scene, 0, 0, 0, 1.5)
  k.box(car, rose, 0, 0, 0, 0.619, 0.596, 0.523)
  k.box(car, '#245781', 0, 0.062, 0, 0.629, 0.257, 0.534)
  k.box(car, white, 0, 0.31, 0, 0.663, 0.089, 0.578)
  line(car, deep, [0, 0.31, 0], [0, 0.677, 0], 0.03)
  k.batch(car, false)
  return {
    dispose() {
      dispose()
      wind.dispose()
    },
    highlight,
    update,
    lots,
    roofs,
    greet,
    town,
    animate(time: number) {
      floating.forEach((m, i) => {
        m.position.y = 0.147 + 0.052 * Math.sin(time * 1.9 + i)
        m.rotation.z = 0.062 * Math.sin(time * 1.1 + i)
      })
      air.position.y = 6 + Math.sin(time * 0.586) * 0.34
      air.rotation.y = time * 0.223
      car.position
        .set(-2.948, 5.89, -0.94)
        .lerp(new T.Vector3(3.822, 4.13, -0.645), 0.5 + 0.45 * Math.sin(time * 0.641))
    },
  }
}
