import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join as joinPath } from 'node:path'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { test, type TestContext } from 'node:test'
import clock from '../server/clock'
import { home, read, resume, save, submit, type Row } from '../server/db'
import { act, create, HOUR, join, log, RuleError, view, type Action, type Game } from '../shared/game'
import { playDemo, practice } from '../src/client'

const ana = { id: 'ana', name: 'Ana', email: 'ana@example.invalid', verified: false }
const bia = { id: 'bia', name: 'Bia', email: 'bia@example.invalid', verified: false }
const options = { name: 'Encontro', hours: 1, rounds: 8 }
const code = 'MANA2345ABCD'
const buy = { type: 'invest', tile: 1, operation: 'buy' } as const
const feira = { type: 'experience', activity: 'feira', choice: 0 } as const
const walk: Action = { type: 'move', path: [0, 1] }
const end = { type: 'end' } as const
const casarao = { type: 'project', project: 'casarao' } as const

// Usa o SQL do D1. Fechar e reabrir o arquivo elimina todas as referências da conexão anterior.
function database(t: TestContext, guests = [bia]) {
  const file = joinPath(tmpdir(), 'bdi-' + randomUUID() + '.sqlite')
  let sql = new DatabaseSync(file)
  t.after(() => {
    sql.close()
    unlinkSync(file)
  })
  sql.exec(readFileSync(new URL('../migrations/0001_banco.sql', import.meta.url), 'utf8'))
  for (const p of [ana, ...guests])
    sql.prepare("INSERT INTO users(id,email,name,password,created) VALUES(?,?,?,'',0)")
      .run(p.id, p.email, p.name)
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
  async function start(g: Game) {
    sql.prepare('INSERT INTO rooms(code,state,updated) VALUES(?,?,0)').run(g.code, JSON.stringify(g))
    const entry = await read(db, g.code, 0)
    for (const p of guests) join(entry.game, p)
    act(entry.game, ana.id, { type: 'start' }, 0)
    await save(db, entry, 0)
    return entry
  }
  const row = (id = code) =>
    sql.prepare('SELECT state,version,updated FROM rooms WHERE code=?').get(id) as Row
  function reconnect() {
    sql.close()
    sql = new DatabaseSync(file)
  }
  return { db, start, row, reconnect }
}

const city = () => create(code, ana, { ...options, world: 'manaus', rounds: 0 })
const request = (version: number, action: Action) => ({ code, version, action, requestId: randomUUID() })

