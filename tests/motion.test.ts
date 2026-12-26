import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as T from 'three'
import { board, colors, type Player } from '../shared/game'
import { toward, attraction } from '../shared/attractions'
import { journeys } from '../shared/routes'
import { kit } from '../src/world/model'
import { landscape } from '../src/world/scenery'
import { neighbors } from '../src/world/frontage'
import { doorsteps, nodes } from '../src/world/streets'
import { frameCadence, journeyPose, parade, pathProgress } from '../src/world/motion'
import { character } from '../src/world/characters'

test('Dois jogadores com o mesmo animal conservam o rosto e usam as próprias cores nos acessórios', () => {
  const k = kit()
  const scene = new T.Scene()
  function palette(group: T.Group) {
    const result: number[] = []
    const shade = new T.Color()
    group.traverse((part) => {
      if (!(part instanceof T.InstancedMesh)) return
      for (let i = 0; i < part.count; i++) {
        part.getColorAt(i, shade)
        result.push(shade.getHex())
      }
    })
    return result
  }
  try {
    for (const species of colors.keys()) {
      const other = (species + 1) % colors.length
      const original = character(k, scene, species)
      const duplicate = character(k, scene, species, other)
      assert.deepEqual(palette(original.head), palette(duplicate.head))
      const first = new T.Color(colors[species]).getHex()
      const second = new T.Color(colors[other]).getHex()
      const parts = palette(original.body)
      assert.ok(parts.includes(first))
      assert.deepEqual(palette(duplicate.body), parts.map((color) => (color === first ? second : color)))
    }
  } finally {
    k.dispose()
  }
})

test('A caminhada acelera e freia sem prolongar o trajeto entre praças', () => {
  assert.equal(pathProgress(0, 2), 0)
  assert.ok(pathProgress(0.1, 2) < 0.1)
  assert.equal(pathProgress(1, 2), 1)
  assert.ok(pathProgress(1.9, 2) > 1.9)
  assert.equal(pathProgress(2, 2), 2)
  let previous = 0
  for (let step = 1; step <= 200; step++) {
    const distance = pathProgress(step / 100, 2)
    assert.ok(distance > previous)
    previous = distance
  }
})

test('Movimento reduzido devolve o corpo ao repouso durante a passada e o aceno', () => {
  const k = kit()
  try {
    const actor = character(k, new T.Scene(), 0)
    const first = { dt: 1 / 60, time: 2, yaw: 0, reduced: false }
    actor.pose({ ...first, walking: true, stride: Math.PI })
    assert.ok(actor.limbs.some(({ foot }) => foot.position.y > 0.282))
    actor.pose({ ...first, gesture: 'wave', progress: 0.5 })
    assert.ok(actor.limbs.some(({ arm }) => arm.rotation.z > 1))
    actor.pose({ ...first, reduced: true, yaw: 2, gesture: 'wave', progress: 0.5 })
    assert.equal(actor.outer.rotation.y, 2)
    assert.equal(actor.body.position.y, 0.115)
    assert.ok(
      actor.limbs.every(({ foot, arm }) => foot.position.y === 0.282 && Math.abs(arm.rotation.z) < 0.1),
    )
  } finally {
    k.dispose()
  }
})

test('A cadência acompanha a tela até 60 Hz e diminui em repouso', () => {
  for (const hz of [30, 60, 90, 120, 144]) {
    for (const [active, reduced, fps] of [
      [true, false, 60],
      [false, false, 30],
      [false, true, 15],
    ] as const) {
      const draw = frameCadence()
      let frames = 0
      for (let n = 0; n < hz; n++) {
        if (draw((1000 * n) / hz + (n % 2) * 0.32, active, reduced)) frames++
      }
      assert.equal(frames, Math.min(hz, fps), 'Tela de ' + hz + ' Hz, meta de ' + fps)
    }
  }
  const draw = frameCadence()
  assert.ok(draw(0, false, true))
  assert.ok(draw(16.7, true, true))
  assert.ok(draw(120000, true, false))
  assert.ok(!draw(120002, true, false))
})

