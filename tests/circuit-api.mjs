// Apenas Pages e D1 locais, com contas fictícias e convites internos.
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'

async function client(name) {
  const data = { name, email: randomUUID() + '@example.invalid', password: randomBytes(32).toString('hex') }
  let cookie = ''
  async function post(endpoint, body = {}, expected = 200) {
    const response = await fetch('http://127.0.0.1:8788/api/' + endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-BDI-Build': 'local', cookie },
      body: JSON.stringify(body),
      redirect: 'error',
    })
    cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const value = await response.json()
    if (expected === 0) return response.status
    assert.equal(response.status, expected, endpoint + ' respondeu ' + response.status)
    if (expected >= 400) assert.deepEqual(Object.keys(value), ['error'])
    return value
  }
  await post('signup', data)
  const { user } = await post('me')
  return { id: user.id, post, login: () => post('login', data) }
}

const [ana, bia, caio] = await Promise.all(['Ana', 'Bia', 'Caio'].map(client))
const request = ({ code, version }, action) => ({ code, version, action, requestId: randomUUID() })
const advance = (steps) => ({ type: 'advance', steps })
const start = { type: 'start' }
const options = { name: 'Passeio', hours: 1, rounds: 0 }

// A partida anterior libera o convite pelo histórico, sem enviar e-mail.
const old = await ana.post('create', { ...options, rounds: 8 })
const guest = await bia.post('join', { code: old.code })
const classic = await ana.post('act', request(guest, start))
await ana.post('act', request(classic, advance(3)), 400)
const city = await ana.post('create', { ...options, world: 'manaus' })
const lobby = await ana.post('create', { ...options, world: 'circuit', avatar: 2 })
const room = { code: lobby.code }
assert.deepEqual(lobby.circuit, { city: { players: {} } })
assert.equal(lobby.stage, 'advance')
assert.ok(!('market' in lobby || 'manaus' in lobby))
await ana.post('invite', { ...room, target: bia.id })
assert.deepEqual((await bia.post('me')).invites, [
  { ...room, name: options.name, sender: 'Ana', world: 'circuit' },
])
const joined = await bia.post('join', { ...room, avatar: 4 })
assert.deepEqual((await bia.post('me')).invites, [])
const initial = await ana.post('act', { ...request(joined, start), draws: 'forjado' })
assert.deepEqual(initial.players.map((p) => p.avatar), [2, 4])
assert.deepEqual(initial.circuit, { city: { players: {} } })
assert.ok(!('draws' in initial))
const known = { ...room, knownVersion: initial.version }
await caio.post('room', known, 403)
await caio.post('act', request(initial, advance(3)), 403)
await bia.post('act', request(initial, advance(3)), 400)
for (const steps of [0, 6, -1, 2.5, null, '3']) await ana.post('act', request(initial, advance(steps)), 400)
for (const action of [{ type: 'roll' }, { type: 'move', path: [0, 1] }, { ...advance(3), result: { coins: 100 } }])
  await ana.post('act', request(initial, action), 400)
for (const extra of [{ power: 'boat' }, { power: 'jam', target: bia.id }, { target: ana.id }, { target: caio.id }])
  await ana.post('act', request(initial, { ...advance(3), ...extra }), 400)
assert.equal(await bia.post('room', known), null)

const draw = { ...request(initial, advance(3)), draws: 'forjado' }
const [first, duplicate] = await Promise.all([ana.post('act', draw), ana.post('act', draw)])
assert.deepEqual(duplicate, first)
assert.equal(first.version, initial.version + 1)
assert.equal(first.turn, 1)
assert.equal(first.players[0].pos, 3)
assert.equal(first.circuit.last.n, 1)
assert.equal(first.players[0].cash, initial.players[0].cash + first.circuit.last.result.coins)
assert.deepEqual((await bia.post('room', known)).circuit, first.circuit)
for (const key of ['receipts', 'rules', 'blocked', 'seed', 'draws']) assert.ok(!(key in first))
assert.deepEqual(Object.keys(first.circuit), ['city', 'last'])
assert.deepEqual(first.circuit.city.players[ana.id].hand, [])
assert.ok(!JSON.stringify(first).includes(draw.requestId))
await ana.post('logout')
await ana.post('room', room, 401)
await ana.login()
assert.deepEqual(await ana.post('join', room), first)
assert.deepEqual(await ana.post('act', draw), first)
await ana.post('act', { ...draw, action: advance(4) }, 409)

const attempts = [3, 5].map((steps) => request(first, advance(steps)))
const statuses = await Promise.all(attempts.map((body) => bia.post('act', body, 0)))
assert.deepEqual([...statuses].sort(), [200, 409])
const next = await ana.post('act', draw)
assert.equal(next.version, first.version + 1)
assert.equal(next.circuit.last.n, 2)
assert.equal(next.players[1].pos, attempts[statuses.indexOf(200)].action.steps)
assert.deepEqual(next.players[0], first.players[0])
assert.deepEqual(await ana.post('room', { code: old.code }), classic)
assert.deepEqual(await ana.post('room', { code: city.code }), city)
const account = await ana.post('me')
assert.equal(account.rooms.length, 3)
const summary = account.rooms.find((r) => r.code === room.code)
assert.equal(summary.world, 'circuit')
assert.equal(summary.current.id, ana.id)
assert.equal(summary.laps, 0)
assert.equal(summary.deadline, next.deadline)
assert.ok(!('circuit' in summary || 'receipts' in summary || 'draws' in summary))
await ana.post('act', request(next, { type: 'kick', target: bia.id }), 400)