test('Reabrir o banco preserva o caminho, a compra, a visita e o recibo de cada jogador', async (t) => {
  const { db, start, row, reconnect } = database(t)
  const initial = await start(city())
  assert.equal(initial.game.rounds, 0)
  assert.equal(initial.game.stage, 'explore')
  assert.equal(initial.game.manaus!.version, 2)
  assert.equal(initial.game.manaus!.remaining, 8)
  assert.equal(initial.game.manaus!.actions, 4)
  await assert.rejects(submit(db, initial, ana.id, request(initial.version, { type: 'roll' }), 1), RuleError)
  const move = request(initial.version, walk)
  const moved = await submit(db, initial, ana.id, move, 2)
  const budget = moved.game.manaus!.remaining
  assert.equal(budget, 7)
  reconnect()
  const restored = await read(db, code, 3)
  assert.equal(restored.game.players[0].pos, 1)
  assert.equal(restored.game.manaus!.remaining, budget)
  assert.equal(restored.game.manaus!.actions, 4)
  assert.deepEqual(restored.game.manaus!.journey?.path, [0, 1])
  const checkpoint = row()
  const replay = await submit(db, restored, ana.id, move, 3)
  assert.equal(replay.version, move.version + 1)
  assert.deepEqual(row(), checkpoint)
  await assert.rejects(submit(db, restored, ana.id, { ...move, action: buy }, 3), { status: 409 })

  // Dois pedidos leram a mesma versão antes do débito e reapresentam a mesma compra.
  const purchase = request(restored.version, buy)
  const available = restored.game.players[0].cash
  const stale = await read(db, code, 4)
  const [bought, duplicate] = await Promise.all([
    submit(db, restored, ana.id, purchase, 4),
    submit(db, stale, ana.id, purchase, 4),
  ])
  assert.equal(row().version, purchase.version + 1)
  assert.equal(bought.game.lots[1].owner, ana.id)
  assert.equal(bought.game.players[0].cash, available - 220)
  assert.equal(bought.game.manaus!.actions, 2)
  assert.deepEqual(duplicate.game.players, bought.game.players)
  assert.deepEqual(duplicate.game.manaus, bought.game.manaus)
  const cash = bought.game.players[0].cash
  const visit = request(bought.version, feira)
  await submit(db, bought, ana.id, visit, 5)
  reconnect()
  const after = await read(db, code, 6)
  assert.equal(after.game.players[0].cash, cash + 40)
  assert.equal(after.game.manaus!.actions, 1)
  assert.equal(after.game.manaus!.remaining, budget)
  assert.equal(after.game.manaus!.visited, 'feira')
  assert.deepEqual(after.game.manaus!.journals[ana.id].discoveries, ['feira'])
  assert.equal(after.game.manaus!.journals[ana.id].reputation, 1)
  const pass = request(after.version, end)
  const next = await submit(db, after, ana.id, pass, 7)
  assert.equal(next.game.manaus!.actions, 4)
  assert.equal(next.game.manaus!.remaining, 8)
  const second = await submit(db, next, bia.id, request(next.version, walk), 8)
  const saved = row()
  reconnect()
  const resumed = await submit(db, await read(db, code, 9), ana.id, pass, 9)
  assert.equal(resumed.game.turn, 1)
  assert.deepEqual(resumed.game.manaus, second.game.manaus)
  assert.deepEqual(row(), saved)
  assert.deepEqual(Object.keys(resumed.receipts).sort(), [ana.id, bia.id])
  assert.ok(!('receipts' in view(resumed.game, bia.id, resumed.version)))
  await assert.rejects(submit(db, resumed, ana.id, visit, 10), { status: 409 })
})

test('Duas pessoas disputam a versão e uma gravação atrasada não recoloca quem foi removido', async (t) => {
  const { db, start, row, reconnect } = database(t)
  const host = await start(city())
  const guest = await read(db, code, 1)
  const version = host.version
  const orders = [
    { entry: host, id: ana.id, action: walk },
    { entry: guest, id: bia.id, action: { type: 'rules', rules: { reserve: 713, buy: false } } },
  ] as const
  const replies = await Promise.allSettled(
    orders.map(({ entry, id, action }) => submit(db, entry, id, request(version, action), 2)),
  )
  assert.deepEqual(replies.map((r) => r.status).sort(), ['fulfilled', 'rejected'])
  const lost = replies.findIndex((r) => r.status === 'rejected')
  const failure = replies[lost]
  assert.ok(failure.status === 'rejected' && failure.reason.status === 409)
  const current = await read(db, code, 3)
  assert.equal(current.version, version + 1)
  assert.equal(current.game.players[0].pos, lost === 0 ? 0 : 1)
  assert.equal(current.game.manaus!.remaining, lost === 0 ? 8 : 7)
  assert.equal(current.game.rules[bia.id].reserve, lost === 1 ? 300 : 713)
  const { id, action } = orders[lost]
  const synced = await submit(db, current, id, request(current.version, action), 4)
  assert.equal(synced.game.stage, 'explore')
  assert.equal(synced.game.players[0].pos, 1)
  assert.equal(synced.game.manaus!.remaining, 7)
  assert.equal(synced.game.manaus!.actions, 4)
  assert.equal(synced.game.rules[bia.id].reserve, 713)
  assert.equal(synced.game.rules[ana.id].reserve, 300)

  const delayed = await read(db, code, 5)
  const pending = request(delayed.version, { type: 'rules', rules: { reserve: 922, buy: true } })
  await submit(db, synced, ana.id, request(synced.version, { type: 'kick', target: bia.id }), 6)
  const removed = row()
  await assert.rejects(submit(db, delayed, bia.id, pending, 7), { status: 403 })
  reconnect()
  const saved = await read(db, code, 8)
  assert.equal(saved.game.status, 'finished')
  assert.deepEqual(saved.game.manaus!.winners, [])
  assert.equal((await home(db, ana, 8)).rooms[0].winner, null)
  assert.ok(!(bia.id in saved.receipts))
  assert.ok(!(bia.id in saved.game.rules))
  assert.ok(!(bia.id in saved.game.manaus!.journals))
  assert.deepEqual((await home(db, bia, 8)).rooms, [])
  assert.deepEqual(row(), removed)
})

