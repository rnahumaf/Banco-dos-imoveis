import { act, expire, ranking, type Game, type Person, type Player } from '../shared/game'
import { circuitLaps, routeOf, circuitWinners } from '../shared/circuit'
import { proposalsFor } from '../shared/proposals'
import type { Account, ActionRequest, Home, Invite, Summary } from '../shared/api'

export class Failure extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
export function requireThat(ok: unknown, status: number, message: string): asserts ok {
  if (!ok) throw new Failure(status, message)
}
export type Row = { state: string; version: number; updated: number }
type Receipt = { id: string; version: number; digest: string }
type Receipts = Record<string, Receipt>
export type Entry = { game: Game; version: number; updated: number; receipts: Receipts; draws?: string }
export const changed = 'A sala mudou. Confira a jogada mais recente.'

// Cada palavra é privada e persiste com a sala. Descartamos apenas o sufixo que
// não se divide igualmente entre as faces ou entre as cartas de uma mão.
function refill(entry: Entry) {
  const words = crypto.getRandomValues(new Uint32Array(128))
  entry.draws = (entry.draws ?? '') + Array.from(words, n => n.toString(16).padStart(8, '0')).join('')
}
function picker(entry: Entry) {
  const { game, draws } = entry
  const { circuit } = game
  if (!circuit) return undefined
  if (circuit.specials) return (count: number) => {
    const limit = 4294967296 - 4294967296 % count
    for (;;) {
      if (!entry.draws) refill(entry)
      const value = parseInt(entry.draws!.slice(0, 8), 16)
      entry.draws = entry.draws!.slice(8)
      if (value < limit) return value % count
    }
  }
  return (count: number) => {
    // O índice muda a cada avanço, inclusive quando o relógio recupera vários prazos.
    const size = circuit.city ? 6 : 2
    const turn = circuit.last?.n ?? 0
    // O dado é público entre as duas confirmações. O evento usa outro sorteio.
    const index = circuit.city?.die === undefined ? turn : 2 * turn + Number(circuit.city.die > 0)
    const value = Number(draws?.[index])
    requireThat(size % count === 0 && value >= 0 && value < size, 500, 'Sorteio indisponível.')
    return Math.floor(value * count / size)
  }
}

async function write(db: D1Database, entry: Entry, now: number) {
  const { game, version, receipts } = entry
  if (game.circuit?.specials && game.status === 'playing') {
    if (!entry.draws || entry.draws.length < 128) refill(entry)
  } else if (game.circuit && game.status === 'playing') {
    const slots = game.circuit.city?.die === undefined ? 1 : 2
    const used = (game.circuit.last?.n ?? 0) * slots
    const reserve = routeOf(game).length * circuitLaps * game.players.length * slots
    // Recuos podem prolongar a partida. Reserve inclusive todos os prazos automáticos restantes.
    const needed = slots === 2 ? used + reserve : used + 1
    if ((entry.draws?.length ?? 0) < needed) {
      const length = used + reserve * slots
      // Seis possibilidades equiprováveis permitem grupos de dois ou três sem viés.
      const size = game.circuit.city ? 6 : 2
      const limit = 256 - 256 % size
      let draws = entry.draws ?? ''
      while (draws.length < length) {
        const bytes = crypto.getRandomValues(new Uint8Array(length - draws.length))
        for (const byte of bytes) if (byte < limit) draws += byte % size
      }
      entry.draws = draws
    }
  }
  if (game.status === 'finished') delete entry.draws
  for (const id of Object.keys(receipts))
    if (!game.players.some((p) => p.id === id)) delete receipts[id]
  const updated = Math.max(entry.updated, now)
  const res = await db
    .prepare('UPDATE rooms SET state=?, updated=?, version=version+1 WHERE code=? AND version=?')
    .bind(JSON.stringify({ ...game, receipts, draws: entry.draws }), updated, game.code, version)
    .run()
  if (!res.meta.changes) return false
  entry.updated = updated
  entry.version++
  return true
}
export async function save(db: D1Database, entry: Entry, now: number) {
  requireThat(await write(db, entry, now), 409, changed)
}
async function load(db: D1Database, code: string) {
  const row = await db.prepare('SELECT state,version,updated FROM rooms WHERE code=?').bind(code).first<Row>()
  requireThat(row, 404, 'Sala não encontrada. Confira o código.')
  return row
}
function unpack({ state, version, updated }: Row): Entry {
  // Os recibos e a sorte dos próximos turnos nunca entram em Game ou na resposta da sala.
  const { receipts = {}, draws, ...game } = JSON.parse(state) as Game & { receipts?: Receipts; draws?: string }
  return { game, version, updated, receipts, ...(draws !== undefined && { draws }) }
}
export async function resume(db: D1Database, row: Row, now: number, retry = true) {
  let entry = unpack(row)
  // Salas de desenvolvimento já iniciadas precisam compartilhar a sequência antes do primeiro prazo.
  if (entry.game.circuit && entry.game.status === 'playing' && entry.draws === undefined) {
    if (!(await write(db, entry, now))) {
      requireThat(retry, 409, changed)
      entry = unpack(await load(db, entry.game.code))
    }
  }
  if (!expire(entry.game, now, picker(entry)) || (await write(db, entry, now))) return entry
  // O relógio e as consultas podem resolver o mesmo prazo. Descarte a simulação que perdeu a gravação.
  requireThat(retry, 409, changed)
  entry = unpack(await load(db, entry.game.code))
  if (expire(entry.game, now, picker(entry))) await save(db, entry, now)
  return entry
}
export async function read(db: D1Database, code: string, now: number) {
  return resume(db, await load(db, code), now)
}

