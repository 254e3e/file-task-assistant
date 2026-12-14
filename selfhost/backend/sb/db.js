// MySQL access + value conversion between the app's JSON shapes and MySQL columns.
import mysql from 'mysql2/promise';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { takeCommitEffects } from './transaction-effects.js';

export const META = JSON.parse(readFileSync(new URL('./schema-meta.json', import.meta.url), 'utf8'));

let pool;
export function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      socketPath: process.env.DB_SOCKET || undefined,
      timezone: 'Z',
      dateStrings: true,
      charset: 'utf8mb4',
      connectionLimit: Number(process.env.DB_POOL_SIZE || 8),
      waitForConnections: true,
    });
    pool.on('connection', (c) => { c.query("SET time_zone='+00:00'"); });
  }
  return pool;
}

export async function query(conn, sql, params = []) {
  const [rows] = await (conn || getPool()).query(sql, params);
  return rows;
}

export async function tx(fn) {
  const conn = await getPool().getConnection();
  let out;
  let effects = [];
  try {
    await conn.beginTransaction();
    out = await fn(conn);
    await conn.commit();
    effects = takeCommitEffects(conn);
  } catch (e) {
    takeCommitEffects(conn);
    try { await conn.rollback(); } catch { /* ignore */ }
    throw e;
  } finally { conn.release(); }
  // Notifications start the moment the data is saved but run beside the reply, so the visitor never waits for the
  // mail server (and a slow or retrying mail server never holds the checkout page). Failures are logged only.
  for (const task of effects) {
    Promise.resolve().then(task).catch((e) => console.error('[post-commit] notification failed', e?.code || 'NOTIFICATION_FAILED'));
  }
  return out;
}

export const q = (name) => '`' + String(name).replace(/`/g, '') + '`';
export const uuid = () => randomUUID();

export function nowDb() { return toDbTime(new Date()); }
export function toDbTime(v) {
  if (v === null || v === undefined || v === '') return null;
  const d = v instanceof Date ? v : new Date(v);
  if (Number.isNaN(d.getTime())) throw new ApiError(400, '22007', `invalid input syntax for type timestamp: "${v}"`);
  return d.toISOString().replace('T', ' ').replace('Z', '');
}
export function fromDbTime(s) {
  if (s === null || s === undefined) return null;
  const str = String(s);
  const [date, time = '00:00:00'] = str.split(' ');
  return `${date}T${time}+00:00`;
}

export class ApiError extends Error {
  constructor(status, code, message, details = null, hint = null) { super(message); this.status = status; this.code = code; this.details = details; this.hint = hint; }
}

export function colMeta(table, col) { return META[table]?.columns?.[col]; }

export function toDb(table, col, v) {
  const m = colMeta(table, col);
  if (!m) throw new ApiError(400, 'PGRST204', `Could not find the '${col}' column of '${table}' in the schema cache`);
  if (v === null || v === undefined) return null;
  switch (m.type) {
    case 'json': case 'array': return JSON.stringify(v);
    case 'bool': return v === true || v === 'true' || v === 1 || v === '1' ? 1 : 0;
    case 'timestamp': return toDbTime(v);
    case 'int': { const n = Number(v); if (!Number.isFinite(n)) throw new ApiError(400, '22P02', `invalid input syntax for type integer: "${v}"`); return Math.trunc(n); }
    case 'numeric': { const n = Number(v); if (!Number.isFinite(n)) throw new ApiError(400, '22P02', `invalid input syntax for type numeric: "${v}"`); return n; }
    case 'uuid': { const s = String(v).toLowerCase(); if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s)) throw new ApiError(400, '22P02', `invalid input syntax for type uuid: "${v}"`); return s; }
    default: return typeof v === 'object' ? JSON.stringify(v) : String(v);
  }
}

export function fromDb(table, row) {
  const cols = META[table]?.columns || {};
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    const m = cols[k];
    if (!m || v === null || v === undefined) { out[k] = v ?? null; continue; }
    switch (m.type) {
      case 'json': case 'array': out[k] = typeof v === 'string' ? safeJson(v) : v; break;
      case 'bool': out[k] = v === 1 || v === true || v === '1'; break;
      case 'timestamp': out[k] = fromDbTime(v); break;
      case 'int': case 'numeric': out[k] = Number(v); break;
      default: out[k] = v;
    }
  }
  return out;
}
function safeJson(s) { try { return JSON.parse(s); } catch { return s; } }

// Apply column defaults (uuid, now(), literal) to a row being inserted.
export function withDefaults(table, row) {
  const cols = META[table].columns;
  const out = { ...row };
  for (const [name, m] of Object.entries(cols)) {
    if (out[name] !== undefined) continue;
    if (!m.default) continue;
    if (m.default.fn === 'uuid') out[name] = uuid();
    else if (m.default.fn === 'now') out[name] = new Date().toISOString();
    else if ('value' in m.default) out[name] = structuredClone(m.default.value);
  }
  return out;
}

export async function insertRow(conn, table, row) {
  const full = withDefaults(table, row);
  const keys = Object.keys(full).filter((k) => colMeta(table, k));
  for (const k of Object.keys(full)) if (!colMeta(table, k)) throw new ApiError(400, 'PGRST204', `Could not find the '${k}' column of '${table}' in the schema cache`);
  await query(conn, `INSERT INTO ${q(table)} (${keys.map(q).join(',')}) VALUES (${keys.map(() => '?').join(',')})`, keys.map((k) => toDb(table, k, full[k])));
  return full;
}

export async function selectOne(conn, table, where, lock = false) {
  const keys = Object.keys(where);
  const rows = await query(conn, `SELECT * FROM ${q(table)} WHERE ${keys.map((k) => `${q(k)}=?`).join(' AND ')} LIMIT 1${lock ? ' FOR UPDATE' : ''}`, keys.map((k) => toDb(table, k, where[k])));
  return rows[0] ? fromDb(table, rows[0]) : null;
}

export async function updateRows(conn, table, set, where) {
  const sk = Object.keys(set), wk = Object.keys(where);
  return query(conn, `UPDATE ${q(table)} SET ${sk.map((k) => `${q(k)}=?`).join(',')} WHERE ${wk.map((k) => `${q(k)}=?`).join(' AND ')}`,
    [...sk.map((k) => toDb(table, k, set[k])), ...wk.map((k) => toDb(table, k, where[k]))]);
}

export function mapDbError(e) {
  if (e instanceof ApiError) return e;
  const code = e && e.code;
  if (code === 'ER_DUP_ENTRY') return new ApiError(409, '23505', 'duplicate key value violates unique constraint', e.sqlMessage);
  if (code === 'ER_NO_REFERENCED_ROW_2' || code === 'ER_ROW_IS_REFERENCED_2') return new ApiError(409, '23503', 'violates foreign key constraint', e.sqlMessage);
  if (code === 'ER_CHECK_CONSTRAINT_VIOLATED' || code === 'ER_CONSTRAINT_FAILED') return new ApiError(400, '23514', 'violates check constraint', e.sqlMessage);
  if (code === 'ER_BAD_NULL_ERROR' || code === 'ER_NO_DEFAULT_FOR_FIELD') return new ApiError(400, '23502', 'null value violates not-null constraint', e.sqlMessage);
  if (code === 'ER_DATA_TOO_LONG') return new ApiError(400, '22001', 'value too long', e.sqlMessage);
  console.error('[db]', e);
  return new ApiError(500, 'XX000', 'Database error');
}
