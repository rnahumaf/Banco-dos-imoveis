// Contra o Pages e o D1 locais. As contas são fictícias e não recebem e-mails.
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'

const base = 'http://127.0.0.1:8788/api/'
async function client(name) {
  const data = { name, email: randomUUID() + '@example.invalid', password: randomBytes(32).toString('hex') }
  let cookie = ''
  async function post(endpoint, body = {}, expected = 200) {
    const response = await fetch(base + endpoint, {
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

const request = ({ code, version }, action) => ({ code, version, action, requestId: randomUUID() })
const send = (player, room, action, expected) => player.post('act', request(room, action), expected)
const options = { name: 'Centro', hours: 12, rounds: 8 }
const city = { ...options, world: 'manaus', rounds: 0 }
const [ana, bia, caio] = await Promise.all(['Ana', 'Bia', 'Caio'].map(client))
const roll = { type: 'roll' }
const move = { type: 'move', path: [0, 1] }
const buy = { type: 'invest', tile: 1, operation: 'buy' }
const feira = { type: 'experience', activity: 'feira', choice: 0 }
const casarao = { type: 'project', project: 'casarao' }
const end = { type: 'end' }

// O mesmo perfil participa de duas partidas distintas. Clientes sem world continuam na V11.
const legacy = await caio.post('create', options)
assert.equal(legacy.market.rules, 11)
assert.equal(legacy.players[0].cash, 1800)
assert.equal(legacy.stage, 'roll')
assert.ok(!('manaus' in legacy))
const old = { code: legacy.code }
const guest = await ana.post('join', old)
const classic = await send(caio, guest, { type: 'start' })
const waiting = await send(caio, classic, { type: 'roll', free: true })
assert.equal(waiting.stage, 'route')
await send(caio, waiting, move, 400)

await ana.post('create', { ...city, world: 'desconhecido' }, 400)
const lobby = await ana.post('create', { ...city, avatar: 3 })
assert.equal(lobby.manaus.version, 2)
assert.equal(lobby.rounds, 0)
assert.equal(lobby.stage, 'explore')
const room = { code: lobby.code }
const joined = await bia.post('join', { ...room, avatar: 4 })
const rules = { reserve: 713, buy: false, upgrade: false, way: 0 }
const configured = await send(ana, joined, { type: 'rules', rules })
const initial = await send(ana, configured, { type: 'start' })
assert.equal(initial.stage, 'explore')
assert.equal(initial.manaus.actions, 4)
assert.equal(initial.manaus.remaining, 8)
assert.deepEqual(initial.manaus.projects, [])
assert.ok(!('dice' in initial.manaus || 'invested' in initial.manaus))
assert.deepEqual(initial.settings, rules)
assert.deepEqual(initial.players.map((p) => p.cash), [620, 620])
assert.deepEqual(initial.players.map((p) => p.avatar), [3, 4])
const known = { ...room, knownVersion: initial.version }
assert.equal(await ana.post('room', known), null)
assert.equal(await bia.post('room', known), null)
await caio.post('room', known, 403)
await caio.post('room', room, 403)
await send(caio, initial, casarao, 403)
await caio.post('join', room, 400)
await send(bia, initial, casarao, 400)
await send(ana, initial, roll, 400)
await send(ana, initial, { ...roll, dice: 1 }, 400)
await send(ana, initial, { ...casarao, project: 'inexistente' }, 400)
await send(ana, initial, { ...casarao, owner: bia.id }, 400)
assert.equal(await ana.post('room', known), null)
const launch = request(initial, casarao)
const project = await ana.post('act', launch)
assert.equal(project.version, initial.version + 1)
assert.equal(project.players[0].cash, initial.players[0].cash - 45)
assert.equal(project.manaus.actions, 3)
assert.equal(project.manaus.remaining, 8)
assert.equal(project.manaus.projects.length, 1)
assert.equal(project.manaus.projects[0].owner, ana.id)
assert.equal(project.manaus.projects[0].stage, 1)
assert.deepEqual(await ana.post('act', launch), project)
await send(ana, project, casarao, 400)
const changed = await bia.post('room', known)
assert.equal(changed.version, project.version)
assert.deepEqual(changed.manaus, project.manaus)
assert.deepEqual(changed.settings, { reserve: 300, buy: true })
await send(ana, project, { type: 'route', way: 0 }, 400)
await send(ana, project, { ...move, express: true }, 400)
await send(bia, project, move, 400)
const tooFar = Array.from({ length: project.manaus.remaining + 2 }, (_, i) => i % 2)
for (const path of [null, [], [0], [0, 0], [1, 0], [0, '1'], [0, 1.5], [0, 999], tooFar])
  await send(ana, project, { type: 'move', path }, 400)
assert.deepEqual(await ana.post('room', room), project)

// Mesmo pedido simultâneo e duas intenções distintas disputando a mesma versão.
const travel = request(project, move)
const [moved, repeated] = await Promise.all([ana.post('act', travel), ana.post('act', travel)])
assert.deepEqual(repeated, moved)
assert.equal(moved.version, project.version + 1)
assert.equal(moved.players[0].pos, 1)
assert.deepEqual(moved.manaus.journey.path, [0, 1])
assert.equal(moved.manaus.remaining, project.manaus.remaining - moved.manaus.journey.cost)
assert.equal(moved.manaus.actions, 3)
assert.equal(moved.deadline, initial.deadline)
await send(ana, moved, move, 400)
await send(ana, moved, { ...buy, tile: 2 }, 400)
await ana.post('act', { ...travel, action: buy }, 409)
const attempts = [request(moved, buy), request(moved, buy)]
const statuses = await Promise.all(attempts.map((body) => ana.post('act', body, 0)))
assert.deepEqual([...statuses].sort(), [200, 409])
const receipt = attempts[statuses.indexOf(200)]
const bought = await ana.post('room', room)
assert.equal(bought.version, moved.version + 1)
assert.equal(bought.lots[1].owner, ana.id)
assert.equal(bought.manaus.actions, 1)
assert.deepEqual(bought.manaus.projects, project.manaus.projects)
assert.equal(bought.players[0].cash, moved.players[0].cash - 220)
assert.equal(bought.players[1].cash, moved.players[1].cash)
await send(ana, bought, buy, 400)
await send(ana, bought, { ...buy, operation: 'upgrade' }, 400)
const terms = {
  type: 'propose', to: ana.id, give: { cash: 220, tiles: [] }, want: { cash: 0, tiles: [1] },
}
await send(bia, bought, terms, 400)

await ana.post('logout')
await ana.post('room', room, 401)
await ana.post('room', { ...room, knownVersion: bought.version }, 401)
const watching = await bia.post('room', room)
assert.deepEqual(watching.players, bought.players)
assert.deepEqual(watching.settings, { reserve: 300, buy: true })
assert.deepEqual(watching.manaus, bought.manaus)
await ana.login()
assert.deepEqual(await ana.post('join', room), bought)
assert.deepEqual(await ana.post('act', receipt), bought)
const visiting = request(bought, feira)
const visited = await ana.post('act', visiting)
assert.equal(visited.players[0].cash, bought.players[0].cash + 40)
assert.equal(visited.manaus.actions, 0)
assert.deepEqual(visited.manaus.journals[ana.id].discoveries, ['feira'])
assert.deepEqual(await ana.post('act', visiting), visited)
await send(ana, visited, feira, 400)
await send(ana, visited, { ...buy, operation: 'work' }, 400)
const turn = request(visited, end)
const passed = await ana.post('act', turn)
assert.equal(passed.turn, 1)
assert.equal(passed.stage, 'explore')
assert.equal(passed.manaus.actions, 4)
assert.equal(passed.manaus.remaining, 8)
assert.equal(passed.manaus.worked, false)
assert.ok(!passed.manaus.visited)

const second = await bia.post('join', room)
await send(ana, second, move, 400)
const next = await send(bia, second, move)
const resumed = await ana.post('act', turn)
assert.equal(resumed.version, next.version)
assert.deepEqual(resumed.manaus, next.manaus)
assert.deepEqual(resumed.settings, rules)
assert.deepEqual(await ana.post('room', room), resumed)
await ana.post('act', receipt, 409)
assert.deepEqual(next.players.map((p) => p.pos), [1, 1])
assert.deepEqual(next.players.map((p) => p.cash), second.players.map((p) => p.cash))
const work = { ...buy, operation: 'work' }
const worked = await send(bia, next, work)
assert.equal(worked.manaus.actions, 3)
assert.equal(worked.manaus.worked, true)
await send(bia, worked, work, 400)
const sent = await send(bia, worked, terms)
assert.equal(sent.manaus.actions, 2)
assert.equal(sent.proposals.length, 1)
const accept = { type: 'respond', proposal: sent.proposals[0].id, decision: 'accept' }
await send(ana, sent, accept, 400)
assert.equal(await bia.post('room', { ...room, knownVersion: sent.version }), null)
const closed = await send(bia, sent, end)
assert.equal(closed.turn, 0)
assert.equal(closed.round, 2)
assert.equal(closed.manaus.actions, 4)
const offer = await ana.post('join', room)
assert.equal(offer.version, closed.version)
assert.deepEqual(offer.proposals, sent.proposals)
const decision = request(offer, accept)
const [accepted, retry] = await Promise.all([ana.post('act', decision), ana.post('act', decision)])
assert.deepEqual(accepted, retry)
assert.equal(accepted.version, offer.version + 1)
assert.equal(accepted.manaus.actions, 3)
assert.equal(accepted.lots[1].owner, bia.id)
assert.deepEqual(accepted.players.map((p, i) => p.cash - offer.players[i].cash), [220, -220])
assert.deepEqual(accepted.proposals, [])
await send(ana, accepted, accept, 400)
assert.deepEqual(await caio.post('room', old), waiting)
const oldMove = await send(caio, waiting, { type: 'route', way: 0 })
assert.equal(oldMove.players[0].pos, 1)
assert.ok(!('manaus' in oldMove))

for (const state of [changed, bought, watching, visited, second, resumed, closed, accepted]) {
  const body = JSON.stringify(state)
  for (const key of ['receipts', 'blocked', 'rules', 'turnSummaries', 'proposalSends', 'proposalSeq'])
    assert.ok(!(key in state))
  const keys = [receipt, travel, launch, decision].map((r) => r.requestId)
  for (const value of ['@example.invalid', '"password"', ...keys])
    assert.ok(!body.includes(value))
}
const account = await ana.post('me')
assert.equal(account.rooms.length, 2)
const summary = account.rooms.find((r) => r.code === room.code)
assert.equal(summary.current.id, ana.id)
assert.equal(summary.round, 2)
assert.equal(summary.rounds, 0)
assert.equal(summary.pendingProposals, 0)
assert.ok(!('settings' in summary || 'receipts' in summary || 'journals' in summary || 'proposals' in summary))
assert.deepEqual((await caio.post('me')).rooms.map((r) => r.code), [old.code])
const fresh = await ana.post('create', city)
assert.notEqual(fresh.code, room.code)
assert.deepEqual(fresh.lots, {})
assert.equal(fresh.players[0].pos, 0)
assert.deepEqual(fresh.manaus, lobby.manaus)
await ana.post('close', { code: fresh.code })
const persisted = await bia.post('room', room)
assert.equal(persisted.version, accepted.version)
assert.deepEqual(persisted.players, accepted.players)
assert.deepEqual(persisted.lots, accepted.lots)
assert.deepEqual(persisted.manaus, accepted.manaus)
console.log('OK · Legado de Manaus e V11, retomada, sigilo, projetos, pontos de ação, compra e negociação única.')