function closest(tile: number, places: number[]) {
  const limit = attraction(tile, 2).amount
  const moves = places
    .map((from, i) => ({ from, id: String(i), path: toward(from, tile, limit) }))
    .filter((m) => m.path.length && (tile === 2 || m.id === '1'))
  const players: Player[] = places.map((from, color) => ({
    id: String(color),
    name: 'Visitante ' + color,
    out: false,
    color,
    cash: 1800,
    pos: moves.find((m) => m.id === String(color))?.path.at(-1) ?? from,
  }))
  const pose = parade({ owner: '0', tile, moves, level: 2, serial: 1, detail: '' }, players)
  let min = Infinity
  for (let t = 0; t <= 270; t++) {
    const occupied = [...doorsteps]
    for (const p of players) {
      const { point } = pose(p.id, t / 270)!
      for (const other of occupied) min = Math.min(min, (point.x - other.x) ** 2 + (point.z - other.z) ** 2)
      occupied.push(point)
    }
  }
  return Math.sqrt(min)
}
test('Concertos e bondinhos de seis participantes deixam os moradores e os demais jogadores livres', () => {
  for (const i of board.keys()) {
    for (const places of [
      [2, i, i, i, i, i],
      [2, i, (i + 1) % 36, (i + 2) % 36, (i + 3) % 36, (i + 4) % 36],
      [i, i, i, i, i, i],
    ])
      assert.ok(closest(2, places) > 1, 'Concerto a partir de ' + places)
    // O dono dos Arcos pode reformar de outra praça, inclusive uma no caminho do passageiro.
    for (const via of [i, ...toward(i, 22, attraction(22, 2).amount)]) {
      for (const places of [
        [via, i, i, i, i, i],
        [via, i, via, via, via, via],
        [via, i, 22, 22, 22, 22],
      ])
        assert.ok(closest(22, places) > 1, 'Bondinho a partir de ' + places)
    }
  }
})

test('As viagens passam por mar aberto ou acima do cenário, com embarque e pouso livres', () => {
  const k = kit(),
    scene = new T.Scene()
  const city = landscape(k, scene, () => new T.Texture())
  try {
    const skyline = new T.Box3().setFromObject(city.town).max.y
    assert.equal(city.roofs.length, board.length)
    assert.ok(city.roofs[2] > 4)
    for (const id of Object.keys(journeys)) {
      const tile = Number(id)
      const boat = journeys[tile].vehicle === 'boat'
      for (let i = 0; i <= 200; i++) {
        const { point } = journeyPose(tile, i / 200)
        if (!boat && point.y > skyline + 1) continue
        for (const lot of city.lots.occupied) {
          const clearance = (boat ? 5 : 2) + lot.r
          assert.ok(
            (point.x - lot.pos.x) ** 2 + (point.z - lot.pos.z) ** 2 > clearance ** 2,
            lot.kind + ' na rota ' + id,
          )
        }
      }
    }
  } finally {
    city.dispose()
    k.dispose()
  }
})

test('Após o aceno o morador retoma a pose original, inclusive quando a câmera troca de bairro', () => {
  const k = kit(),
    scene = new T.Scene()
  try {
    const greet = neighbors(k, scene)
    const positions = () =>
      scene.children[0].children.map((m) => {
        const mesh = m as T.InstancedMesh
        return mesh.instanceMatrix.array.slice(0, mesh.count * 16)
      })
    k.cull(nodes[2], nodes[2], false)
    const start = positions()
    greet(2, nodes[2], 0.5)
    assert.notDeepEqual(positions(), start)
    k.cull(nodes[19], nodes[19], false)
    greet(19, nodes[19], 0.42)
    k.cull(nodes[2], nodes[2], false)
    greet(-1, nodes[2], 1)
    assert.deepEqual(positions(), start)
  } finally {
    k.dispose()
  }
})