export async function submit(db: D1Database, entry: Entry, id: string, request: ActionRequest, now: number) {
  const { version, action, requestId } = request
  requireThat(Number.isSafeInteger(version) && version > 0, 400, 'Informe a versão da sala.')
  requireThat(
    action && typeof action === 'object' && !Array.isArray(action) && typeof action.type === 'string',
    400,
    'Escolha uma ação.',
  )
  if (requestId === undefined) {
    requireThat(entry.version === version, 409, changed)
    act(entry.game, id, action, now, picker(entry))
    await save(db, entry, now)
    return entry
  }
  requireThat(
    typeof requestId === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(requestId),
    400,
    'Identificador da ação inválido.',
  )
  const bytes = new TextEncoder().encode(JSON.stringify(action))
  const hash = await crypto.subtle.digest('SHA-256', bytes)
  const digest = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
  function repeated(current: Entry) {
    const last = current.receipts[id]
    if (last?.id !== requestId) return false
    requireThat(last.version === version && last.digest === digest, 409, changed)
    return true
  }
  if (repeated(entry)) return entry
  requireThat(entry.version === version, 409, changed)
  act(entry.game, id, action, now, picker(entry))
  // Só o último recibo por participante é necessário. Versões anteriores já não podem gravar.
  entry.receipts[id] = { id: requestId, version, digest }
  if (await write(db, entry, now)) return entry
  const current = await read(db, entry.game.code, now)
  requireThat(current.game.players.some((p) => p.id === id), 403, 'Você não participa desta sala.')
  requireThat(repeated(current), 409, changed)
  return current
}
const person = ({ id, name }: Player): Person => ({ id, name })
export async function home(db: D1Database, user: Account, now: number): Promise<Home> {
  const [rows, invites, friends] = await db.batch([
    db
      .prepare(
        `SELECT r.state, r.version, r.updated FROM members m JOIN rooms r ON r.code=m.code
      WHERE m.user=? ORDER BY r.updated DESC`,
      )
      .bind(user.id),
    db
      .prepare(
        `SELECT i.code, json_extract(r.state,'$.name') AS name, u.name AS sender,
        json_type(r.state,'$.circuit') = 'object' AS circuit
      FROM invitations i JOIN rooms r ON r.code=i.code JOIN users u ON u.id=i.sender
      WHERE i.user=? ORDER BY i.created DESC`,
      )
      .bind(user.id),
    db.prepare('SELECT u.id,u.name FROM friends f JOIN users u ON u.id=f.other WHERE f.user=?').bind(user.id),
  ])
  const contacts = new Map<string, Home['contacts'][number]>()
  // Uma estrela pertence à conta, mesmo depois de apagar o histórico das salas.
  for (const friend of friends.results as unknown as Person[])
    contacts.set(friend.id, { ...friend, games: 0, friend: true })
  const rooms: Summary[] = []
  for (const row of rows.results as unknown as Row[]) {
    const { game: g, updated } = await resume(db, row, now)
    if (!g.players.some((p) => p.id === user.id)) continue
    const { code, name, admin, hours, rounds, round, status, deadline } = g
    const winners =
      g.circuit && status === 'finished'
        ? circuitWinners(g).map(person)
        : g.manaus?.winners?.map((id) => g.players.find((p) => p.id === id)).filter((p) => !!p).map(person)
    const classic = !g.manaus && !g.circuit
    rooms.push({
      code,
      name,
      admin,
      hours,
      rounds,
      round,
      status,
      deadline,
      updated,
      ...(g.circuit && { world: 'circuit', laps: Math.max(...g.players.map((p) => p.laps ?? 0)) }),
      players: g.players.map(person),
      current: person(g.players[g.turn]),
      winner: status !== 'finished' ? null : classic ? person(ranking(g)[0]) : winners?.[0] ?? null,
      ...(winners && { winners }),
      pendingProposals: proposalsFor(g, user.id).filter((p) => p.to === user.id).length,
    })
    if (status !== 'lobby')
      for (const p of g.players) {
        if (p.id === user.id) continue
        const contact = contacts.get(p.id)
        contacts.set(p.id, {
          ...person(p),
          games: (contact?.games ?? 0) + 1,
          friend: contact?.friend ?? false,
        })
      }
  }
  rooms.sort((a, b) => b.updated - a.updated)
  const inviteRows = invites.results as (Omit<Invite, 'world'> & { circuit: number | null })[]
  const invitations = inviteRows.map(({ circuit, ...invite }): Invite =>
    circuit ? { ...invite, world: 'circuit' } : invite,
  )
  return { user, rooms, contacts: [...contacts.values()], invites: invitations }
}
export async function requireContact(db: D1Database, user: string, other: string) {
  const match = await db
    .prepare(
      `SELECT 1 FROM friends WHERE user=?1 AND other=?2
      UNION ALL
      SELECT 1 FROM members a JOIN members b ON b.code=a.code
      JOIN rooms r ON r.code=a.code WHERE a.user=?1 AND b.user=?2
      AND json_extract(r.state,'$.status') <> 'lobby' LIMIT 1`,
    )
    .bind(user, other)
    .first()
  requireThat(user !== other && match, 403, 'Escolha alguém com quem você já jogou.')
}
