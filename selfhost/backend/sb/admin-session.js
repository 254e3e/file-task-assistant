// Only admin sessions require this extra revocation check; customer behavior stays unchanged.
export async function adminSessionActive(query, conn, userId, sessionId) {
  const admins = await query(conn, 'SELECT user_id FROM admin_access WHERE user_id=? AND active=1', [userId]);
  if (!admins.length) return true;
  if (!sessionId) return false;
  const sessions = await query(conn, 'SELECT token_hash FROM auth_refresh_tokens WHERE user_id=? AND session_id=? AND revoked=0 LIMIT 1', [userId, sessionId]);
  return sessions.length > 0;
}
