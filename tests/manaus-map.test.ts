import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bridge, coast, forest, geography, links, places, rivers, routes } from '../shared/manaus/map'
import type { Point } from '../shared/manaus/model'

function inside({ x, z }: Point, polygon: Point[]) {
  let result = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j]
    if ((a.z > z) !== (b.z > z) && x < a.x + (b.x - a.x) * (z - a.z) / (b.z - a.z)) result = !result
  }
  return result
}

test('Manaus conserva o Centro ao sul, a ponte a oeste e a reserva sem lotes a nordeste', () => {
  assert.equal(new Set(places.map((place) => place.key)).size, places.length)
  for (const [index, place] of places.entries()) {
    assert.equal(place.id, index)
    assert.ok(place.lat > -3.3 && place.lat < -2.9 && place.lon > -60.22 && place.lon < -59.79)
    assert.ok(Number.isFinite(place.x) && Number.isFinite(place.z))
    if (inside(place, forest)) assert.equal(place.protected, true)
    if (place.protected) {
      assert.equal(place.price, undefined)
      assert.equal(place.sector, undefined)
    } else {
      assert.ok(place.sector && place.price && place.price > 0)
    }
  }
  const [largo, , teatro, porto, mercado, ponta, ponte, arena, aeroporto, musa, ducke, encontro] = places
  assert.equal(largo.key, 'largo')
  assert.ok(teatro.z < largo.z && largo.z < mercado.z && largo.z < porto.z)
  assert.ok(ponta.x < ponte.x && ponte.x < porto.x && ponte.z < porto.z)
  assert.ok(aeroporto.x < arena.x && aeroporto.z < arena.z && arena.z < teatro.z)
  assert.ok(musa.x > arena.x && musa.z < arena.z && ducke.z < musa.z)
  assert.ok(inside(musa, forest) && inside(ducke, forest))
  assert.ok(encontro.x > porto.x && !inside(encontro, geography.land))
  assert.ok(bridge[0].x > bridge.at(-1)!.x && bridge[0].z < bridge.at(-1)!.z)
  assert.ok(coast.length > 2 && rivers.some((river) => river.name.includes('Mindu')))
  assert.ok(geography.license.includes('odbl'))
  for (const name of ['Avenida Constantino Nery', 'Avenida Djalma Batista', 'Avenida das Torres']) {
    assert.ok(links.filter((link) => link.name === name).length >= 2, name)
  }
})

test('Com dois pontos de deslocamento dá para parar na feira e seguir ao Porto ou escolher outro setor', () => {
  const options = routes(0, 2, false)
  assert.ok(places[1].experiences.includes('feira'))
  assert.equal(places[1].sector, 'comércio')
  assert.ok(options.some((route) => route.path.join() === '0,1' && route.cost === 1 && !route.fare))
  assert.ok(options.some((route) => route.path.join() === '0,1,3' && route.cost === 2 && !route.fare))
  assert.ok(routes(1, 1, false).some((route) => route.path.join() === '1,3'))
  const sectors = new Set(options.map((route) => places[route.path.at(-1)!].sector))
  assert.ok(sectors.has('hotelaria') && sectors.has('transporte'))
  assert.deepEqual(routes(0, 0, false), [])
  assert.deepEqual(routes(-1, 12, false), [])
})

const pair = (a: number, b: number) => Math.min(a, b) * places.length + Math.max(a, b)
const edges = new Map(links.map((link) => [pair(link.a, link.b), link]))

test('Cada trecho é único e reversível, e só os ramais da cheia fecham na vazante', () => {
  assert.equal(edges.size, links.length)
  assert.ok(links.filter((link) => link.floodOnly).length >= 2)
  for (const link of links) {
    assert.notEqual(link.a, link.b)
    assert.ok(Number.isInteger(link.cost) && link.cost > 0)
    assert.ok(Number.isInteger(link.fare) && link.fare >= 0)
    if (link.mode === 'barco') assert.ok(places[link.a].port && places[link.b].port)
    else assert.ok(!link.fare && !link.floodOnly)
    for (const [from, to] of [[link.a, link.b], [link.b, link.a]]) {
      for (const flood of [true, false]) {
        const direct = routes(from, link.cost, flood).find((r) => r.path.length === 2 && r.path[1] === to)
        assert.equal(!!direct, flood || !link.floodOnly, link.name)
      }
    }
  }
  for (const { id } of places) {
    assert.ok(routes(id, 2, false).some((route) => !route.fare))
    const free = routes(id, places.length, false).filter((route) => !route.fare)
    assert.equal(new Set(free.map((route) => route.path.at(-1))).size, places.length - 1)
  }
})

test('As rotas incluem o menor trajeto e a menor tarifa para cada saldo de deslocamento', () => {
  for (const flood of [false, true]) for (const { id: from } of places) {
    // A tabela de custos não usa o roteador. A cada ponto, permite manter a
    // posição anterior ou somar o preço do último trecho em cada sentido.
    const fares = Array.from({ length: 17 }, () => places.map(() => Infinity))
    fares[0][from] = 0
    for (let budget = 1; budget <= 16; budget++) {
      const current = fares[budget] = [...fares[budget - 1]]
      for (const { a, b, cost, fare, floodOnly } of links) {
        if (cost > budget || (floodOnly && !flood)) continue
        current[b] = Math.min(current[b], fares[budget - cost][a] + fare)
        current[a] = Math.min(current[a], fares[budget - cost][b] + fare)
      }
      const options = routes(from, budget, flood)
      for (const { path, cost, fare } of options) {
        assert.equal(path[0], from)
        assert.ok(path.length >= 2 && cost <= budget)
        assert.equal(new Set(path).size, path.length)
        let total = 0, price = 0
        for (let i = 1; i < path.length; i++) {
          const link = edges.get(pair(path[i - 1], path[i]))
          assert.ok(link && (flood || !link.floodOnly))
          total += link.cost
          price += link.fare
        }
        assert.equal(cost, total)
        assert.equal(fare, price)
      }
      for (const { id: to } of places) {
        if (to === from) continue
        const choices = options.filter((route) => route.path.at(-1) === to)
        assert.ok(choices.length <= 2)
        assert.equal(new Set(choices.map((route) => route.path.join())).size, choices.length)
        assert.equal(Math.min(...choices.map((route) => route.fare)), current[to])
        if (Number.isFinite(current[to])) {
          assert.equal(choices[0].cost, fares.findIndex((row) => Number.isFinite(row[to])))
        }
      }
    }
  }
})
