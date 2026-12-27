// Exercita o Pages e D1 locais sem enviar e-mails.
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'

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
      headers: { 'content-type': 'application/json', 'X-BDI-Build': 'local', cookie },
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
await a.post('act', { code, version: g.version, action: [] }, 400)
await a.post('act', { code, version: [g.version], action: { type: 'start' } }, 400)
await a.post('act', { code, version: g.version, action: { type: 'start' }, requestId: 'x' }, 400)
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
const collision = await Promise.all([
  cmd({ type: 'roll', free: true }, a, 0),
  cmd({ type: 'roll', free: true }, a, 0),
])
assert.deepEqual(collision.sort(), [200, 409])
g = await get()
assert.equal(g.last.n, 1)
assert.equal(g.stage, 'route')
assert.equal((await b.post('room', { code })).last.n, g.last.n)
g = await cmd({ type: 'route', way: 0 })
assert.equal(g.stage, 'explore')
assert.equal(g.players[0].pos, 1)
await cmd({ type: 'step', index: 1 }, b, 400)
g = await cmd({ type: 'step', index: 1 })
assert.equal((await b.post('room', { code })).players[0].pos, 2)
assert.deepEqual(await a.post('join', { code }), g)
g = await cmd({ type: 'visit', mode: 'race' })
assert.equal(g.stage, 'challenge')
const answer = Array.from({ length: 6 }, (_, i) => g.race.board.indexOf(i + 1))
const solve = { type: 'solve', roundId: g.race.id, answer }
await cmd(solve, b, 400)
const cash = g.players.map((p) => p.cash)
await new Promise((resolve) => setTimeout(resolve, g.race.starts - Date.now() + 90))
assert.deepEqual((await Promise.all([cmd(solve, b, 0), cmd(solve, a, 0)])).sort(), [200, 409])
g = await get()
assert.equal(g.turn, 1)
assert.ok(g.race.closed)
assert.ok(g.players.some((p) => p.id === g.race.winner))
g.players.forEach((p, i) => assert.equal(p.cash - cash[i], p.id === g.race.winner ? 90 : 0))
assert.equal((await b.post('room', { code })).race.winner, g.race.winner)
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

// A resposta de compra pode se perder. A mesma chave recupera a sala sem debitar outra vez.
const market = { code: (await a.post('create', options)).code }
await b.post('join', market)
let state = await c.post('join', market)
assert.equal(state.market?.rules, 11)
const request = (action) => ({ ...market, version: state.version, requestId: randomUUID(), action })
async function move(player, action) {
  state = await player.post('act', request(action))
}
await move(a, { type: 'start' })
await move(a, { type: 'roll', free: true })
await move(a, { type: 'route', way: 0 })
assert.equal(state.players[0].pos, 1)
const purchase = request({ type: 'visit', mode: 'buy' })
const [bought, duplicate] = await Promise.all([a.post('act', purchase), a.post('act', purchase)])
assert.deepEqual(duplicate, bought)
assert.equal(bought.version, purchase.version + 1)
assert.equal(bought.lots[1].owner, a.id)
assert.equal(bought.turn, 1)
// A Feira do Açaí paga R$ 30 na compra e o crédito por assento só chega no fechamento.
assert.deepEqual(bought.players.map((p) => p.cash), [1650, 1800, 1800])
assert.equal(bought.players[0].stamps, undefined)
state = await b.post('room', market)
await move(b, {
  type: 'propose',
  to: a.id,
  give: { cash: 180, tiles: [] },
  want: { cash: 0, tiles: [1] },
})
const proposal = state.proposals[0].id
assert.equal(state.deadline, bought.deadline)
assert.equal(state.turn, bought.turn)
assert.equal(state.stage, bought.stage)
const resumed = await a.post('join', market)
assert.equal(resumed.market.rules, 11)
assert.deepEqual(resumed.proposals, state.proposals)
assert.deepEqual(await a.post('act', purchase), resumed)
const outsider = await c.post('room', market)
assert.deepEqual(outsider.proposals, [])
assert.deepEqual(outsider.log, bought.log)
const summary = async (player) => (await player.post('me')).rooms.find((r) => r.code === market.code)
assert.equal((await summary(a)).pendingProposals, 1)
assert.equal((await summary(b)).pendingProposals, 0)
const otherSummary = await summary(c)
assert.equal(otherSummary.pendingProposals, 0)
assert.ok(!('proposals' in otherSummary))
for (const view of [state, resumed, outsider]) {
  for (const key of ['receipts', 'turnSummaries', 'proposalSeq', 'proposalSends', 'rules', 'blocked'])
    assert.ok(!(key in view))
  assert.ok(!JSON.stringify(view).includes(purchase.requestId))
}
const accept = { type: 'respond', proposal, decision: 'accept' }
await c.post('act', request(accept), 400)
await a.post('act', { ...request(accept), requestId: purchase.requestId }, 409)
const attempts = [request(accept), request(accept)]
const replies = await Promise.all(attempts.map((body) => a.post('act', body, 0)))
assert.deepEqual([...replies].sort(), [200, 409])
const confirmed = attempts[replies.indexOf(200)]
const closed = await a.post('act', confirmed)
assert.equal(closed.version, resumed.version + 1)
assert.equal(closed.logSeq, resumed.logSeq + 1)
assert.equal(closed.lots[1].owner, b.id)
assert.equal(closed.deadline, bought.deadline)
assert.deepEqual(closed.proposals, [])
assert.deepEqual(closed.players.map((p) => p.cash), [1830, 1620, 1800])
assert.deepEqual(
  closed.players.map((p, i) => p.cash - bought.players[i].cash),
  [180, -180, 0],
)
assert.deepEqual(await a.post('room', market), closed)
assert.equal((await b.post('join', market)).lots[1].owner, b.id)
assert.equal((await summary(a)).pendingProposals, 0)
assert.deepEqual((await c.post('room', market)).log, closed.log)
await a.post('act', { ...confirmed, action: { ...accept, decision: 'decline' } }, 409)
state = closed
await a.post('act', request(accept), 400)
await move(a, { type: 'kick', target: c.id })
await move(a, { type: 'kick', target: b.id })
assert.equal(state.status, 'finished')
await a.post('act', confirmed, 409)
console.log(
  'OK · 7 contas, regras privadas, expulsão, desafio, retomada, compra, proposta privada, transferência única, histórico, amigos e convite.',
)
