import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { create, join, view } from '../shared/game'
import { direction, distance, Roam, slide } from '../src/world/roam'
import { guardClicks, onActor } from '../src/world/controls'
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
          assert.ok(distance(walk.point, obstacle) >= 1.215)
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
      assert.ok(obstacles.every((other) => distance(dest, other) >= 1.215))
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
  walk.submit(() => true)
  assert.equal(walk.requested, 1)
  room.walk!.index = 1
  room.players[0].pos = road.j
  walk.reset(room)
  assert.equal(walk.requested, undefined)
  assert.deepEqual(walk.point, crossing)
  const restored = new Roam()
  restored.reset(room)
  assert.equal(restored.tile, road.j)
  assert.ok(distance(restored.point, road.b) < 1e-6)
})

test('Acompanhar outra aba da mesma conta não reenvia as casas da animação', () => {
  const room = explore([1, 2, 3, 4])
  const walk = new Roam()
  walk.reset(room)
  function update(index: number) {
    room.walk!.index = index
    room.players[0].pos = room.walk!.tiles[index]
    walk.reset(room)
  }
  const move = () => {
    walk.step(1 / 60, zero)
    walk.submit(() => assert.fail('O movimento recebido não deve gerar uma ação'))
  }
  update(2)
  for (let n = 0; n < 200 && walk.index !== 1; n++) move()
  assert.equal(walk.index, 1)
  update(3)
  for (let n = 0; n < 300; n++) move()
  assert.equal(walk.index, 3)
  assert.ok(walk.near)
  update(0)
  for (let n = 0; n < 320; n++) move()
  assert.equal(walk.index, 0)
  assert.ok(walk.near)
})

test('Uma solicitação por vez, mesmo com troca de destino antes da confirmação', () => {
  const room = explore([1, 2, 3, 4])
  const walk = new Roam()
  walk.reset(room)
  const sent: number[] = []
  const arrive = (index: number) => {
    sent.push(index)
    return true
  }
  walk.go(3)
  for (let n = 0; n < 200 && walk.index === 0; n++) walk.step(1 / 60, zero)
  walk.submit(() => false)
  assert.equal(walk.requested, undefined)
  walk.submit(arrive)
  walk.go(2)
  for (let n = 0; n < 200; n++) {
    walk.step(1 / 60, zero)
    walk.submit(arrive)
  }
  assert.deepEqual(sent, [1])
  assert.equal(walk.index, 2)
  const point = walk.point.clone()
  room.walk!.index = 1
  room.players[0].pos = 2
  walk.reset(room)
  assert.deepEqual(walk.point, point)
  walk.submit(arrive)
  assert.deepEqual(sent, [1, 2])
  assert.equal(walk.reconcile(1), false)
  assert.equal(walk.requested, 2)
  room.walk!.index = 2
  room.players[0].pos = 3
  walk.reset(room)
  walk.submit(arrive)
  assert.deepEqual(sent, [1, 2])
  assert.equal(walk.requested, undefined)
})

test('Resposta perdida, troca de turno e fim de partida cancelam o envio pendente', () => {
  const room = explore([1, 2, 3])
  const walk = new Roam()
  walk.reset(room)
  const sent: number[] = []
  const run = (count: number) => {
    for (let n = 0; n < count; n++) {
      walk.step(1 / 60, zero)
      walk.submit((index) => {
        sent.push(index)
        return true
      })
    }
  }
  walk.go(2)
  run(200)
  assert.deepEqual(sent, [1])
  assert.ok(walk.reconcile(1))
  assert.equal(walk.index, 0)
  assert.equal(walk.requested, undefined)
  run(30)
  room.walk!.index = 1
  room.players[0].pos = 2
  walk.reset(room)
  run(120)
  assert.deepEqual(sent, [1])
  assert.equal(walk.index, 1)
  walk.go(2)
  run(100)
  assert.equal(walk.requested, 2)
  room.turn = 1
  room.walk!.index = 0
  walk.reset(room)
  assert.equal(walk.requested, undefined)
  assert.equal(walk.reconcile(2), false)
  walk.go(2)
  run(10)
  room.status = 'finished'
  walk.reset(room)
  run(200)
  assert.deepEqual(sent, [1, 2])
  assert.equal(walk.travelling, false)
})

test('Passos livres só soam como madeira entre as duas cabeceiras de cada ponte', () => {
  for (const road of links) {
    const walk = new Roam()
    walk.reset(explore([road.i, road.j]))
    let wood = 0
    for (let n = 0; n < 200 && walk.index === 0; n++) {
      if (!walk.step(1 / 60, road.forward)) continue
      const near = Math.min(distance(walk.point, road.a), distance(walk.point, road.b))
      assert.equal(walk.onBridge, road.bridge && near > plaza)
      if (walk.onBridge) wood++
    }
    assert.equal(wood > 0, road.bridge)
  }
})

test('A área do personagem acompanha cabeça, pés e posição na vista superior', () => {
  const body = {
    head: pos(164, 407, 0.81),
    foot: pos(161, 498, 0.83),
    radius: 57,
    aerial: false,
    depth: 0.48,
  }
  assert.ok(onActor(body, 176, 421))
  assert.ok(onActor(body, 162, 495))
  assert.ok(!onActor(body, 92, 492))
  const aerial = { ...body, head: body.foot, radius: 23, aerial: true }
  assert.ok(onActor(aerial, 179, 498))
  assert.ok(!onActor(aerial, 161, 450))
  assert.ok(!onActor({ ...body, head: pos(164, 407, 1.1) }, 165, 410))
})

test('Arrasto, pinça e cancelamento não ativam placa. Toque e teclado continuam ativos', () => {
  const stage = new EventTarget()
  const events = new AbortController()
  guardClicks(stage as HTMLElement, events.signal)
  const send = (type: string, x: number, pointerId = 1, detail = 1) =>
    stage.dispatchEvent(
      Object.assign(new Event(type, { cancelable: true }), { clientX: x, clientY: 12, pointerId, detail }),
    )
  send('pointerdown', 10)
  send('pointermove', 49)
  send('pointerup', 10)
  assert.equal(send('click', 10), false)
  assert.equal(send('click', 10, 1, 0), true)
  send('pointerdown', 10)
  send('pointerdown', 25, 2)
  send('pointerup', 25, 2)
  send('pointerup', 10)
  assert.equal(send('click', 10), false)
  send('pointerdown', 10)
  send('pointercancel', 10)
  assert.equal(send('click', 10), false)
  send('pointerdown', 10)
  send('pointerup', 45)
  assert.equal(send('click', 45), false)
  send('pointerdown', 10)
  send('pointerup', 12)
  assert.equal(send('click', 12), true)
  events.abort()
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
