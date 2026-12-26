import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { test, type TestContext } from 'node:test'
import clock from '../server/clock'
import { home, read, resume, submit, type Row } from '../server/db'
import type { ActionRequest } from '../shared/api'
import { act, create, HOUR, isCity, join, rent, view, type Game, type Room } from '../shared/game'
import { api } from '../src/client'

const ana = { id: 'a', name: 'Ana', email: 'ana@example.invalid', verified: false }
const bia = { id: 'b', name: 'Bia' }
function room(code: string, start = 0) {
  const g = create(code, ana, { name: 'Sala de teste', hours: 12, rounds: 8 })
  join(g, bia)
  act(g, ana.id, { type: 'start' }, start)
  return g
}

// Usa o esquema e os gatilhos do D1 em memória, com a parte da interface usada pelas consultas.
function database(t: TestContext) {
  const sql = new DatabaseSync(':memory:')
  t.after(() => sql.close())
  sql.exec(readFileSync(new URL('../migrations/0001_banco.sql', import.meta.url), 'utf8'))
  for (const { id, name } of [ana, bia])
    sql.prepare('INSERT INTO users(id,email,name,password,created) VALUES(?,?,?,\'\',0)')
      .run(id, id + '@example.invalid', name)
  const db = {
    prepare(query: string) {
      const statement = sql.prepare(query)
      let args: SQLInputValue[] = []
      return {
        bind(...values: SQLInputValue[]) {
          args = values
          return this
        },
        first: () => statement.get(...args),
        all: () => ({ results: statement.all(...args) }),
        run: () => ({ meta: statement.run(...args) }),
      }
    },
    batch: (queries: { all(): unknown }[]) => queries.map((q) => q.all()),
  } as unknown as D1Database
  const insert = (g: Game) =>
    sql.prepare('INSERT INTO rooms(code,state,updated) VALUES(?,?,0)').run(g.code, JSON.stringify(g))
  const row = (code: string) =>
    sql.prepare('SELECT state,version,updated FROM rooms WHERE code=?').get(code) as Row
  return { db, insert, row }
}

test('Consultas simultâneas recuperam três dias e uma proposta vencida em uma única gravação', async (t) => {
  const { db, insert, row } = database(t)
  const g = room('ABCD2345ABCD')
  g.lots[1] = { owner: ana.id, level: 0 }
  act(g, bia.id, {
    type: 'propose',
    to: ana.id,
    give: { cash: 180, tiles: [] },
    want: { cash: 0, tiles: [1] },
  }, 1)
  insert(g)
  const stale = row(g.code)
  const now = 72 * HOUR + 1
  const [account, current] = await Promise.all([home(db, ana, now), read(db, g.code, now)])
  assert.equal(current.version, 2)
  assert.equal(current.game.last?.n, 6)
  assert.equal(current.game.deadline, 84 * HOUR)
  assert.equal(account.rooms[0].updated, now)
  assert.equal(account.rooms[0].pendingProposals, 0)
  assert.equal(account.rooms[0].deadline, current.game.deadline)
  assert.deepEqual(await resume(db, stale, now), await read(db, g.code, now))
  assert.equal(row(g.code).version, 2)
  const finished = await read(db, g.code, 240 * HOUR)
  assert.equal(finished.game.status, 'finished')
  assert.equal(finished.version, 3)
  assert.deepEqual(await read(db, g.code, 300 * HOUR), await read(db, g.code, 240 * HOUR))
})

