import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { test, type TestContext } from 'node:test'
import clock from '../server/clock'
import { home, read, requireContact, resume, submit, type Row } from '../server/db'
import { automaticSteps, circuitLaps, circuitTiles, lapBonus } from '../shared/circuit'
import { create, HOUR, join, view, type Game } from '../shared/game'

const ana = { id: 'a', name: 'Ana', email: 'ana@example.invalid', verified: false }
const bia = { ...ana, id: 'b', name: 'Bia', email: 'bia@example.invalid' }
const caio = { ...ana, id: 'c', name: 'Caio', email: 'caio@example.invalid' }
const code = 'ABCD2345ABCD'
const move = (version: number, steps: number) => ({
  code, version, requestId: randomUUID(), action: { type: 'advance', steps } as const,
})

async function database(t: TestContext, setup?: (game: Game) => void, city = false) {
  const sql = new DatabaseSync(':memory:')
  t.after(() => sql.close())
  sql.exec(readFileSync(new URL('../migrations/0001_banco.sql', import.meta.url), 'utf8'))
  const g = create(code, ana, { name: 'Circuito', hours: 1, rounds: 0, world: 'circuit' })
  g.circuit = city ? { city: { players: {} } } : {} // Salas históricas V13 a V16.
  for (const p of [ana, bia, caio]) {
    sql.prepare("INSERT INTO users(id,email,name,password,created) VALUES(?,?,?,'',0)").run(p.id, p.email, p.name)
  }
  sql.prepare('INSERT INTO rooms(code,state,updated) VALUES(?,?,0)').run(code, JSON.stringify(g))
  join(g, bia)
  join(g, caio)
  setup?.(g)
  sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(g), code)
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
  const row = () => sql.prepare('SELECT state,version,updated FROM rooms WHERE code=?').get(code) as Row
  const lobby = await read(db, code, 0)
  assert.equal(lobby.draws, undefined)
  const start = { code, version: lobby.version, action: { type: 'start' } } as const
  const playing = await submit(db, lobby, ana.id, start, 0)
  const reserve = circuitTiles.length * circuitLaps * g.players.length
  assert.equal(playing.draws?.length, g.circuit?.city?.die === 0 ? 4 * reserve : reserve)
  return { db, row, sql }
}

test('A alpha limpa salas e convites uma vez por versão, mantendo sessão e amigos', async (t) => {
  const { db, sql, row } = await database(t)
  const { state } = row()
  sql.exec(`
    INSERT INTO sessions VALUES ('teste','a',100);
    INSERT INTO friends VALUES ('a','b');
    INSERT INTO rooms(code,state,updated) SELECT 'antiga',json_set(state,'$.status','finished'),0 FROM rooms;
    INSERT INTO rooms(code,state,updated) SELECT 'espera',json_set(state,'$.status','lobby'),0 FROM rooms LIMIT 1;
    INSERT INTO invitations VALUES ('c','espera','a',0);
  `)
  const empty = async () => {
    for (const table of ['rooms', 'members', 'invitations'])
      assert.equal(sql.prepare('SELECT count(*) AS n FROM ' + table).get()?.n, 0)
    assert.equal(sql.prepare('SELECT count(*) AS n FROM users').get()?.n, 3)
    assert.equal(sql.prepare('SELECT user FROM sessions').get()?.user, ana.id)
    const account = await home(db, ana, 2)
    assert.deepEqual(account.contacts, [{ id: bia.id, name: bia.name, games: 0, friend: true }])
    await requireContact(db, ana.id, bia.id)
    await assert.rejects(requireContact(db, ana.id, caio.id), { status: 403 })
  }
  sql.exec(readFileSync(new URL('../migrations/0002_alpha.sql', import.meta.url), 'utf8'))
  await empty()
  const insert = sql.prepare('INSERT INTO rooms(code,state,updated,build) VALUES(?,?,0,?)')
  const publish = sql.prepare('UPDATE alpha SET build=? WHERE id=1')
  publish.run('primeira')
  insert.run(code, state, 'primeira')
  sql.prepare("INSERT INTO invitations VALUES ('c',?,'a',0)").run(code)
  publish.run('primeira')
  assert.equal(row().state, state)
  assert.equal(sql.prepare('SELECT count(*) AS n FROM invitations').get()?.n, 1)
  publish.run('segunda')
  await empty()
  assert.throws(() => insert.run(code, state, 'primeira'), /FOREIGN KEY/)
  insert.run(code, state, 'segunda')
  assert.equal(row().state, state)
})

