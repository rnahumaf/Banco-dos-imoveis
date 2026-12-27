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
assert.deepEqual(lobby.circuit.city, { players: {} })
assert.deepEqual(lobby.circuit.specials.counts, { [ana.id]: 0 })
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
assert.deepEqual(initial.circuit.specials.counts, { [ana.id]: 0, [bia.id]: 0 })
assert.deepEqual(initial.circuit.specials.hands, {})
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

const shake = motion => ({ type: 'throw', motion })
for (const action of [shake(0), { type: 'rollDie' }, { ...shake(25), face: 6 }, { type: 'playCard', card: 'paddle', target: bia.id }])
  await ana.post('act', request(initial, action), 400)
const draw = { ...request(initial, shake(122)), draws: 'forjado' }
const [first, duplicate] = await Promise.all([ana.post('act', draw), ana.post('act', draw)])
assert.deepEqual(duplicate, first)
assert.equal(first.version, initial.version + 1)
const face = first.circuit.specials.roll.face
assert.ok(face >= 1 && face <= 6)
assert.equal(first.players[0].pos, face)
assert.equal(first.circuit.last.n, 1)
assert.equal(first.players[0].cash, initial.players[0].cash + first.circuit.last.result.coins)
assert.deepEqual((await bia.post('room', known)).circuit, first.circuit)
for (const key of ['receipts', 'rules', 'blocked', 'seed', 'draws']) assert.ok(!(key in first))
assert.deepEqual(Object.keys(first.circuit).sort(), ['city', 'last', 'specials'])
assert.deepEqual(first.circuit.city.players[ana.id].hand, [])
assert.ok(!JSON.stringify(first).includes(draw.requestId))
await ana.post('logout')
await ana.post('room', room, 401)
await ana.login()
assert.deepEqual(await ana.post('join', room), first)
assert.deepEqual(await ana.post('act', draw), first)
await ana.post('act', { ...draw, action: shake(4) }, 409)

const attempts = [3, 5].map(motion => request(first, shake(motion)))
const clients = [ana, bia]
const actor = clients[first.turn]
const statuses = await Promise.all(attempts.map(body => actor.post('act', body, 0)))
assert.deepEqual([...statuses].sort(), [200, 409])
const next = await actor.post('act', attempts[statuses.indexOf(200)])
assert.equal(next.version, first.version + 1)
if (first.turn === 1) {
  assert.equal(next.circuit.last.n, 2)
  assert.equal(next.players[1].pos, next.circuit.specials.roll.face)
  assert.deepEqual(next.players[0], first.players[0])
} else {
  assert.equal(first.circuit.specials.pending.kind, 'special')
  assert.equal(next.circuit.last.n, 1)
  assert.deepEqual(next.players, first.players)
}
assert.deepEqual(await ana.post('room', { code: old.code }), classic)
assert.deepEqual(await ana.post('room', { code: city.code }), city)
const account = await ana.post('me')
assert.equal(account.rooms.length, 3)
const summary = account.rooms.find(r => r.code === room.code)
assert.equal(summary.world, 'circuit')
assert.equal(summary.current.id, clients[next.turn].id)
assert.equal(summary.laps, 0)
assert.equal(summary.deadline, next.deadline)
assert.ok(!('circuit' in summary || 'receipts' in summary || 'draws' in summary))
await ana.post('act', request(next, { type: 'kick', target: bia.id }), 400)

async function finish(game) {
  const code = game.code
  let state = game
  for (let i = 0; state.status === 'playing'; i++) {
    assert.ok(i < 700)
    const before = state
    const { turn, circuit } = before
    const actor = clients[turn]
    const { pending, moved } = circuit.specials
    const pass = !pending && moved
    const command = request(before, pass ? { type: 'endTurn' } : shake(i + 100))
    state = await actor.post('act', command)
    assert.equal(state.version, before.version + 1)
    assert.ok(!('draws' in state))
    const { roll, hands } = state.circuit.specials
    if (!pass) {
      const kind = pending?.kind ?? 'move'
      assert.equal(roll.kind, kind)
      assert.ok(Number.isInteger(roll.face) && roll.face >= 1 && roll.face <= (['back', 'forward'].includes(kind) ? 4 : 6))
      if (['move', 'back', 'forward'].includes(kind)) {
        const step = kind === 'back' ? -roll.face : roll.face
        const player = before.players[turn]
        const progress = 24 * player.laps + player.pos
        const end = Math.max(0, Math.min(progress + step, 72))
        const last = state.circuit.last
        assert.equal(last.n, (before.circuit.last?.n ?? 0) + 1)
        assert.equal(last.steps, end - progress)
        assert.equal(last.to, end % 24)
        assert.equal(state.players[turn].pos, (end + (last.result.extra ?? 0)) % 24)
      } else {
        assert.equal(state.circuit.last.n, before.circuit.last.n)
        assert.equal(state.players[turn].pos, before.players[turn].pos)
      }
    }
    if (pending || Object.keys(hands).length) {
      assert.deepEqual(await actor.post('room', { code }), state)
      assert.deepEqual(await actor.post('act', command), state)
      const other = await clients[1 - turn].post('room', { code })
      assert.ok(!(actor.id in other.circuit.specials.hands))
      assert.deepEqual(other.players, state.players)
      assert.deepEqual(other.log, state.log)
    }
    if (state.turn === turn && state.status === 'playing') assert.equal(state.deadline, before.deadline)
    assert.ok(state.players.every(p => p.cash >= 0 && p.pos >= 0 && p.pos < 24))
    assert.equal(state.status, state.players.some(q => q.laps === 3) ? 'finished' : 'playing')
  }
  assert.equal(state.deadline, null)
  await ana.post('act', request(state, shake(1)), 400)
  assert.deepEqual(await bia.post('join', { code }), state)
  const result = (await bia.post('me')).rooms.find(r => r.code === code)
  assert.equal(result.status, 'finished')
  assert.equal(result.laps, 3)
  const max = Math.max(...state.players.map(p => p.cash))
  assert.deepEqual(result.winners.map(p => p.id), state.players.filter(p => p.cash === max).map(p => p.id))
  assert.deepEqual(result.winner, result.winners[0])
}
await finish(next)
// Mesmo um cliente que ainda envia a opção antiga abre o circuito de 24 casas.
const second = await ana.post('create', { ...options, world: 'circuit', dice: true, circuitSize: 36 })
assert.equal(second.circuit.size, undefined)
const pair = await bia.post('join', { code: second.code })
const ready = await ana.post('act', request(pair, start))
await bia.post('act', request(ready, shake(1)), 400)
await finish(ready)
console.log('OK · Duas partidas, gestos, sigilo, convite, isolamento, retomada e gravação única no D1 local.')