test('Relógio, perfil e sala recuperam prazos sem duplicar o turno nem mudar a edição salva', async (t) => {
  const { db, start, row } = database(t)
  const legacy = 'ABCD2345ABCD'
  const old = await start(create(legacy, ana, options))
  // Clientes antigos enviam a ação sem requestId e ainda escolhem a bifurcação.
  const free = { code: legacy, version: old.version, action: { type: 'roll', free: true } } as const
  await submit(db, old, ana.id, free, 1)
  assert.equal(old.game.stage, 'route')
  await assert.rejects(submit(db, old, ana.id, free, 2), { status: 409 })
  const fresh = await start(city())
  await submit(db, fresh, ana.id, request(fresh.version, walk), 1)
  await submit(db, fresh, ana.id, request(fresh.version, buy), 2)
  const before = row()
  await read(db, code, HOUR - 1)
  assert.deepEqual(row(), before)
  const now = 3 * HOUR + 30_000
  t.mock.method(Date, 'now', () => now)
  const [account, current] = await Promise.all([
    home(db, bia, now),
    read(db, code, now),
    clock.scheduled({} as ScheduledController, { DB: db }),
  ])
  assert.equal(account.rooms.length, 2)
  assert.equal(current.version, before.version + 1)
  assert.equal(row(legacy).version, old.version + 1)
  const older = await read(db, legacy, now)
  assert.equal(older.game.market?.rules, 11)
  assert.ok(!('manaus' in older.game))
  assert.equal(current.game.manaus?.version, 2)
  assert.equal(current.game.manaus?.actions, 4)
  assert.equal(current.game.manaus?.remaining, 8)
  assert.equal(current.game.lots[1].owner, ana.id)
  for (const { game } of [current, older]) {
    const summary = account.rooms.find((r) => r.code === game.code)!
    assert.equal(summary.current.id, bia.id)
    assert.equal(summary.round, 2)
    assert.equal(summary.deadline, 4 * HOUR)
    assert.equal(game.deadline, summary.deadline)
    assert.equal(game.stage, game.manaus ? 'explore' : 'roll')
  }
  const stable = row()
  assert.equal((await resume(db, before, now)).version, current.version)
  await assert.rejects(resume(db, before, now, false), { status: 409 })
  assert.deepEqual(row(), stable)
  const finished = await read(db, legacy, 16 * HOUR)
  assert.equal(finished.game.status, 'finished')
  assert.equal(finished.game.deadline, null)
  assert.equal(finished.version, older.version + 1)
  const result = (await home(db, ana, 17 * HOUR)).rooms.find((r) => r.code === legacy)
  assert.ok(result?.winner)
  assert.equal(row(legacy).version, finished.version)
  const continued = await read(db, code, 17 * HOUR)
  assert.equal(continued.game.status, 'playing')
  assert.equal(continued.game.rounds, 0)
  assert.equal(continued.game.round, 9)
  assert.equal(continued.game.deadline, 18 * HOUR)
  assert.equal(continued.version, current.version + 1)
})

test('Um prazo vencido respeita a reserva e recusa a compra atrasada sem afetar o próximo turno', async (t) => {
  const { db, start, row } = database(t)
  const entry = await start(city())
  const [reserve, otherCash] = entry.game.players.map((p) => p.cash)
  const settings: Action = { type: 'rules', rules: { reserve, buy: true } }
  await submit(db, entry, ana.id, request(entry.version, settings), 1)
  await submit(db, entry, ana.id, request(entry.version, walk), HOUR - 1)
  const pending = request(entry.version, buy)
  const next = await read(db, code, HOUR)
  assert.equal(next.version, pending.version + 1)
  assert.equal(next.game.turn, 1)
  assert.equal(next.game.deadline, 2 * HOUR)
  assert.equal(next.game.players[0].pos, 1)
  assert.deepEqual(next.game.lots, {})
  assert.equal(view(next.game, bia.id, next.version).settings.reserve, 300)
  const checkpoint = row()
  await assert.rejects(submit(db, next, ana.id, pending, HOUR + 1), { status: 409 })
  assert.deepEqual(row(), checkpoint)
  const closed = await read(db, code, 2 * HOUR)
  assert.equal(closed.game.round, 2)
  assert.equal(closed.game.players[1].pos, 0)
  assert.equal(closed.game.players[1].cash, otherCash)
})

