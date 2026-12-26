import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { create, join, view, board, colors } from '../shared/game'
import { places, seals } from '../src/places'
import { exits, forks } from '../shared/routes'
import {
  addresses,
  arrowDistance,
  clearance,
  distanceTo,
  facing,
  forkRoads,
  halfWidth,
  link,
  links,
  nodes,
  plaza,
  waiting,
  walkSpace,
} from '../src/world/streets'
import { floorArrow } from '../src/world/paving'
import { coast, landscape } from '../src/world/scenery'
import { kit, group } from '../src/world/model'
import { filters, highlights, type Filter } from '../src/xray'

test('As 40 pistas passam pelo centro das praças e reservam cinco lugares laterais em cada parada', () => {
  assert.equal(nodes.length, board.length)
  assert.equal(links.length, 40)
  assert.ok(halfWidth >= 2)
  for (const road of links) {
    assert.ok(road.point(0).distanceTo(nodes[road.i]) < 1e-6)
    assert.ok(road.point(road.length).distanceTo(nodes[road.j]) < 1e-6)
    assert.ok(road.length > 2 * plaza)
    assert.equal(road.level(plaza), road.a.y)
    assert.equal(road.level(road.length - plaza), road.b.y)
    assert.ok(Math.abs(road.b.y - road.a.y) / (road.length - 2 * plaza) < 0.2)
  }
  for (const [i, spots] of waiting.entries()) {
    assert.equal(spots.length, 5)
    for (const [n, v] of spots.entries()) {
      assert.ok(v.distanceTo(nodes[i]) + 0.52 <= plaza)
      for (const other of spots.slice(n + 1)) assert.ok(v.distanceTo(other) >= 1.13)
      for (const road of links)
        assert.ok(distanceTo(v, road) >= walkSpace, 'Praça ' + i + ' · pista ' + road.i + ' → ' + road.j)
    }
  }
})

test('As construções e a vegetação deixam o piso livre em todo o arquipélago', () => {
  const k = kit(),
    scene = new T.Scene()
  const city = landscape(k, scene, () => new T.Texture())
  try {
    assert.equal(addresses.length, board.length)
    for (const { kind, pos, r } of city.lots.occupied) {
      // Os apoios das pontes ficam sobre o meio-fio, fora da faixa de passagem.
      if (kind === 'guarda-corpo') assert.ok(clearance(pos) >= 0)
      else assert.ok(clearance(pos) > r, kind)
    }
    // Confere os vértices do cenário montado, inclusive os detalhes fora do centro dos lotes.
    const point = new T.Vector3(),
      matrix = new T.Matrix4()
    let checked = 0
    city.town.traverse((mesh) => {
      if (!(mesh instanceof T.InstancedMesh)) return
      const vertices = mesh.geometry.getAttribute('position')
      const nearest = new T.Vector3()
      mesh.geometry.computeBoundingSphere()
      const sphere = new T.Sphere()
      for (let j = 0; j < mesh.count; j++) {
        mesh.getMatrixAt(j, matrix)
        sphere.copy(mesh.geometry.boundingSphere!).applyMatrix4(matrix)
        if (clearance(sphere.center) > sphere.radius) continue
        for (let n = 0; n < vertices.count; n++) {
          point.fromBufferAttribute(vertices, n).applyMatrix4(matrix)
          if (clearance(point) > 0) continue
          for (const road of links) {
            if (distanceTo(point, road) > halfWidth) continue
            const run = nearest.subVectors(point, road.a).dot(road.forward)
            assert.ok(point.y > road.level(run) + 2.2, 'Objeto na pista ' + road.i + ' → ' + road.j)
          }
          for (const node of nodes)
            if (Math.hypot(node.x - point.x, node.z - point.z) <= plaza) assert.ok(point.y > node.y + 2.2)
        }
      }
      checked += mesh.count
    })
    assert.ok(checked > 0)
  } finally {
    city.dispose()
    k.dispose()
  }
})

test('O terreno nas duas margens não atravessa o tabuleiro das pontes', () => {
  const k = kit(),
    terrain = new T.Group()
  try {
    coast(k, terrain)
    terrain.updateMatrixWorld(true)
    const ray = new T.Raycaster()
    const down = new T.Vector3(0, -1, 0)
    const bridges = links.filter((road) => road.bridge)
    assert.equal(bridges.length, 8)
    for (const road of bridges) {
      for (let n = 0; n <= 40; n++)
        for (let j = -4; j <= 4; j++) {
          const point = road.point((road.length * n) / 40, (halfWidth * j) / 4)
          ray.set(point.clone().setY(4), down)
          const ground = ray.intersectObjects(terrain.children, false)[0]?.point.y ?? 0
          assert.ok(point.y - ground > 0.02, 'Ponte ' + road.i + ' → ' + road.j + ' no trecho ' + n)
        }
    }
  } finally {
    k.dispose()
  }
})

