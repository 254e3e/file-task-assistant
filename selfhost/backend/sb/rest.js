// Subset of the PostgREST HTTP API (the protocol @supabase/supabase-js speaks) backed by MySQL.
import { META, ApiError, query, tx, q, toDb, fromDb, withDefaults, colMeta, mapDbError } from './db.js';
import { rule } from './policy.js';
import { afterInsert, afterUpdate, beforeChange, tablesWithInsertHooks } from './hooks.js';
import { callRpc } from './rpc.js';

const RESERVED = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']);
const OPS = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' };

function column(table, raw) {
  const m = String(raw).trim().match(/^([a-z_][a-z0-9_]*)((?:->>?[a-zA-Z0-9_]+)*)$/);
  if (!m || !colMeta(table, m[1])) throw new ApiError(400, '42703', `column ${table}.${raw} does not exist`);
  if (!m[2]) return { sql: q(m[1]), name: m[1], json: false };
  const parts = [...m[2].matchAll(/(->>?)([a-zA-Z0-9_]+)/g)];
  const path = '$' + parts.map((p) => (/^\d+$/.test(p[2]) ? `[${p[2]}]` : `."${p[2]}"`)).join('');
  const text = parts[parts.length - 1][1] === '->>';
  const ex = `JSON_EXTRACT(${q(m[1])}, '${path}')`;
  return { sql: text ? `JSON_UNQUOTE(${ex})` : ex, name: m[1], json: true };
}

