import { read, Failure } from './db'

export default {
  async scheduled(_controller: ScheduledController, env: { DB: D1Database }) {
    const now = Date.now()
    const db = env.DB
    const due = await db
      .prepare('SELECT code FROM rooms WHERE deadline <= ? ORDER BY deadline LIMIT 18')
      .bind(now)
      .all<{ code: string }>()
    for (const { code } of due.results) {
      try {
        await read(db, code, now)
      } catch (e) {
        if (!(e instanceof Failure) || ![404, 409].includes(e.status)) throw e
      }
    }
    await db.batch(
      ['sessions', 'limits', 'proofs'].map((table) =>
        db.prepare('DELETE FROM ' + table + ' WHERE expires<=?').bind(now),
      ),
    )
  },
}