test('Lançar, reabrir e confirmar em duas abas usa um único dado e um sorteio independente na chegada', async (t) => {
  const { db, row, sql } = await database(t, (g) => {
    g.circuit!.city!.die = 0
    g.players[0].pos = 11
    g.round = 4
  }, true)
  // A face 6 leva ao Porto. O segundo número escolhe o navio, o terceiro dá 2 para Bia.
  sql.prepare("UPDATE rooms SET state=json_set(state,'$.draws','501'||substr(json_extract(state,'$.draws'),4))").run()
  const first = await read(db, code, 1)
  const roll = { code, version: first.version, requestId: randomUUID(), action: { type: 'rollDie' } } as const
  const both = await Promise.all([first, await read(db, code, 1)].map((entry) => submit(db, entry, ana.id, roll, 1)))
  assert.deepEqual(both[0], both[1])
  const pending = await read(db, code, 2)
  assert.equal(pending.game.circuit!.city!.die, 6)
  assert.equal(pending.game.circuit!.last, undefined)
  assert.equal(pending.game.deadline, HOUR)
  assert.ok(!('draws' in view(pending.game, bia.id, pending.version)))
  assert.deepEqual(await submit(db, pending, ana.id, roll, 2), both[0])
  const command = move(pending.version, 6)
  const [a, b] = await Promise.all([pending, await read(db, code, 2)].map((entry) => submit(db, entry, ana.id, command, 3)))
  assert.deepEqual(a, b)
  assert.equal(a.game.circuit!.last!.result.event, 'ship')
  assert.equal(a.game.players[0].pos, 18)
  assert.equal(a.game.players[0].cash, 23)
  const saved = row()
  assert.deepEqual(await submit(db, await read(db, code, 4), ana.id, command, 4), a)
  assert.deepEqual(row(), saved)
  const next = await read(db, code, HOUR + 3)
  assert.equal(next.game.circuit!.last!.steps, 2)
  assert.equal(next.game.circuit!.last!.automatic, true)
  assert.equal(next.game.circuit!.last!.n, 2)
})

test('O sorteio da chegada e o bônus de volta persistem em uma só gravação', async (t) => {
  const { db, row } = await database(t, (g) => {
    g.players[0].pos = circuitTiles.length - 1
  })
  t.mock.method(crypto, 'getRandomValues', () => assert.fail('O sorteio do turno já foi salvo no início.'))
  const first = await read(db, code, 0)
  const second = await read(db, code, 0)
  assert.equal(first.draws, second.draws)
  assert.ok(!('draws' in first.game))
  const expected = circuitTiles[3].outcomes[Number(first.draws![0])]
  const cash = first.game.players[0].cash
  const draw = move(first.version, 4)
  const [a, b] = await Promise.all([submit(db, first, ana.id, draw, 1), submit(db, second, ana.id, draw, 1)])
  assert.deepEqual(a, b)
  for (const candidate of [first, second, a, b]) assert.deepEqual(candidate.game.circuit!.last!.result, expected)
  assert.equal(a.version, draw.version + 1)
  const { last } = a.game.circuit!
  assert.equal(last!.n, 1)
  assert.equal(last!.to, 3)
  assert.equal(last!.bonus, lapBonus)
  assert.equal(circuitTiles[3].kind, 'luck')
  assert.ok(circuitTiles[3].outcomes.some((o) => o.coins === last!.result.coins && o.text === last!.result.text))
  assert.equal(a.game.players[0].cash, cash + lapBonus + last!.result.coins)
  const snapshot = row()
  const fresh = await read(db, code, 2)
  assert.deepEqual(await submit(db, fresh, ana.id, draw, 2), a)
  await assert.rejects(submit(db, fresh, ana.id, move(draw.version, 4), 2), { status: 409 })
  assert.deepEqual(row(), snapshot)
  const summary = (await home(db, bia, 2)).rooms[0]
  assert.equal(summary.world, 'circuit')
  assert.equal(summary.laps, 1)
  assert.equal(summary.winner, null)
  const visible = view(fresh.game, bia.id, fresh.version)
  assert.ok(!('receipts' in visible || 'draws' in visible || 'draws' in summary))
  assert.ok(!JSON.stringify(visible).includes(first.draws!))
})

