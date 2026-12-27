import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { test } from 'node:test'
import { onRequest } from '../functions/api/[[path]]'
import { act, avatarOf, create, join, RuleError, view, type Room } from '../shared/game'
import { practice } from '../src/client'

const ana = { id: 'a', name: 'Ana' }
const bia = { id: 'b', name: 'Bia' }
const options = { name: 'Orla', hours: 12, rounds: 8 }

test('A escolha no lobby muda apenas o personagem de quem enviou a ação', () => {
  const g = create('ABCD2345ABCD', ana, { ...options, avatar: 5 })
  join(g, bia, 5)
  const expected = structuredClone(g)
  assert.deepEqual(g.players.map(avatarOf), [5, 5])
  assert.deepEqual(g.players.map((p) => p.color), [0, 1])
  const noDraw = () => assert.fail('A troca de personagem consumiu um sorteio.')
  for (let avatar = 0; avatar < 6; avatar++) {
    act(g, bia.id, { type: 'avatar', avatar }, 1, noDraw)
    expected.players[1].avatar = avatar
    assert.deepEqual(g, expected)
    assert.deepEqual(view(g, ana.id, 2).players.map(avatarOf), [5, avatar])
  }
  join(g, bia, 2)
  assert.deepEqual(g, expected)
  assert.throws(() => act(g, 'fora', { type: 'avatar', avatar: 3 }, 1), RuleError)
  assert.deepEqual(g, expected)
  act(g, ana.id, { type: 'start' }, 2)
  const started = structuredClone(g)
  assert.throws(() => act(g, ana.id, { type: 'avatar', avatar: 1 }, 3), RuleError)
  assert.deepEqual(g, started)
})

test('Os seis jogadores de uma sala antiga usam os personagens das próprias cores', () => {
  const g = create('ABCD2345ABCD', ana, options)
  for (const id of 'bcdef') join(g, { id, name: id.toUpperCase() })
  const before = JSON.stringify(g)
  const players = view(JSON.parse(before), ana.id, 1).players
  assert.ok(players.every((p) => !('avatar' in p)))
  assert.deepEqual(players.map(avatarOf), [0, 1, 2, 3, 4, 5])
  assert.equal(JSON.stringify(players), JSON.stringify(g.players))
})

test('Uma escolha inválida não cria sala, não ocupa vaga e não substitui a escolha anterior', () => {
  const g = create('ABCD2345ABCD', ana, { ...options, avatar: 4 })
  const before = structuredClone(g)
  for (const invalid of [-1, 6, 1.5, NaN, Infinity, null, false, '0', [2], {}]) {
    const avatar = invalid as number
    assert.throws(() => create('ABCD2345ABCD', ana, { ...options, avatar }), RuleError)
    assert.throws(() => join(g, bia, avatar), RuleError)
    assert.throws(() => act(g, ana.id, { type: 'avatar', avatar }, 1), RuleError)
    assert.deepEqual(g, before)
  }
})

test('A API salva a preferência na criação e na entrada e preserva a escolha ao reconectar', async (t) => {
  const sql = new DatabaseSync(':memory:')
  t.after(() => sql.close())
  sql.exec(readFileSync(new URL('../migrations/0001_banco.sql', import.meta.url), 'utf8'))
  sql.exec(readFileSync(new URL('../migrations/0002_alpha.sql', import.meta.url), 'utf8'))
  const DB = {
    prepare(query: string) {
      const statement = sql.prepare(query)
      return {
        bind: (...args: SQLInputValue[]) => ({
          first: () => statement.get(...args),
          run: () => ({ meta: statement.run(...args) }),
        }),
      }
    },
  }
  async function client(name: string) {
    let cookie = ''
    async function post(path: string, body: object, status = 200, build = 'local') {
      const request = new Request('http://127.0.0.1/api/' + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-BDI-Build': build, cookie },
        body: JSON.stringify(body),
      })
      const context = { request, env: { DB } } as unknown as Parameters<typeof onRequest>[0]
      const response = await onRequest(context)
      assert.equal(response.status, status, path)
      cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie
      return (await response.json()) as Room
    }
    await post('signup', {
      name,
      email: name + '@example.invalid',
      password: randomBytes(32).toString('hex'),
    })
    return post
  }
  const host = await client('Ana')
  const guest = await client('Bia')
  await host('create', options, 412, 'anterior')
  assert.equal(sql.prepare('SELECT count(*) AS n FROM rooms').get()?.n, 0)
  await host('create', { ...options, avatar: 6 }, 400)
  const { code } = await host('create', { ...options, avatar: 2 })
  await host('room', { code }, 404, '')
  await guest('join', { code, avatar: '3' }, 400)
  const joined = await guest('join', { code, avatar: 4 })
  assert.equal(joined.version, 2)
  assert.deepEqual(joined.players.map(avatarOf), [2, 4])
  const change = {
    code,
    version: joined.version,
    requestId: crypto.randomUUID(),
    action: { type: 'avatar', avatar: 0, target: joined.players[0].id },
  }
  await guest('act', change, 412, 'anterior')
  assert.equal((await host('room', { code })).version, joined.version)
  const changed = await guest('act', change)
  assert.equal(changed.version, joined.version + 1)
  assert.deepEqual(changed.players.map(avatarOf), [2, 0])
  assert.deepEqual(await guest('act', change), changed)
  assert.deepEqual(await guest('join', { code, avatar: 5 }), changed)
  assert.deepEqual((await host('room', { code })).players, changed.players)
})

test('O treino só usa a preferência ao criar ou reiniciar a partida', async (t) => {
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const values = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  })
  t.after(() => {
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  })
  await assert.rejects(practice(false, undefined, 9), RuleError)
  assert.equal(values.size, 0)
  const initial = await practice(false, undefined, 1)
  assert.deepEqual(initial.players.map(avatarOf), [1, 0, 2])
  assert.deepEqual(initial.players.map((p) => p.color), [0, 1, 2])
  const saved = values.get('bdi:jogo:local:treino:v3')
  assert.deepEqual(await practice(false, initial.version, 5), initial)
  await assert.rejects(practice(true, initial.version, -1), RuleError)
  assert.equal(values.get('bdi:jogo:local:treino:v3'), saved)
  const fresh = await practice(true, initial.version, 5)
  assert.equal(fresh.version, initial.version + 1)
  assert.deepEqual((await practice()).players.map(avatarOf), [5, 1, 2])
  for (let avatar = 0; avatar < 6; avatar++) {
    const next = await practice(true, undefined, avatar)
    assert.equal(avatarOf(next.players[0]), avatar)
    assert.equal(new Set(next.players.map(avatarOf)).size, 3)
    assert.deepEqual(next.players.map((p) => p.color), [0, 1, 2])
  }
  assert.deepEqual([...values.keys()], ['bdi:jogo:local:treino:v3'])
})