function splitTop(s) {
  const out = []; let depth = 0, quote = false, cur = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '"' && s[i - 1] !== '\\') quote = !quote;
    if (!quote && ch === '(') depth++;
    if (!quote && ch === ')') depth--;
    if (!quote && depth === 0 && ch === ',') { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur !== '') out.push(cur);
  return out;
}
const unquote = (v) => (v.length >= 2 && v.startsWith('"') && v.endsWith('"') ? v.slice(1, -1).replace(/\\"/g, '"') : v);

function value(table, col, v) {
  if (col.json) return v;
  const m = colMeta(table, col.name);
  if (m.type === 'bool') return v === 'true' ? 1 : v === 'false' ? 0 : v;
  if (m.type === 'json' || m.type === 'array') return v;
  return toDb(table, col.name, v);
}

function condition(table, colRaw, expr) {
  const col = column(table, colRaw);
  let negate = false;
  let m = expr.match(/^([a-z]+)\.([\s\S]*)$/);
  if (m && m[1] === 'not') { negate = true; m = m[2].match(/^([a-z]+)\.([\s\S]*)$/); }
  if (!m) throw new ApiError(400, 'PGRST100', `failed to parse filter (${expr})`);
  const [, op, raw] = m;
  let sql, params = [];
  if (OPS[op]) { sql = `${col.sql} ${OPS[op]} ?`; params = [value(table, col, unquote(raw))]; }
  else if (op === 'like' || op === 'ilike') {
    const pat = unquote(raw).replace(/\*/g, '%');
    sql = op === 'ilike' ? `LOWER(${col.sql}) LIKE LOWER(?)` : `${col.sql} LIKE BINARY ?`; params = [pat];
  } else if (op === 'in') {
    const inner = raw.replace(/^\(/, '').replace(/\)$/, '');
    const list = inner === '' ? [] : splitTop(inner).map((x) => value(table, col, unquote(x.trim())));
    sql = list.length ? `${col.sql} IN (${list.map(() => '?').join(',')})` : '1=0'; params = list;
  } else if (op === 'is') {
    const v = raw.toLowerCase();
    sql = v === 'null' ? `${col.sql} IS NULL` : v === 'true' ? `${col.sql} = 1` : v === 'false' ? `${col.sql} = 0` : (() => { throw new ApiError(400, 'PGRST100', 'bad is filter'); })();
  } else if (op === 'cs' || op === 'cd') {
    let json = unquote(raw);
    if (json.startsWith('{') && !json.includes(':')) json = JSON.stringify(json.slice(1, -1) === '' ? [] : splitTop(json.slice(1, -1)).map((x) => unquote(x.trim())));
    sql = op === 'cs' ? `JSON_CONTAINS(${col.sql}, ?)` : `JSON_CONTAINS(?, ${col.sql})`; params = [json];
  } else throw new ApiError(400, 'PGRST100', `unsupported operator ${op}`);
  return negate ? [`NOT (${sql})`, params] : [sql, params];
}

function logic(table, kind, body, negate = false) {
  const parts = splitTop(body.replace(/^\(/, '').replace(/\)$/, '')).map((item) => {
    item = item.trim();
    const g = item.match(/^(not\.)?(and|or)(\([\s\S]*\))$/);
    if (g) return logic(table, g[2], g[3], !!g[1]);
    const m = item.match(/^([a-z_][a-z0-9_]*(?:->>?[a-zA-Z0-9_]+)*)\.([\s\S]+)$/);
    if (!m) throw new ApiError(400, 'PGRST100', `failed to parse logic tree (${item})`);
    return condition(table, m[1], m[2]);
  });
  if (!parts.length) return ['1=1', []];
  const sql = '(' + parts.map((p) => p[0]).join(kind === 'or' ? ' OR ' : ' AND ') + ')';
  return [negate ? `NOT ${sql}` : sql, parts.flatMap((p) => p[1])];
}

function where(table, params, extra) {
  const clauses = [], values = [];
  for (const [key, val] of params) {
    if (RESERVED.has(key)) continue;
    let c;
    if (key === 'or' || key === 'and') c = logic(table, key, val);
    else if (key === 'not.or' || key === 'not.and') c = logic(table, key.slice(4), val, true);
    else c = condition(table, key, val);
    clauses.push(c[0]); values.push(...c[1]);
  }
  if (extra) { clauses.push(extra[0]); values.push(...extra[1]); }
  return [clauses.length ? ' WHERE ' + clauses.join(' AND ') : '', values];
}

function selectList(table, sel) {
  if (!sel || sel.trim() === '*') return { sql: '*', fields: null };
  const fields = splitTop(sel).map((f) => f.trim()).filter(Boolean);
  const out = [];
  for (const f of fields) {
    if (f === '*') return { sql: '*', fields: null };
    if (f.includes('(')) throw new ApiError(400, 'PGRST200', `Could not find a relationship for '${f}' in the schema cache`);
    const m = f.match(/^(?:([a-zA-Z_][a-zA-Z0-9_]*):)?([a-z_][a-z0-9_]*(?:->>?[a-zA-Z0-9_]+)*)(?:::[a-z]+)?$/);
    if (!m) throw new ApiError(400, 'PGRST100', `failed to parse select (${f})`);
    const col = column(table, m[2]);
    const alias = m[1] || (col.json ? m[2].split(/->>?/).pop() : col.name);
    out.push({ col, alias });
  }
  return { sql: out.map((o) => `${o.col.sql} AS ${q(o.alias)}`).join(','), fields: out };
}

function shape(table, rows, fields) {
  return rows.map((r) => {
    const conv = fromDb(table, r);
    if (!fields) return conv;
    const o = {};
    for (const f of fields) {
      const v = conv[f.alias];
      o[f.alias] = f.col.json && typeof v === 'string' && f.col.sql.startsWith('JSON_EXTRACT') ? safe(v) : v;
    }
    return o;
  });
}
const safe = (v) => { try { return JSON.parse(v); } catch { return v; } };

function orderBy(table, order) {
  if (!order) return '';
  return ' ORDER BY ' + splitTop(order).map((part) => {
    const [c, ...mods] = part.trim().split('.');
    const col = column(table, c).sql;
    const desc = mods.includes('desc');
    const nullsFirst = mods.includes('nullsfirst') || (!mods.includes('nullslast') && desc);
    return `(${col} IS NULL) ${nullsFirst ? 'DESC' : 'ASC'}, ${col} ${desc ? 'DESC' : 'ASC'}`;
  }).join(', ');
}

function prefer(req) {
  const p = {}; for (const part of (req.headers.get('prefer') || '').split(',')) { const [k, v] = part.trim().split('='); if (k) p[k] = v ?? true; }
  return p;
}

function json(status, body, headers = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...headers } });
}

function representation(req, table, rows, status, extraHeaders = {}) {
  const p = prefer(req);
  const accept = req.headers.get('accept') || '';
  if (p.return !== 'representation') return new Response(null, { status: status === 200 ? 204 : status, headers: extraHeaders });
  if (accept.includes('vnd.pgrst.object')) {
    if (rows.length !== 1) return json(406, { code: 'PGRST116', details: `The result contains ${rows.length} rows`, hint: null, message: 'JSON object requested, multiple (or no) rows returned' });
    return json(status, rows[0], extraHeaders);
  }
  return json(status, rows, extraHeaders);
}