// Joga até a linha de chegada com as mesmas contas. A última jogada não abre outra vez.
let state = next
while (state.status === 'playing') {
  const before = state
  const turn = before.turn
  const actor = [ana, bia][turn]
  const player = before.players[turn]
  state = await actor.post('act', request(before, advance(5)))
  assert.equal(state.version, before.version + 1)
  assert.equal(state.circuit.last.n, before.circuit.last.n + 1)
  assert.ok(state.circuit.last.n <= 31)
  const move = state.circuit.last
  assert.equal(move.to, (player.pos + 5) % 24)
  const end = player.pos + 5 + (move.result.extra ?? 0)
  assert.equal(state.players[turn].pos, end % 24)
  assert.equal(move.bonus, end >= 24 ? 8 : 0)
  assert.equal(state.players[turn].cash, player.cash + state.circuit.last.result.coins + state.circuit.last.bonus)
  const other = before.players[1 - turn]
  const side = move.effects?.find((e) => e.id === other.id)
  const pos = other.pos + (side?.steps ?? 0)
  assert.deepEqual(state.players[1 - turn], { ...other, pos: pos % 24, laps: other.laps + Math.floor(pos / 24),
    cash: other.cash + (side?.coins ?? 0) })
  assert.equal(state.status, state.players.some((q) => q.laps === 3) ? 'finished' : 'playing')
}
assert.equal(state.deadline, null)
await ana.post('act', request(state, advance(1)), 400)
assert.deepEqual(await bia.post('join', room), state)
const result = (await bia.post('me')).rooms.find((r) => r.code === room.code)
assert.equal(result.status, 'finished')
assert.equal(result.laps, 3)
const winner = [...state.players].sort((a, b) => b.cash - a.cash || b.laps - a.laps || b.pos - a.pos)[0]
assert.equal(result.winner.id, winner.id)
assert.deepEqual(result.winners, [result.winner])

async function playWithDie(circuitSize) {
  // Na sala nova, o lançamento e a chegada são confirmações diferentes dentro do mesmo turno.
  const diceRoom = await ana.post('create', { ...options, world: 'circuit', dice: true, circuitSize })
  assert.equal(diceRoom.circuit.size, circuitSize)
  const size = circuitSize ?? 24
  const code = diceRoom.code
  const pair = await bia.post('join', { code })
  let current = await ana.post('act', request(pair, start))
  const throwDie = { type: 'rollDie' }
  await ana.post('act', request(current, advance(1)), 400)
  await bia.post('act', request(current, throwDie), 400)
  await ana.post('act', request(current, { ...throwDie, value: 6 }), 400)
  while (current.status === 'playing') {
    const actor = [ana, bia][current.turn]
    const command = request(current, throwDie)
    const rolled = await actor.post('act', command)
    const steps = rolled.circuit.city.die
    assert.ok(Number.isInteger(steps) && steps >= 1 && steps <= 6)
    assert.deepEqual(rolled.players, current.players)
    assert.equal(rolled.deadline, current.deadline)
    assert.equal(rolled.version, current.version + 1)
    assert.equal(rolled.turn, current.turn)
    assert.ok(!('draws' in rolled))
    const n = current.circuit.last?.n ?? 0
    let action = advance(steps)
    if (n === 0) {
      assert.deepEqual(await actor.post('join', { code }), rolled)
      assert.deepEqual(await actor.post('act', command), rolled)
      await actor.post('act', request(rolled, throwDie), 400)
      await actor.post('act', request(rolled, advance(steps % 6 + 1)), 400)
      action = { ...action, power: 'paddle', shift: 2, target: bia.id }
    }
    if (n === 1) action = { ...action, power: 'paddle', shift: -2, target: bia.id }
    const confirm = request(rolled, action)
    current = await actor.post('act', confirm)
    assert.equal(current.version, rolled.version + 1)
    assert.equal(current.circuit.city.die, 0)
    assert.equal(current.circuit.last.n, n + 1)
    assert.equal(current.circuit.last.steps, steps)
    assert.equal(current.circuit.last.to, (rolled.players[rolled.turn].pos + steps - (n === 1 ? 2 : 0)) % size)
    if (!n) {
      assert.equal(current.players[1].pos, 2)
      assert.equal(current.players[1].cash, 20)
      assert.deepEqual(await actor.post('act', confirm), current)
    }
    assert.ok(n < size * 3 * 2 + 1)
  }
  assert.equal(current.deadline, null)
  assert.deepEqual(await bia.post('join', { code }), current)
  assert.ok(current.players.some(p => p.laps === 3))
}
await playWithDie()
await playWithDie(36)
console.log('OK · Circuitos com e sem dado, convite, isolamento, retomada, sorteio e gravação única no D1 local.')