test('Seis pessoas mantêm propostas privadas e recuperam 120 prazos em uma gravação', async (t) => {
  const guests = [
    bia,
    ...['Caio', 'Dora', 'Eva', 'Fábio'].map((name, i) => ({
      ...bia, id: randomUUID(), name, email: 'jogador' + i + '@example.invalid',
    })),
  ]
  const { db, start, row } = database(t, guests)
  const game = city()
  for (let i = 0; i < 80; i++) log(game, 'Registro de teste ' + i)
  const entry = await start(game)
  const play = (action: Action, now: number, id = ana.id) =>
    submit(db, entry, id, request(entry.version, action), now)
  await play(walk, 2)
  const initial = entry.game.players[0].cash
  await play(buy, 3)
  const price = initial - entry.game.players[0].cash
  const history = [...entry.game.log]
  const offer: Action = {
    type: 'propose', to: bia.id,
    give: { tiles: [1], cash: 0 }, want: { tiles: [], cash: price },
  }
  await play(offer, 4)
  assert.equal(entry.game.manaus!.actions, 1)
  const reader = guests[1]
  const visible = view(entry.game, reader.id, entry.version)
  assert.deepEqual(visible.proposals, [])
  assert.deepEqual(visible.log, history)
  assert.ok(!('proposalSends' in visible || 'receipts' in visible))
  assert.deepEqual(view(entry.game, bia.id, entry.version).proposals, entry.game.proposals)
  assert.equal((await home(db, reader, 5)).rooms[0].pendingProposals, 0)
  assert.equal((await home(db, ana, 5)).rooms[0].pendingProposals, 0)
  assert.equal((await home(db, bia, 5)).rooms[0].pendingProposals, 1)
  const reply: Action = { type: 'respond', proposal: entry.game.proposals![0].id, decision: 'accept' }
  await assert.rejects(play(reply, 6, bia.id), RuleError)
  const startTime = performance.now()
  const recovered = await read(db, code, 120 * HOUR)
  const elapsed = Math.round(performance.now() - startTime)
  assert.equal(recovered.version, entry.version + 1)
  assert.equal(recovered.game.status, 'playing')
  assert.equal(recovered.game.round, 21)
  assert.equal(recovered.game.turn, 0)
  assert.equal(recovered.game.deadline, 121 * HOUR)
  assert.equal(recovered.game.log.length, 80)
  assert.deepEqual(recovered.game.proposals, [])
  assert.equal((await home(db, bia, 120 * HOUR)).rooms[0].pendingProposals, 0)
  const bytes = Buffer.byteLength(row().state)
  const response = Buffer.byteLength(JSON.stringify(view(recovered.game, reader.id, recovered.version)))
  t.diagnostic(`Recuperação local em ${elapsed} ms. Banco ${bytes} B, resposta ${response} B.`)
  // Atrasos longos sem jogadas não podem gerar renda, progresso ou vitória por tempo.
  const longWait = await read(db, code, 600_000 * HOUR)
  assert.equal(longWait.version, recovered.version + 1)
  assert.equal(longWait.game.round, 100_001)
  assert.equal(longWait.game.deadline, 600_001 * HOUR)
  assert.equal(longWait.game.status, 'playing')
  assert.deepEqual(longWait.game.lots, recovered.game.lots)
  assert.deepEqual(longWait.game.players, recovered.game.players)
  assert.deepEqual(longWait.game.manaus!.projects, recovered.game.manaus!.projects)
  assert.deepEqual(longWait.game.manaus!.population, recovered.game.manaus!.population)
  assert.equal(longWait.game.manaus!.winners, undefined)
})