test('O relógio, a sala e o perfil resolvem o mesmo prazo sem repetir a jogada', async (t) => {
  const { db, row } = await database(t, (g) => {
    g.players[0].pos = circuitTiles.length + 3 - automaticSteps
  })
  t.mock.method(crypto, 'getRandomValues', () => assert.fail('O relógio deve usar a sequência salva.'))
  const now = HOUR + 10
  t.mock.method(Date, 'now', () => now)
  const before = row()
  const manual = await read(db, code, HOUR - 1)
  const expected = circuitTiles[3].outcomes[Number(manual.draws![0])]
  const [account, current] = await Promise.all([
    home(db, bia, now),
    read(db, code, now),
    clock.scheduled({} as ScheduledController, { DB: db }),
  ])
  assert.equal(current.version, before.version + 1)
  assert.equal(current.game.circuit!.last!.automatic, true)
  assert.equal(current.game.circuit!.last!.n, 1)
  assert.equal(current.game.players[0].pos, 3)
  assert.deepEqual(current.game.circuit!.last!.result, expected)
  // O pedido começou antes do prazo, mas o relógio gravou primeiro.
  const pending = move(before.version, automaticSteps)
  await assert.rejects(submit(db, manual, ana.id, pending, HOUR - 1), { status: 409 })
  assert.deepEqual(manual.game.circuit!.last!.result, expected)
  assert.equal(manual.game.circuit!.last!.automatic, false)
  assert.equal(account.rooms[0].current.id, bia.id)
  assert.equal(account.rooms[0].deadline, 2 * HOUR)
  assert.deepEqual(await resume(db, before, now), current)
  await assert.rejects(submit(db, current, ana.id, move(before.version, 3), now), { status: 409 })
  const final = await read(db, code, 1000 * HOUR)
  assert.equal(final.version, current.version + 1)
  assert.equal(final.game.status, 'finished')
  assert.equal(final.game.deadline, null)
  assert.equal(final.game.players[0].laps, 3)
  assert.ok(!('draws' in JSON.parse(row().state)))
  assert.deepEqual(await read(db, code, 2000 * HOUR), final)
})

test('Uma sala iniciada sem sequência privada recebe a mesma sorte em duas retomadas', async (t) => {
  const { db, row, sql } = await database(t)
  const initial = await read(db, code, 1)
  const moved = await submit(db, initial, ana.id, move(initial.version, 2), 1)
  sql.prepare("UPDATE rooms SET state=json_remove(state,'$.draws') WHERE code=?").run(code)
  const previous = row()
  const [first, second] = await Promise.all([resume(db, previous, 2), resume(db, previous, 2)])
  assert.deepEqual(first, second)
  assert.equal(first.version, previous.version + 1)
  assert.deepEqual(first.game, moved.game)
  assert.deepEqual(first.receipts, moved.receipts)
  const draw = move(first.version, 3)
  const result = await submit(db, second, bia.id, draw, 3)
  assert.deepEqual(result.game.circuit!.last!.result, circuitTiles[3].outcomes[Number(first.draws![1])])
})

test('A terceira volta encerra a sala e o perfil registra quem empatou em saldo e progresso', async (t) => {
  const { db, row } = await database(t, (g) => {
    Object.assign(g.players[0], { laps: 2, pos: circuitTiles.length - 1, cash: 10 })
    for (const p of g.players.slice(1)) Object.assign(p, { laps: 2, pos: 15, cash: 50 })
  })
  const game = await read(db, code, 0)
  const finish = move(game.version, 1)
  const result = await submit(db, game, ana.id, finish, 1)
  const snapshot = row()
  assert.ok(!('draws' in JSON.parse(snapshot.state)))
  assert.equal(result.game.status, 'finished')
  assert.equal(result.game.deadline, null)
  const summary = (await home(db, caio, HOUR)).rooms[0]
  assert.equal(summary.laps, 3)
  assert.equal(summary.winner?.id, bia.id)
  assert.deepEqual(summary.winners, [{ id: bia.id, name: bia.name }, { id: caio.id, name: caio.name }])
  assert.deepEqual(await submit(db, await read(db, code, HOUR), ana.id, finish, HOUR), result)
  assert.deepEqual(row(), snapshot)
})

test('O canto noturno consome a ação uma vez e mantém o alvo ao reabrir ou repetir a confirmação', async (t) => {
  const { db, row } = await database(t, (g) => {
    g.round = 4
    g.circuit!.city!.players.a = { hand: ['jam', 'boat'] }
  }, true)
  const [a, b] = await Promise.all([read(db, code, 0), read(db, code, 0)])
  const request = { ...move(a.version, 3), action: { type: 'advance', steps: 3, target: 'c', power: 'jam' } } as const
  const roll = Number(a.draws![0])
  t.mock.method(crypto, 'getRandomValues', () => assert.fail('A sequência já foi gravada.'))
  const [first, retry] = await Promise.all([submit(db, a, 'a', request, 1), submit(db, b, 'a', request, 1)])
  assert.deepEqual(retry, first)
  assert.equal(first.version, request.version + 1)
  assert.equal(first.game.circuit!.last!.result.event, ['urutau', 'matinta', 'owl'][Math.floor(roll / 2)])
  assert.deepEqual(first.game.circuit!.city!.players.a.hand, ['boat'])
  assert.equal(first.game.circuit!.city!.players.c.jam, ana.name)
  const snapshot = row()
  const fresh = await read(db, code, 2)
  assert.deepEqual(await submit(db, fresh, 'a', request, 2), first)
  assert.deepEqual(row(), snapshot)
  assert.ok(!('draws' in view(fresh.game, 'b', fresh.version)))
  const end = await read(db, code, 1000 * HOUR)
  assert.equal(end.game.status, 'finished')
  assert.equal(end.draws, undefined)
  assert.deepEqual(end.game.circuit!.city!.players.a.hand.includes('boat'), true)
})
