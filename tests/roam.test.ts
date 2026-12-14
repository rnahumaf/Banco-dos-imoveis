import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { create, join, view } from '../shared/game'
import { direction, distance, Roam, slide } from '../src/world/roam'
import { nodes, links, plaza, waiting, doorsteps } from '../src/world/streets'
import { kit, pos } from '../src/world/model'

const zero = new T.Vector3()
function explore(tiles: number[]) {
  const game = create('TESTE', { id: 'a', name: 'Ana' }, { name: 'Ilhas', hours: 24, rounds: 8 })
  for (const id of ['b', 'c', 'd', 'e', 'f']) join(game, { id, name: 'Pessoa ' + id })
  game.players.forEach((player) => {
    player.pos = tiles[0]
  })
  game.status = 'playing'
  game.stage = 'explore'
  game.walk = { tiles, index: 0 }
  return view(game, 'a', 1)
}

test('Caminhar até uma casa e voltar funciona nas 40 pistas, incluindo pontes e bifurcações', () => {
  for (const { i, j, length, level } of links) {
    const room = explore([i, j])
    const walk = new Roam()
    walk.reset(room)
    for (const index of [1, 0]) {
      const tile = room.walk!.tiles[index]
      walk.go(index)
      for (let n = 0; n < Math.ceil(length * 12) + 30 && walk.travelling; n++) {
        walk.step(1 / 60, zero)
        assert.ok(Math.abs(walk.point.y - level(distance(nodes[i], walk.point))) < 0.03)
        for (const obstacle of [...waiting[i], doorsteps[i], doorsteps[j]])
          assert.ok(distance(walk.point, obstacle) >= 0.935)
      }
      assert.equal(walk.tile, tile, i + ' → ' + j)
      assert.ok(walk.near)
      assert.ok(distance(walk.point, nodes[tile]) < 0.1)
      room.walk!.index = index
      room.players[0].pos = tile
      walk.reset(room)
    }
  }
})

test('A entrada segue a câmera em 360° e as barreiras mantêm o jogador no trecho liberado', () => {
  assert.ok(direction(0, -1, Math.PI / 2).distanceTo(pos(-1, 0, 0)) < 1e-6)
  assert.ok(direction(1, 1, 0).length() <= 1)
  for (const [i, center] of nodes.entries()) {
    const obstacles = [...waiting[i], doorsteps[i]]
    for (let degree = 0; degree < 360; degree += 5) {
      const input = direction(0, -1, (degree * Math.PI) / 180)
      const dest = slide(center, input.multiplyScalar(4), [i], obstacles)
      assert.ok(distance(dest, center) < plaza - 0.5)
      assert.ok(distance(dest, center) > 0.26)
      assert.ok(obstacles.every((other) => distance(dest, other) >= 0.935))
    }
  }
})

test('A confirmação da sala preserva o ponto local. A reabertura parte da última casa confirmada', () => {
  const road = links[1]
  const room = explore([road.i, road.j])
  const walk = new Roam()
  walk.reset(room)
  for (let n = 0; n < 200 && walk.index === 0; n++) walk.step(1 / 60, road.forward)
  assert.equal(walk.index, 1)
  assert.ok(distance(walk.point, road.b) > 2)
  const crossing = walk.point.clone()
  walk.requested = room.walk!.index = 1
  room.players[0].pos = road.j
  walk.reset(room)
  assert.equal(walk.requested, undefined)
  assert.deepEqual(walk.point, crossing)
  const restored = new Roam()
  restored.reset(room)
  assert.equal(restored.tile, road.j)
  assert.ok(distance(restored.point, road.b) < 1e-6)
})

test('A névoa reduz as instâncias enviadas à GPU e o retorno restaura as cores e os lugares', () => {
  const k = kit()
  try {
    const town = new T.Group(),
      people = new T.Group()
    for (const parent of [town, people]) {
      for (const [n, color] of ['#ff0000', '#00ff00', '#0000ff'].entries()) {
        k.box(parent, color, [0, 8, 60][n], 0, 0, 1, 1, 1)
      }
      k.batch(parent, true, parent === town, parent === town ? 37 : 21)
    }
    const houses = town.children[0] as T.InstancedMesh
    const residents = people.children[0] as T.InstancedMesh
    const far = pos(60, 0, 0)
    function first(mesh: T.InstancedMesh) {
      const matrix = new T.Matrix4(),
        color = new T.Color()
      mesh.getMatrixAt(0, matrix)
      mesh.getColorAt(0, color)
      return [mesh.count, matrix.elements[12], color.getHexString()]
    }
    k.cull(zero, zero, false)
    assert.deepEqual(first(houses), [2, 0, 'ff0000'])
    k.cull(far, far, false)
    assert.deepEqual(first(houses), [1, 60, '0000ff'])
    assert.deepEqual(first(residents), [1, 60, '0000ff'])
    k.cull(far, zero, true)
    assert.deepEqual(first(houses), [3, 0, 'ff0000'])
    assert.deepEqual(first(residents), [2, 0, 'ff0000'])
    k.cull(zero, zero, false)
    assert.deepEqual(first(houses), [2, 0, 'ff0000'])
  } finally {
    k.dispose()
  }
})