test('O apoio simultâneo paga uma vez e o projeto atravessa três ciclos e duas reconexões', async (t) => {
  const { db, start, row, reconnect } = database(t)
  let entry = await start(city())
  const [ownerCash, partnerCash] = entry.game.players.map((p) => p.cash)
  let now = 0
  const play = async (action: Action) => {
    const actor = entry.game.players[entry.game.turn].id
    entry = await submit(db, entry, actor, request(entry.version, action), ++now)
  }
  const theater: Action = { type: 'move', path: [0, 2] }
  await play(casarao)
  assert.equal(entry.game.manaus!.projects[0].stage, 1)
  assert.equal(entry.game.manaus!.actions, 3)
  assert.equal(entry.game.players[0].cash, ownerCash - 45)
  await play(end)
  await play(theater)
  const support = { ...casarao, owner: ana.id }
  const payment = request(entry.version, support)
  const other = await read(db, code, now)
  now++
  const [first, second] = await Promise.all([
    submit(db, entry, bia.id, payment, now),
    submit(db, other, bia.id, payment, now),
  ])
  assert.equal(first.version, payment.version + 1)
  assert.equal(second.version, first.version)
  assert.deepEqual(second.game.manaus!.projects, first.game.manaus!.projects)
  reconnect()
  entry = await read(db, code, ++now)
  assert.equal(entry.game.manaus!.projects.length, 1)
  assert.deepEqual(entry.game.manaus!.projects[0].contributions, [
    { id: bia.id, amount: 35, cycle: 1, stage: 1 },
  ])
  assert.equal(entry.game.players[1].cash, partnerCash - 35)
  assert.equal(entry.game.manaus!.journals[bia.id].reputation, 1)
  assert.equal(entry.game.manaus!.actions, 3)
  const before = row()
  await assert.rejects(play(support), RuleError)
  assert.deepEqual(row(), before)
  await play(end)
  await play(theater)
  const funds = entry.game.players[0].cash
  await play(casarao)
  assert.equal(entry.game.manaus!.projects[0].stage, 2)
  assert.equal(entry.game.players[0].cash, funds - (115 - 35))
  assert.equal(entry.game.manaus!.actions, 2)
  assert.equal(entry.game.manaus!.worked, true)
  await play(end)
  await play(end)
  await play({ type: 'move', path: [2, 0, 24] })
  await play(casarao)
  assert.equal(entry.game.manaus!.projects[0].stage, 3)
  assert.equal(entry.game.manaus!.projects[0].recognized, undefined)
  await play(end)
  reconnect()
  const deadline = entry.game.deadline!
  const stale = row()
  const [closed, simultaneous] = await Promise.all([read(db, code, deadline), resume(db, stale, deadline)])
  assert.equal(closed.version, stale.version + 1)
  assert.equal(closed.game.round, 4)
  assert.equal(closed.game.manaus!.projects[0].recognized, 3)
  assert.equal(closed.game.manaus!.projects[0].payments, 1)
  assert.equal(closed.game.players[1].cash, partnerCash - 35 + 12)
  assert.deepEqual(simultaneous.game.manaus!.projects, closed.game.manaus!.projects)
  const idle = await read(db, code, deadline + 20 * HOUR)
  assert.equal(idle.game.status, 'playing')
  assert.deepEqual(idle.game.manaus!.projects, closed.game.manaus!.projects)
  assert.deepEqual(idle.game.players, closed.game.players)
})