test('Cada seta fica no piso da saída correta, mesmo quando ganha foco', () => {
  const k = kit(),
    parent = new T.Group()
  assert.equal(forkRoads.length, forks.length * 2)
  for (const [way, side] of [
    [0, 1],
    [1, -1],
  ]) {
    const arrow = floorArrow(k, parent, way)
    for (const i of forks) {
      const road = link(i, exits(i)[way])
      assert.ok(Math.sin(road.heading - facing[i]) * side > 0)
      for (const hot of [false, true]) {
        arrow.place(road, hot)
        assert.ok(arrow.anchor.distanceTo(road.point(arrowDistance(road))) < 1e-5)
        arrow.root.updateMatrixWorld()
        arrow.root.traverse((m) => {
          if (!(m instanceof T.Mesh)) return
          const vertices = m.geometry.getAttribute('position')
          for (let n = 0; n < vertices.count; n++) {
            const v = new T.Vector3().fromBufferAttribute(vertices, n).applyMatrix4(m.matrixWorld)
            assert.ok(distanceTo(v, road) < halfWidth)
            assert.ok(v.y >= road.a.y && v.y - road.a.y < 0.04)
          }
        })
      }
    }
    arrow.dispose()
  }
  k.dispose()
})

test('O festival da cidade realça só os imóveis do bairro e informa o adicional de aluguel', () => {
  const game = create('TESTE', { id: 'a', name: 'Ana' }, { name: 'Cidade', hours: 24, rounds: 8 })
  const room = view(game, 'a', 1)
  for (const [round, place, tiles] of [
    [1, 'no Centro', [7, 8, 10, 11, 27, 29]],
    [3, 'na Vila das Artes', [13, 14, 16, 17, 30, 32]],
    [5, 'no Vale do Café', [19, 20, 22, 23, 33, 35]],
    [7, 'na Orla', [1, 2, 4, 5, 24, 26]],
  ] as const) {
    room.round = round
    const marks = highlights(room, 'a', 'Festival')
    assert.deepEqual(marks.flatMap((mark, i) => (mark ? [i] : [])), tiles)
    for (const i of tiles) {
      assert.equal(marks[i]?.caption, '+25%')
      assert.equal(marks[i]?.detail, 'Festival ' + place + ' · aluguel +25%')
    }
  }
})

test('O Raio-X preserva os destaques de cada filtro e o prêmio de visita nas salas antigas', () => {
  const game = create('TESTE', { id: 'a', name: 'Ana' }, { name: 'Ilhas', hours: 24, rounds: 8 })
  join(game, { id: 'b', name: 'Bia' })
  game.lots = { 2: { owner: 'a', level: 1, damage: 1 }, 4: { owner: 'b', level: 0, mortgage: 121 } }
  const room = view(game, 'a', 1)
  delete room.market!.rules
  const values = (filter: Filter) => highlights(room, 'a', filter)
  const result = (filter: Filter) => values(filter).flatMap((v, i) => (v ? [i] : []))
  assert.deepEqual(
    filters.map((f) => result(f).length),
    [24, 24, 24, 22, 1, 2, 1, 1, 9, 6, 5, 1],
  )
  assert.deepEqual(result('Festival'), [3, 6, 7, 8, 10, 11, 27, 28, 29])
  assert.equal(values('Festival')[7]?.detail, 'Festival em Costa do Sol · aluguel +25% · visita +R$ 100')
  delete room.market
  assert.deepEqual(result('Festival'), [3, 6, 7, 8, 10, 11, 27, 28, 29])
  room.players[0].festivalVisit = 1
  assert.deepEqual(result('Festival'), [7, 8, 10, 11, 27, 29])
  assert.deepEqual(result('Meus imóveis'), [2])
  assert.deepEqual(result('Danos'), [2])
  assert.deepEqual(result('Hipotecas'), [4])
  assert.equal(values('Hipotecas')[4]?.caption, '121')
  assert.equal(values('Donos')[4]?.color, colors[1])
  assert.equal(values('Aluguel')[4]?.caption, '0')
  assert.equal(values('Jogadores')[0]?.caption, '1 · 2')
  assert.equal(values('IPTU')[2]?.caption, '20')
  room.lots = {}
  assert.deepEqual(result('Danos'), [])
})

test('O fundo perde a cor no Raio-X e recupera a paleta inicial ao voltar à terceira pessoa', () => {
  const k = kit(),
    scene = new T.Scene(),
    city = group(scene)
  const site = group(city)
  site.userData.tile = 1
  k.box(site, '#eea010', 0, 0, 0, 1, 1, 1)
  k.box(city, '#eea010', 3, 0, 0, 1, 1, 1)
  k.batch(city)
  const mesh = city.children[0] as T.InstancedMesh
  const base = new T.Color(),
    focus = new T.Color()
  mesh.getColorAt(0, base)
  k.highlight([null, '#00796a'])
  mesh.getColorAt(0, focus)
  assert.ok(focus.g > focus.r)
  mesh.getColorAt(1, focus)
  assert.ok(Math.abs(focus.b - focus.r) < 0.05)
  k.highlight([null, null])
  mesh.getColorAt(0, focus)
  assert.ok(Math.abs(focus.b - focus.r) < 0.05)
  k.highlight(null)
  mesh.getColorAt(0, focus)
  assert.ok(focus.equals(base))
  k.dispose()
})

test('Cada marca de imóvel remete somente ao par correto e cada casa especial tem legenda', () => {
  assert.equal(places.length, board.length)
  assert.equal(seals.length, 17)
  for (const [i, v] of places.entries()) {
    assert.ok(v.info && v.name && v.tint)
    const group = places.filter((p) => p.symbol === v.symbol)
    if (board[i].price) {
      assert.equal(group.length, 2)
      assert.equal(places[v.pair!].pair, i)
      assert.equal(places[v.pair!].tint, v.tint)
      assert.equal(places[v.pair!].symbol, v.symbol)
    } else assert.equal(v.pair, undefined)
  }
})
