import { expire, ranking, type Game, type Person, type Player } from '../shared/game'
import type { Account, Home, Invite, Summary } from '../shared/api'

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
export type Entry = { game: Game; version: number }
export const changed = 'A sala mudou. Confira a jogada mais recente.'

export async function save(db: D1Database, entry: Entry, now: number) {
  const { game, version } = entry
  const res = await db
    .prepare('UPDATE rooms SET state=?, updated=?, version=version+1 WHERE code=? AND version=?')
    .bind(JSON.stringify(game), now, game.code, version)
    .run()
  requireThat(res.meta.changes > 0, 409, changed)
  entry.version++
}
export async function read(db: D1Database, code: string, now: number): Promise<Entry> {
  const row = await db.prepare('SELECT state,version FROM rooms WHERE code=?').bind(code).first<Row>()
  requireThat(row, 404, 'Sala não encontrada. Confira o código.')
  const entry = { game: JSON.parse(row.state) as Game, version: row.version }
  if (expire(entry.game, now)) await save(db, entry, now)
  return entry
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
    const g: Game = JSON.parse(row.state)
    if (expire(g, now)) await save(db, { game: g, version: row.version }, now)
    const { code, name, admin, hours, rounds, round, status, deadline } = g
    rooms.push({
      code,
      name,
      admin,
      hours,
      rounds,
      round,
      status,
      deadline,
      updated: row.updated,
      players: g.players.map(person),
      current: person(g.players[g.turn]),
      winner: status === 'finished' ? person(ranking(g)[0]) : null,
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
