import { act, expire, ranking, type Game, type Person, type Player } from '../shared/game'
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
export type Entry = { game: Game; version: number; updated: number; receipts: Receipts }
export const changed = 'A sala mudou. Confira a jogada mais recente.'

async function write(db: D1Database, entry: Entry, now: number) {
  const { game, version, receipts } = entry
  for (const id of Object.keys(receipts))
    if (!game.players.some((p) => p.id === id)) delete receipts[id]
  const updated = Math.max(entry.updated, now)
  const res = await db
    .prepare('UPDATE rooms SET state=?, updated=?, version=version+1 WHERE code=? AND version=?')
    .bind(JSON.stringify({ ...game, receipts }), updated, game.code, version)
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
  // Os recibos ficam fora de Game, inclusive nas salas antigas que ainda não têm esse campo.
  const { receipts = {}, ...game } = JSON.parse(state) as Game & { receipts?: Receipts }
  return { game, version, updated, receipts }
}
export async function resume(db: D1Database, row: Row, now: number, retry = true) {
  let entry = unpack(row)
  if (!expire(entry.game, now) || (await write(db, entry, now))) return entry
  // O relógio e as consultas podem resolver o mesmo prazo. Descarte a simulação que perdeu a gravação.
  requireThat(retry, 409, changed)
  entry = unpack(await load(db, entry.game.code))
  if (expire(entry.game, now)) await save(db, entry, now)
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
    act(entry.game, id, action, now)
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
  act(entry.game, id, action, now)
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
        `SELECT i.code, json_extract(r.state,'$.name') AS name, u.name AS sender
      FROM invitations i JOIN rooms r ON r.code=i.code JOIN users u ON u.id=i.sender
      WHERE i.user=? ORDER BY i.created DESC`,
      )
      .bind(user.id),
    db.prepare('SELECT other FROM friends WHERE user=?').bind(user.id),
  ])
  const contacts = new Map<string, Home['contacts'][number]>()
  const saved = new Set(friends.results.map((f) => (f as { other: string }).other))
  const rooms: Summary[] = []
  for (const row of rows.results as unknown as Row[]) {
    const { game: g, updated } = await resume(db, row, now)
    if (!g.players.some((p) => p.id === user.id)) continue
    const { code, name, admin, hours, rounds, round, status, deadline } = g
    const winners = g.manaus?.winners?.map(id => g.players.find(p => p.id === id)).filter(p => !!p).map(person)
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
      players: g.players.map(person),
      current: person(g.players[g.turn]),
      winner: status === 'finished' ? (g.manaus ? winners?.[0] ?? null : person(ranking(g)[0])) : null,
      ...(winners && { winners }),
      pendingProposals: proposalsFor(g, user.id).filter((p) => p.to === user.id).length,
    })
    if (status !== 'lobby')
      for (const p of g.players) {
        if (p.id === user.id) continue
        contacts.set(p.id, {
          ...person(p),
          games: (contacts.get(p.id)?.games ?? 0) + 1,
          friend: saved.has(p.id),
        })
      }
  }
  rooms.sort((a, b) => b.updated - a.updated)
  return { user, rooms, contacts: [...contacts.values()], invites: invites.results as unknown as Invite[] }
}
export async function sharedGame(db: D1Database, user: string, other: string) {
  const match = await db
    .prepare(
      `SELECT 1 FROM members a JOIN members b ON b.code=a.code
      JOIN rooms r ON r.code=a.code WHERE a.user=? AND b.user=?
      AND json_extract(r.state,'$.status') <> 'lobby' LIMIT 1`,
    )
    .bind(user, other)
    .first()
  requireThat(user !== other && match, 403, 'Escolha alguém com quem você já jogou.')
}
