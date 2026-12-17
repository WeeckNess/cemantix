import { DatabaseSync } from 'node:sqlite'

export function openStore(filename) {
  const db = new DatabaseSync(filename)
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS profiles (uid TEXT PRIMARY KEY, name TEXT, normalized TEXT UNIQUE);
    CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, content TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS results (
      uid TEXT, code TEXT, round INTEGER, title TEXT, pageid INTEGER,
      rank INTEGER, elapsed INTEGER, guesses INTEGER, played INTEGER,
      PRIMARY KEY(uid,code,round)
    );
  `)
  const stmt = sql => db.prepare(sql)
  return {
    close: () => db.close(),
    profile: uid => stmt('SELECT name FROM profiles WHERE uid=?').get(uid),
    register(uid, name, key) {
      const owner = stmt('SELECT uid FROM profiles WHERE normalized=?').get(key)
      if (owner && owner.uid !== uid) throw Error('Ce pseudo est déjà pris.')
      stmt('INSERT OR REPLACE INTO profiles VALUES (?,?,?)').run(uid, name, key)
    },
    load(code) {
      const row = stmt('SELECT content FROM rooms WHERE code=?').get(code)
      return row && JSON.parse(row.content)
    },
    save(room) {
      db.exec('BEGIN')
      try {
        stmt('INSERT OR REPLACE INTO rooms VALUES (?,?)').run(room.code, JSON.stringify(room))
        if (room.article) {
          const article = room.article
          const title = article.title.map(t => typeof t === 'string' ? t : t.value).join('')
          const record = stmt('INSERT OR IGNORE INTO results VALUES (?,?,?,?,?,?,?,?,?)')
          for (const player of room.players) {
            const p = player.progress
            if (!player.playing || (!p.rank && room.phase !== 'ended')) continue
            record.run(player.uid, room.code, room.number, title, article.pageid, p.rank,
              p.finishedAt ? p.finishedAt - room.start : null, p.history.length, room.start)
          }
        }
        db.exec('COMMIT')
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
    stats(uid) {
      const totals = stmt(`SELECT COUNT(*) AS rounds, COUNT(elapsed) AS solved,
        COUNT(CASE WHEN rank=1 THEN 1 END) AS wins, MIN(elapsed) AS best, AVG(elapsed) AS average
        FROM results WHERE uid=?`).get(uid)
      const recent = stmt('SELECT title, pageid, rank, elapsed, guesses, played FROM results WHERE uid=? ORDER BY played DESC LIMIT 50').all(uid)
      return { ...totals, recent }
    }
  }
}