async function readRows(conn, table, params, extra, lock = false) {
  const [w, vals] = where(table, params, extra);
  const rows = await query(conn, `SELECT * FROM ${q(table)}${w}${lock ? ' FOR UPDATE' : ''}`, vals);
  return rows.map((r) => fromDb(table, r));
}
const pkWhere = (table, row) => { const pk = META[table].pk; return [pk.map((k) => `${q(k)}=?`).join(' AND '), pk.map((k) => toDb(table, k, row[k]))]; };

export async function handleRest(req, path, ctx) {
  const url = new URL(req.url);
  const rpc = path.match(/^\/rpc\/([a-z_]+)$/);
  if (rpc) {
    let args = {};
    if (req.method === 'GET') args = Object.fromEntries(url.searchParams); else { const t = await req.text(); args = t ? JSON.parse(t) : {}; }
    const result = await callRpc(rpc[1], args, ctx);
    return json(200, result === undefined ? null : result);
  }
  const m = path.match(/^\/([a-z_]+)$/);
  if (!m || !META[m[1]]) return json(404, { code: '42P01', message: `relation "public.${m && m[1]}" does not exist`, details: null, hint: null });
  const table = m[1];
  const params = [...url.searchParams];
  const method = req.method;

  if (method === 'GET' || method === 'HEAD') {
    const r = await rule(table, 'select', ctx);
    const extra = r.allowed ? r.where : ['1=0', []];
    const [w, vals] = where(table, params, extra);
    const sel = selectList(table, url.searchParams.get('select'));
    const limit = url.searchParams.get('limit'), offset = url.searchParams.get('offset');
    let sql = `SELECT ${sel.sql} FROM ${q(table)}${w}${orderBy(table, url.searchParams.get('order'))}`;
    let lim = limit !== null ? Math.max(0, parseInt(limit, 10) || 0) : null, off = offset !== null ? Math.max(0, parseInt(offset, 10) || 0) : 0;
    const range = req.headers.get('range');
    if (range) { const rm = range.match(/^(\d+)-(\d*)$/); if (rm) { off = Number(rm[1]); if (rm[2]) lim = Number(rm[2]) - off + 1; } }
    if (lim !== null) sql += ` LIMIT ${lim} OFFSET ${off}`; else if (off) sql += ` LIMIT 18446744073709551615 OFFSET ${off}`;
    const p = prefer(req);
    const rows = method === 'HEAD' ? [] : shape(table, await query(null, sql, vals), sel.fields);
    let total = '*';
    if (p.count) { const [c] = await query(null, `SELECT COUNT(*) AS n FROM ${q(table)}${w}`, vals); total = Number(c.n); }
    const end = off + rows.length - 1;
    const headers = { 'content-range': `${rows.length ? `${off}-${end}` : '*'}/${total}` };
    if (method === 'HEAD') return new Response(null, { status: 200, headers });
    const accept = req.headers.get('accept') || '';
    if (accept.includes('vnd.pgrst.object')) {
      if (rows.length !== 1) return json(406, { code: 'PGRST116', details: `The result contains ${rows.length} rows`, hint: null, message: 'JSON object requested, multiple (or no) rows returned' });
      return json(200, rows[0], headers);
    }
    return json(200, rows, headers);
  }

  if (method === 'POST') {
    const r = await rule(table, 'insert', ctx);
    if (!r.allowed) throw new ApiError(ctx.role === 'anon' ? 401 : 403, '42501', `new row violates row-level security policy for table "${table}"`);
    const text = await req.text();
    const body = text ? JSON.parse(text) : {};
    const list = Array.isArray(body) ? body : [body];
    const p = prefer(req);
    const upsert = p.resolution === 'merge-duplicates' || p.resolution === 'ignore-duplicates';
    const conflict = (url.searchParams.get('on_conflict') || META[table].pk.join(',')).split(',').map((s) => s.trim());
    for (const c of conflict) column(table, c);
    const out = await tx(async (conn) => {
      const result = [];
      for (const raw of list) {
        if (!raw || typeof raw !== 'object') throw new ApiError(400, 'PGRST102', 'Empty or invalid json');
        if (!r.check(raw)) throw new ApiError(403, '42501', `new row violates row-level security policy for table "${table}"`);
        const full = withDefaults(table, raw);
        const keys = Object.keys(full);
        for (const k of keys) column(table, k);
        let existing = null;
        if (upsert && conflict.every((c) => full[c] !== undefined && full[c] !== null)) {
          existing = (await query(conn, `SELECT * FROM ${q(table)} WHERE ${conflict.map((c) => `${q(c)}=?`).join(' AND ')} FOR UPDATE`, conflict.map((c) => toDb(table, c, full[c]))))[0];
          existing = existing ? fromDb(table, existing) : null;
        }
        if (existing) {
          if (p.resolution === 'ignore-duplicates') continue;
          const upd = Object.keys(raw).filter((k) => !conflict.includes(k));
          if (ctx.role !== 'service') { const ur = await rule(table, 'update', ctx); if (!ur.allowed || !ur.check(existing)) throw new ApiError(403, '42501', `new row violates row-level security policy (USING expression) for table "${table}"`); }
          const merged = { ...existing, ...raw };
          await beforeChange(conn, table, existing, merged);
          if (upd.length) await query(conn, `UPDATE ${q(table)} SET ${upd.map((k) => `${q(k)}=?`).join(',')} WHERE ${conflict.map((c) => `${q(c)}=?`).join(' AND ')}`, [...upd.map((k) => toDb(table, k, raw[k])), ...conflict.map((c) => toDb(table, c, full[c]))]);
          await afterUpdate(conn, table, merged);
          const [pw, pv] = pkWhere(table, existing);
          result.push(fromDb(table, (await query(conn, `SELECT * FROM ${q(table)} WHERE ${pw}`, pv))[0]));
        } else {
          await query(conn, `INSERT INTO ${q(table)} (${keys.map(q).join(',')}) VALUES (${keys.map(() => '?').join(',')})`, keys.map((k) => toDb(table, k, full[k])));
          const [pw, pv] = pkWhere(table, full);
          const row = fromDb(table, (await query(conn, `SELECT * FROM ${q(table)} WHERE ${pw}`, pv))[0]);
          if (tablesWithInsertHooks.has(table)) await afterInsert(conn, table, row);
          result.push(row);
        }
      }
      return result;
    });
    const sel = selectList(table, url.searchParams.get('select'));
    return representation(req, table, sel.fields ? out.map((row) => Object.fromEntries(sel.fields.map((f) => [f.alias, row[f.col.name]]))) : out, 201);
  }

  if (method === 'PATCH' || method === 'DELETE') {
    const op = method === 'PATCH' ? 'update' : 'delete';
    const r = await rule(table, op, ctx);
    if (!r.allowed) return representation(req, table, [], 200);
    let body = null;
    if (method === 'PATCH') { const t = await req.text(); body = t ? JSON.parse(t) : {}; for (const k of Object.keys(body)) column(table, k); }
    const out = await tx(async (conn) => {
      const rows = await readRows(conn, table, params, r.where, true);
      const result = [];
      for (const row of rows) {
        if (method === 'PATCH') {
          const merged = { ...row, ...body };
          if (!r.check(merged)) throw new ApiError(403, '42501', `new row violates row-level security policy for table "${table}"`);
          await beforeChange(conn, table, row, merged);
          const keys = Object.keys(body);
          const [pw, pv] = pkWhere(table, row);
          if (keys.length) await query(conn, `UPDATE ${q(table)} SET ${keys.map((k) => `${q(k)}=?`).join(',')} WHERE ${pw}`, [...keys.map((k) => toDb(table, k, body[k])), ...pv]);
          const [nw, nv] = pkWhere(table, merged);
          const fresh = fromDb(table, (await query(conn, `SELECT * FROM ${q(table)} WHERE ${nw}`, nv))[0]);
          await afterUpdate(conn, table, fresh);
          result.push(fresh);
        } else {
          await beforeChange(conn, table, row, null);
          const [pw, pv] = pkWhere(table, row);
          await query(conn, `DELETE FROM ${q(table)} WHERE ${pw}`, pv);
          result.push(row);
        }
      }
      return result;
    });
    const sel = selectList(table, url.searchParams.get('select'));
    return representation(req, table, sel.fields ? out.map((row) => Object.fromEntries(sel.fields.map((f) => [f.alias, row[f.col.name]]))) : out, 200);
  }
  return json(405, { message: 'Method not allowed' });
}

export function restError(e) {
  const err = mapDbError(e instanceof SyntaxError ? new ApiError(400, 'PGRST102', 'Invalid JSON body') : e);
  return json(err.status, { code: err.code, message: err.message, details: err.details, hint: err.hint });
}