test('A API e o Worker acertam o aluguel e o fechamento uma única vez em salas V9, V10 e V11', async (t) => {
  const { db, insert, row } = database(t)
  const deadline = 12 * HOUR
  t.mock.method(Date, 'now', () => deadline)
  const rooms = ([9, 10, 11] as const).map((edition, i) => {
    const g = room('ABCD2345ABC' + 'DEF'[i])
    g.round = 3
    g.turn = 1
    g.lots[2] = { owner: ana.id, level: 0 }
    const previous = { closed: 2, visits: [4], demand: { 2: 114 }, last: [] }
    if (edition === 9) delete g.market
    else if (edition === 10) g.market = previous
    else Object.assign(g.market!, previous)
    act(g, bia.id, { type: 'roll' }, 1, () => 0)
    act(g, bia.id, { type: 'route', way: 0 }, 2)
    assert.equal(g.stage, 'rent')
    insert(g)
    return { edition, g }
  })
  const [account, entries] = await Promise.all([
    home(db, ana, deadline),
    Promise.all(rooms.map(({ g }) => read(db, g.code, deadline))),
    clock.scheduled({} as ScheduledController, { DB: db }),
  ])
  assert.equal(account.rooms.length, 3)
  for (const [i, { edition, g }] of rooms.entries()) {
    const saved = row(g.code)
    const current: Game = JSON.parse(saved.state)
    const visible = view(entries[i].game, bia.id, entries[i].version)
    const summary = account.rooms.find((room) => room.code === g.code)
    assert.equal(saved.version, 2)
    assert.equal(visible.version, saved.version)
    assert.equal(visible.deadline, deadline * 2)
    assert.equal(visible.round, 4)
    assert.equal(summary?.deadline, visible.deadline)
    assert.equal(summary?.round, visible.round)
    assert.deepEqual(visible.market, current.market)
    assert.deepEqual(visible.players, current.players)
    assert.equal(isCity(visible), edition === 11)
    if (edition === 9) assert.ok(!('market' in current))
    else {
      assert.equal(current.market!.closed, 3)
      assert.deepEqual(current.market!.visits, [])
      assert.equal(current.market!.demand[2], 118)
      if (edition === 10) {
        assert.ok(!('rules' in current.market!))
        assert.equal(current.market!.last[0].income, 19)
      } else {
        assert.equal(current.market!.rules, 11)
        assert.equal(current.market!.last[0].income, 23)
      }
    }
    // Na rodada 3 não há novo crédito por assento. A demanda anterior fixa o aluguel.
    const balances = { 9: [1855, 1745], 10: [1882, 1737], 11: [1886, 1737] }
    assert.deepEqual(current.players.map((p) => p.cash), balances[edition])
    const income = current.market?.last[0].income ?? 0
    assert.equal(current.players[0].cash, g.players[0].cash + rent(g, 2) + income)
    assert.equal(current.players[1].cash, g.players[1].cash - rent(g, 2))
    await read(db, g.code, deadline + 1)
    assert.deepEqual(row(g.code), saved)
  }
})

test('O Worker resolve até 18 salas por vez, inclusive desafios que terminam antes do turno', async (t) => {
  const { db, insert, row } = database(t)
  t.mock.method(Date, 'now', () => 13 * HOUR)
  const overdue = room('ABCD2345ABCD')
  insert(overdue)
  const games = Array.from({ length: 18 }, (_, i) => {
    const start = 12 * HOUR
    const g = room('ABCD2345ABC' + 'EFGHJKLMNPQRSTUVWX'[i], start)
    act(g, ana.id, { type: 'roll', free: true }, start, () => 0)
    act(g, ana.id, { type: 'route', way: 0 }, start)
    act(g, ana.id, { type: 'step', index: 1 }, start)
    act(g, ana.id, { type: 'visit', mode: 'race' }, start)
    insert(g)
    return g
  })
  await clock.scheduled({} as ScheduledController, { DB: db })
  assert.equal(row(overdue.code).version, 2)
  assert.equal(games.filter((g) => row(g.code).version === 2).length, 17)
  await clock.scheduled({} as ScheduledController, { DB: db })
  for (const g of games) {
    const saved = row(g.code)
    const current: Game = JSON.parse(saved.state)
    assert.equal(saved.version, 2)
    assert.equal(current.race?.closed, true)
    assert.equal(current.race?.winner, undefined)
    assert.equal(current.deadline, g.race!.ends + 12 * HOUR)
  }
})

test('Uma resposta perdida depois da gravação repete a chave, sem lançar o dado duas vezes', async (t) => {
  const { db, insert, row } = database(t)
  const g = room('ABCD2345ABCD')
  insert(g)
  const requests: ActionRequest[] = []
  t.mock.method(globalThis, 'fetch', async (_url: string, options: RequestInit) => {
    const request: ActionRequest = JSON.parse(String(options.body))
    requests.push(request)
    const result = await submit(db, await read(db, g.code, 1), ana.id, request, 1)
    if (requests.length === 1) throw new Error('Resposta perdida.')
    return Response.json(view(result.game, ana.id, result.version))
  })
  const result = await api<Room>('act', { code: g.code, version: 1, action: { type: 'roll', dice: 1 } })
  assert.equal(requests.length, 2)
  assert.ok(requests[0].requestId)
  assert.deepEqual(requests[0], requests[1])
  assert.equal(row(g.code).version, 2)
  assert.equal(result.last?.n, 1)
  assert.equal(result.players[0].cash, 1825)
  assert.ok(!('receipts' in result))
})