test('O último prazo reconhece dois legados sem dar a vitória a quem tem mais dinheiro', async (t) => {
  const caio = { ...bia, id: 'caio', name: 'Caio', email: 'caio@example.invalid' }
  const { db, start, row, reconnect } = database(t, [bia, caio])
  const entry = await start(city())
  const g = entry.game
  // Duas pessoas já têm três dimensões e estão na etapa de entrega da quarta.
  g.round = 4
  g.players[2].cash = 50_000
  for (const player of g.players.slice(0, 2)) {
    player.pos = 29
    const base = { owner: player.id, last: 3, contributions: [] }
    for (const id of ['casarao', 'igarape', 'cozinha'])
      g.manaus!.projects.push({ ...base, id, started: 1, stage: 3, recognized: 3 })
    g.manaus!.projects.push({ ...base, id: 'frete', started: 2, stage: 2 })
  }
  await save(db, entry, 1)
  for (const [index, player] of [ana, bia].entries()) {
    const finish: Action = { type: 'project', project: 'frete' }
    await submit(db, entry, player.id, request(entry.version, finish), 2 + index * 2)
    await submit(db, entry, player.id, request(entry.version, end), 3 + index * 2)
    assert.equal(g.status, 'playing')
    assert.equal(g.manaus!.winners, undefined)
  }
  const deadline = g.deadline!
  t.mock.method(Date, 'now', () => deadline)
  const [account, final] = await Promise.all([
    home(db, caio, deadline),
    read(db, code, deadline),
    clock.scheduled({} as ScheduledController, { DB: db }),
  ])
  assert.equal(final.version, entry.version + 1)
  assert.equal(final.game.status, 'finished')
  assert.equal(final.game.deadline, null)
  assert.equal(final.game.round, 4)
  assert.deepEqual(final.game.manaus!.winners, [ana.id, bia.id])
  assert.deepEqual(account.rooms[0].winners, [{ id: ana.id, name: ana.name }, { id: bia.id, name: bia.name }])
  assert.equal(account.rooms[0].winner?.id, ana.id)
  const result = row()
  reconnect()
  const resumed = await read(db, code, deadline + 168 * HOUR)
  assert.deepEqual(resumed.game.manaus!.winners, [ana.id, bia.id])
  await assert.rejects(submit(db, resumed, ana.id, request(resumed.version, end), deadline + 168 * HOUR), RuleError)
  assert.deepEqual(row(), result)
})

test('Reiniciar o treino de Manaus invalida ações pendentes sem alterar o treino V11', async (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const values = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
  const old = await practice()
  const classic = await playDemo({ type: 'roll', free: true }, old.version)
  const saved = values.get('bdi:jogo:local:treino:v3')
  const v1 = JSON.stringify({ manaus: { version: 1, dice: [3, 2] } })
  values.set('bdi:jogo:local:treino:manaus:v1', v1)
  const first = await practice(false, undefined, 3, 'manaus')
  assert.equal(first.manaus!.version, 2)
  assert.equal(first.rounds, 0)
  const moved = await playDemo(walk, first.version, 'manaus')
  const bought = await playDemo(buy, moved.version, 'manaus')
  assert.equal(bought.lots[1].owner, first.players[0].id)
  assert.deepEqual(await practice(false, undefined, undefined, 'manaus'), bought)
  const restart = await practice(true, bought.version, 4, 'manaus')
  assert.equal(restart.version, bought.version + 1)
  assert.equal(restart.players[0].avatar, 4)
  assert.equal(restart.players[0].pos, 0)
  assert.deepEqual(restart.lots, {})
  assert.deepEqual(restart.manaus, first.manaus)
  await assert.rejects(playDemo(feira, bought.version, 'manaus'), { status: 409 })
  await assert.rejects(practice(true, bought.version, 2, 'manaus'), { status: 409 })
  assert.deepEqual(await playDemo(undefined, bought.version, 'manaus'), restart)
  assert.equal(JSON.stringify(await practice()), JSON.stringify(classic))
  assert.equal(values.get('bdi:jogo:local:treino:v3'), saved)
  assert.deepEqual([...values.keys()], ['bdi:jogo:local:treino:v3', 'bdi:jogo:local:treino:manaus:v1', 'bdi:jogo:local:treino:manaus:v2'])
  assert.equal(values.get('bdi:jogo:local:treino:manaus:v1'), v1)
  const future = JSON.stringify({ ...restart, manaus: { ...restart.manaus, version: 3 } })
  values.set('bdi:jogo:local:treino:manaus:v2', future)
  await assert.rejects(practice(false, undefined, undefined, 'manaus'), /preservada/)
  assert.equal(values.get('bdi:jogo:local:treino:manaus:v2'), future)
})
