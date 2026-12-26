import { resume, Failure, type Row } from './db'

export default {
  async scheduled(_controller: ScheduledController, env: { DB: D1Database }) {
    const now = Date.now()
    const db = env.DB
    const due = await db
      .prepare(
        `SELECT state,version,updated FROM rooms
         WHERE deadline IS NOT NULL AND (
           deadline <= ?1 OR (json_extract(state,'$.stage')='challenge' AND json_extract(state,'$.race.ends') <= ?1)
         )
         ORDER BY deadline LIMIT 18`,
      )
      .bind(now)
      .all<Row>()
    for (const row of due.results) {
      try {
        // No Worker, uma gravação concorrente encerra a tentativa sem outra consulta ao D1.
        await resume(db, row, now, false)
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
