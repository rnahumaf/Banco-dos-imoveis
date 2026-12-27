import { buildHeader, codePattern, type ActionRequest } from '../../shared/api'
import { HOUR, RuleError, create, view, join, type Options } from '../../shared/game'
import { home, read, save, submit, requireThat, requireContact, Failure, changed } from '../../server/db'
import { authenticate, identify, logout, limit, confirm, requestProof, emailOf } from '../../server/auth'
import { type Env, send } from '../../server/mail'

function newCode() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) => chars[n % 32]).join('')
}
function response(value: unknown, status = 200, cookie?: string) {
  const headers = new Headers({
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  if (cookie) headers.set('Set-Cookie', cookie)
  return new Response(JSON.stringify(value), { status, headers })
}
export const onRequest: PagesFunction<Env> = async ({ request, env }) => {
  const db = env.DB
  const now = Date.now()
  try {
    const url = new URL(request.url),
      endpoint = url.pathname.slice(5)
    if (endpoint === 'health' && request.method === 'GET') {
      await db.prepare('SELECT 1 FROM rooms LIMIT 1').first()
      return response({ ok: true, email: !!env.RESEND_API_KEY })
    }
    const origin = request.headers.get('Origin')
    requireThat(
      request.method === 'POST' && request.headers.get('Content-Type')?.split(';')[0] === 'application/json',
      405,
      'Requisição inválida.',
    )
    requireThat(
      !origin ||
        origin === url.origin ||
        (url.hostname === '127.0.0.1' && origin === 'http://127.0.0.1:5173'),
      403,
      'Origem inválida.',
    )
    requireThat(Number(request.headers.get('Content-Length')) <= 4096, 413, 'Pedido muito grande.')
    const body = await request.text()
    requireThat(body.length <= 4096, 413, 'Pedido muito grande.')
    const data = JSON.parse(body) as Record<string, string>
    requireThat(data && typeof data === 'object' && !Array.isArray(data), 400, 'Dados inválidos.')
    const ip = request.headers.get('CF-Connecting-IP') ?? 'local'
    if (['signup', 'login'].includes(endpoint))
      return response({ ok: true }, 200, await authenticate(env, request, endpoint, data, ip, now))
    if (endpoint === 'logout') return response({ ok: true }, 200, await logout(db, request))
    if (endpoint === 'forgot') {
      await requestProof(env, ip, emailOf(data.email), 'reset', now)
      return response({ ok: true })
    }
    if (endpoint === 'confirm') {
      await confirm(env, data, ip, now)
      return response({ ok: true })
    }
    const user = await identify(db, request, now)
    if (endpoint === 'me') return response(user ? await home(db, user, now) : null)
    requireThat(user, 401, 'Entre na sua conta para continuar.')
    if (endpoint === 'verify') {
      if (!user.verified) await requestProof(env, ip, user.email, 'verify', now)
      return response({ ok: true })
    }
    if (endpoint === 'friend') {
      requireThat(typeof data.target === 'string', 400, 'Escolha um jogador.')
      await requireContact(db, user.id, data.target)
      const statement = data.add
        ? 'INSERT OR IGNORE INTO friends(user,other) VALUES(?,?)'
        : 'DELETE FROM friends WHERE user=? AND other=?'
      await db.prepare(statement).bind(user.id, data.target).run()
      return response({ ok: true })
    }
    // O D1 decide qual versão pode jogar, inclusive se a aba usa uma URL de publicação antiga.
    const active = await db.prepare('SELECT build FROM alpha WHERE id=?').bind(1).first<{ build: string }>()
    requireThat(active, 503, 'Não foi possível conferir a versão do jogo.')
    const client = request.headers.get(buildHeader)
    // As abas abertas antes da primeira limpeza só saem da sala quando recebem 404.
    requireThat(client || endpoint !== 'room', 404, 'Esta partida terminou com a atualização da alpha.')
    requireThat(client === active.build, 412, 'Atualize a página para continuar jogando.')
    if (endpoint === 'create') {
      await limit(db, 'create:' + user.id, 12, HOUR, now)
      const game = create(newCode(), user, data as unknown as Options)
      await db
        .prepare('INSERT INTO rooms(code,state,updated,build) VALUES(?,?,?,?)')
        .bind(game.code, JSON.stringify(game), now, active.build)
        .run()
      return response(view(game, user.id, 1))
    }
    requireThat(
      typeof data.code === 'string' && codePattern.test(data.code),
      400,
      'Informe os 12 caracteres do código.',
    )
    if (endpoint === 'decline') {
      await db.prepare('DELETE FROM invitations WHERE code=? AND user=?').bind(data.code, user.id).run()
      return response({ ok: true })
    }
    if (endpoint === 'join') await limit(db, 'join:' + ip, 60, HOUR, now)
    const entry = await read(db, data.code, now)
    const g = entry.game
    const member = g.players.some((p) => p.id === user.id)
    if (endpoint === 'join' && !member) {
      join(g, user, (data as unknown as Options).avatar)
      await save(db, entry, now)
    } else {
      requireThat(member, 403, 'Você não participa desta sala.')
      // O relógio já resolveu prazos vencidos em read. Nunca confirme a versão antes de validar o membro.
      if (endpoint === 'room' && (data as Record<string, unknown>).knownVersion === entry.version)
        return response(null)
      if (endpoint === 'act') {
        const next = await submit(db, entry, user.id, data as unknown as ActionRequest, now)
        return response(view(next.game, user.id, next.version))
      } else if (endpoint === 'close') {
        requireThat(
          g.admin === user.id && g.status === 'lobby',
          403,
          'Só quem criou a sala pode encerrá-la antes da partida.',
        )
        const removed = await db
          .prepare('DELETE FROM rooms WHERE code=? AND version=?')
          .bind(g.code, entry.version)
          .run()
        requireThat(removed.meta.changes > 0, 409, changed)
        return response({ ok: true })
      } else if (endpoint === 'invite') {
        requireThat(g.status === 'lobby' && g.players.length < 6, 400, 'Esta sala não recebe mais jogadores.')
        await limit(db, 'invite:' + user.id, 24, HOUR, now)
        if (data.email) {
          requireThat(user.verified, 403, 'Confirme seu e-mail antes de enviar convites por e-mail.')
          const email = emailOf(data.email)
          requireThat(email !== user.email, 400, 'Escolha o e-mail de outra pessoa.')
          await limit(db, 'invite:' + email, 4, HOUR, now)
          await limit(db, 'outgoing:' + ip, 30, HOUR, now)
          await send(env, email, 'invite', g.code)
        } else {
          const target = data.target
          requireThat(
            typeof target === 'string' &&
              !g.blocked.includes(target) &&
              !g.players.some((p) => p.id === target),
            400,
            'Escolha outro jogador.',
          )
          await requireContact(db, user.id, target)
          const result = await db
            .prepare(
              `INSERT INTO invitations(user,code,sender,created)
            SELECT ?,code,?,? FROM rooms WHERE code=? AND version=?
            ON CONFLICT(user,code) DO UPDATE SET sender=excluded.sender,created=excluded.created`,
            )
            .bind(target, user.id, now, g.code, entry.version)
            .run()
          requireThat(result.meta.changes, 409, changed)
        }
        return response({ ok: true })
      } else requireThat(endpoint === 'room' || endpoint === 'join', 404, 'Página não encontrada.')
    }
    return response(view(g, user.id, entry.version))
  } catch (e) {
    if (e instanceof Failure) return response({ error: e.message }, e.status)
    if (e instanceof RuleError) return response({ error: e.message }, 400)
    if (e instanceof SyntaxError) return response({ error: 'Dados inválidos.' }, 400)
    return response({ error: 'Não foi possível concluir a ação. Tente novamente.' }, 500)
  }
}
