// Exercita o Pages e D1 locais sem enviar e-mails.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'

const base = 'http://127.0.0.1:8788/api/'
const run = randomBytes(6).toString('hex')
function client(i) {
  const user = {
    name: 'Teste ' + i,
    email: run + i + '@example.invalid',
    password: randomBytes(32).toString('hex'),
  }
  let cookie = ''
  async function post(endpoint, body = {}, status = 200) {
    const res = await fetch(base + endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify(body),
    })
    if (res.headers.has('set-cookie')) cookie = res.headers.get('set-cookie').split(';')[0]
    const value = await res.json()
    if (status) assert.equal(res.status, status, endpoint + ' ' + res.status + ' ' + (value?.error ?? ''))
    return status ? value : res.status
  }
  return { user, post }
}
const clients = Array.from({ length: 7 }, (_, i) => client(i))
const [a, b, c] = clients
assert.equal(await a.post('me'), null)
await a.post('create', {}, 401)
for (const u of clients) {
  await u.post('signup', u.user)
  u.id = (await u.post('me')).user.id
}
await a.post('logout')
await a.post('login', { ...a.user, password: '0'.repeat(64) }, 401)
await a.post('login', a.user)
const options = { name: 'Sala teste', rounds: 8, hours: 1 }
const room = await a.post('create', options)
const { code } = room
await b.post('room', { code }, 403)
for (const u of clients.slice(1, 6)) await u.post('join', { code })
await clients[6].post('join', { code }, 400)
const get = () => a.post('room', { code })
let g = await get()
const cmd = (action, who = a, status = 200) => who.post('act', { code, version: g.version, action }, status)
assert.equal(g.players.length, 6)
await cmd({ type: 'kick', target: a.id }, b, 400)
for (const u of clients.slice(2, 6)) g = await cmd({ type: 'kick', target: u.id })
await c.post('join', { code }, 400)
g = await cmd({ type: 'rules', rules: { reserve: 711, buy: false } })
const other = await b.post('room', { code })
assert.deepEqual(other.settings, { reserve: 300, buy: true })
assert(!JSON.stringify(other).includes('@'))
assert(!('rules' in other || 'blocked' in other))
g = await cmd({ type: 'start' })
await cmd({ type: 'roll' }, b, 400)
await cmd({ type: 'roll', dice: 3 }, a, 400)
const collision = await Promise.all([cmd({ type: 'roll' }, a, 0), cmd({ type: 'roll' }, a, 0)])
assert.deepEqual(collision.sort(), [200, 409])
g = await get()
assert.equal(g.last.n, 1)
assert.equal(g.stage, 'route')
assert.equal((await b.post('room', { code })).last.n, g.last.n)
let limit = 100
while (g.status === 'playing' && limit--) {
  const active = g.players[g.turn].id === a.id ? a : b
  g = await cmd(
    g.stage === 'route'
      ? { type: 'route', way: g.turn % 2 }
      : g.stage === 'rent'
        ? { type: 'default' }
        : g.stage === 'manage'
          ? { type: 'pass' }
          : g.stage === 'roll'
            ? { type: 'roll', dice: g.turn === 0 ? 1 : 2 }
            : { type: g.stage },
    active,
  )
}
assert.equal(g.status, 'finished')
const result = await b.post('me')
assert.equal(result.rooms[0].status, 'finished')
assert.equal(result.contacts[0].id, a.id)
assert.equal((await c.post('me')).rooms.length, 0)
await a.post('friend', { target: b.id, add: true })
assert.equal((await a.post('me')).contacts[0].friend, true)
const otherRoom = await a.post('create', options)
const second = { code: otherRoom.code }
await a.post('invite', { ...second, target: b.id })
assert.equal((await b.post('me')).invites[0].code, second.code)
await b.post('join', second)
assert.equal((await b.post('me')).invites.length, 0)
await b.post('close', second, 403)
await a.post('close', second)
await b.post('room', second, 404)
console.log(
  'OK · login, 7 contas, regras privadas, expulsão, ações concorrentes, partida completa, histórico, amigos e convite.',
)
