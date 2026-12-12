import { derive } from '../shared/password'
import { HOUR } from '../shared/game'
import { requireThat } from './db'
import { send, type Env } from './mail'
import type { Account } from '../shared/api'

const day = 24 * HOUR
const hex = (buf: ArrayBuffer) =>
  Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
export const token = () => hex(crypto.getRandomValues(new Uint8Array(32)).buffer)
const hash = async (s: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
type AccountRow = Omit<Account, 'verified'> & { verified: number; password: string }
const account = (row: AccountRow): Account => ({
  id: row.id,
  name: row.name,
  email: row.email,
  verified: !!row.verified,
})

export function emailOf(s: unknown) {
  requireThat(
    typeof s === 'string' &&
      s.length <= 254 &&
      /^[a-z0-9._%+'-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(s.trim()),
    400,
    'Informe um e-mail válido.',
  )
  return s.trim().toLowerCase()
}
function validateCredential(value: unknown): asserts value is string {
  requireThat(typeof value === 'string' && /^[a-f0-9]{64}$/.test(value), 400, 'Senha inválida.')
}
async function protect(value: string, salt = token()) {
  validateCredential(value)
  return salt + '.' + (await derive(value, salt, 30000))
}
function equal(a: string, b: string) {
  let diff = a.length ^ b.length
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
export async function limit(db: D1Database, bucket: string, max: number, window: number, now: number) {
  const period = Math.floor(now / window)
  const key = await hash(bucket + '@' + period)
  const row = await db
    .prepare(
      `INSERT INTO limits(key,count,expires) VALUES(?,1,?)
    ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count`,
    )
    .bind(key, (period + 1) * window)
    .first<{ count: number }>()
  requireThat(row && row.count <= max, 429, 'Muitas tentativas. Aguarde um pouco antes de tentar novamente.')
}
function cookieName(request: Request) {
  return new URL(request.url).protocol === 'https:' ? '__Host-bdi' : 'bdi'
}
function cookie(request: Request, value: string) {
  const name = cookieName(request)
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${value ? 2592000 : 0}${name === 'bdi' ? '' : '; Secure'}`
}
function sessionID(request: Request) {
  const name = cookieName(request) + '='
  const key = request.headers
    .get('Cookie')
    ?.split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(name))
    ?.slice(name.length)
  return key && /^[a-f0-9]{64}$/.test(key) ? key : null
}
export async function identify(db: D1Database, request: Request, now: number) {
  const key = sessionID(request)
  if (!key) return null
  const row = await db
    .prepare(
      `SELECT u.id,u.name,u.email,u.verified FROM sessions s JOIN users u ON u.id=s.user
    WHERE s.hash=? AND s.expires>?`,
    )
    .bind(await hash(key), now)
    .first<AccountRow>()
  return row ? account(row) : null
}
export async function logout(db: D1Database, request: Request) {
  const key = sessionID(request)
  if (key)
    await db
      .prepare('DELETE FROM sessions WHERE hash=?')
      .bind(await hash(key))
      .run()
  return cookie(request, '')
}
type Body = Record<string, string>
export async function authenticate(
  env: Env,
  req: Request,
  method: string,
  data: Body,
  ip: string,
  now: number,
) {
  const db = env.DB
  await limit(db, 'auth:' + ip, 30, HOUR / 4, now)
  const email = emailOf(data.email)
  await limit(db, 'password:' + email, 12, HOUR / 4, now)
  validateCredential(data.password)
  let id: string
  if (method === 'signup') {
    const name = typeof data.name === 'string' ? data.name.trim().replace(/\s+/g, ' ') : ''
    requireThat(
      name.length >= 2 && name.length <= 24 && !/[\u0000-\u001f<>]/.test(name),
      400,
      'Escolha um nome com 2 a 24 caracteres.',
    )
    id = crypto.randomUUID()
    const result = await db
      .prepare('INSERT OR IGNORE INTO users(id,name,email,password,created) VALUES(?,?,?,?,?)')
      .bind(id, name, email, await protect(data.password), now)
      .run()
    requireThat(result.meta.changes, 409, 'Este e-mail já tem uma conta. Entre ou recupere a senha.')
  } else {
    const row = await db.prepare('SELECT * FROM users WHERE email=?').bind(email).first<AccountRow>()
    const digest = await protect(data.password, row?.password.split('.')[0])
    requireThat(row && equal(row.password, digest), 401, 'E-mail ou senha incorretos.')
    id = row.id
  }
  const key = token()
  await db
    .prepare('INSERT INTO sessions(hash,user,expires) VALUES(?,?,?)')
    .bind(await hash(key), id, now + 30 * day)
    .run()
  return cookie(req, key)
}
export async function requestProof(
  env: Env,
  ip: string,
  email: string,
  kind: 'verify' | 'reset',
  now: number,
) {
  const db = env.DB
  await limit(db, 'request:' + ip, 10, HOUR, now)
  await limit(db, 'mail:' + email, 3, HOUR, now)
  const row = await db.prepare('SELECT id FROM users WHERE email=?').bind(email).first<{ id: string }>()
  if (!row) return
  const code = token()
  await db
    .prepare('INSERT INTO proofs(hash,user,kind,expires) VALUES(?,?,?,?)')
    .bind(await hash(code), row.id, kind, now + HOUR / 2)
    .run()
  await send(env, email, kind, code)
}
export async function confirm(env: Env, data: Body, ip: string, now: number) {
  const db = env.DB
  await limit(db, 'confirm:' + ip, 20, HOUR, now)
  const reset = data.kind === 'reset'
  requireThat((reset || data.kind === 'verify') && /^[a-f0-9]{64}$/.test(data.code), 400, 'Link inválido.')
  const key = await hash(data.code)
  const invalid = 'Este link já foi usado, expirou ou pertence a outro e-mail.'
  const row = await db
    .prepare(
      `SELECT u.id,u.email FROM users u JOIN proofs p ON p.user=u.id
    WHERE p.hash=? AND p.kind=? AND p.expires>?`,
    )
    .bind(key, data.kind, now)
    .first<AccountRow>()
  requireThat(row, 400, invalid)
  if (reset) requireThat(row.email === emailOf(data.email), 400, invalid)
  const password = reset ? await protect(data.password) : null
  const statements = [
    db
      .prepare(
        `UPDATE users SET verified=1,password=COALESCE(?,password)
      WHERE id=? AND EXISTS(SELECT 1 FROM proofs WHERE hash=? AND expires>?)`,
      )
      .bind(password, row.id, key, now),
  ]
  if (reset)
    statements.push(
      db
        .prepare('DELETE FROM sessions WHERE user=? AND EXISTS(SELECT 1 FROM proofs WHERE hash=?)')
        .bind(row.id, key),
    )
  statements.push(
    db
      .prepare('DELETE FROM proofs WHERE user=? AND kind=? AND EXISTS(SELECT 1 FROM proofs WHERE hash=?)')
      .bind(row.id, data.kind, key),
  )
  const [result] = await db.batch(statements)
  requireThat(result.meta.changes, 400, invalid)
}
