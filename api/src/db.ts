import type { Identity } from './auth';

/** Makes sure the user row exists and writes one audit entry per new Access session. */
export async function recordSession(db: D1Database, who: Identity): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  await db
    .prepare('INSERT INTO core_users (id, email, created_at) VALUES (?1, ?2, ?3) ON CONFLICT (email) DO NOTHING')
    .bind(crypto.randomUUID(), who.email, now)
    .run();

  // Both statements run in one transaction; the audit row is written only for a newer session.
  await db.batch([
    db
      .prepare(
        `INSERT INTO core_audit_log (id, at, user_id, action)
         SELECT ?1, ?2, id, 'sign_in' FROM core_users WHERE email = ?3 AND last_session_iat < ?4`,
      )
      .bind(crypto.randomUUID(), now, who.email, who.sessionIat),
    db
      .prepare('UPDATE core_users SET last_session_iat = ?1 WHERE email = ?2 AND last_session_iat < ?1')
      .bind(who.sessionIat, who.email),
  ]);
}
