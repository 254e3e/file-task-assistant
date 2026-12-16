"""Generate MySQL schema.sql + backend schema-meta.json from the exported Postgres catalog (selfhost/audit)."""
import json, re, os
A = os.path.join(os.path.dirname(__file__), '..', 'audit')
cols = json.load(open(f'{A}/columns.json'))
cons = json.load(open(f'{A}/constraints.json'))
idx = json.load(open(f'{A}/indexes.json'))
tables = {}
for c in cols: tables.setdefault(c['table_name'], []).append(c)
pk, uniq, fks, checks = {}, {}, {}, {}
for r in cons:
    m = re.match(r'(PRIMARY KEY|UNIQUE) \((.+)\)$', r['d'])
    if m:
        cl = [x.strip() for x in m.group(2).split(',')]
        (pk.__setitem__(r['t'], cl) if m.group(1) == 'PRIMARY KEY' else uniq.setdefault(r['t'], []).append((r['conname'], cl)))
        continue
    m = re.match(r'FOREIGN KEY \((.+)\) REFERENCES (\S+)\((.+)\)(.*)$', r['d'])
    if m and not m.group(2).startswith('auth.'):
        fks.setdefault(r['t'], []).append((r['conname'], m.group(1), m.group(2), m.group(3), m.group(4).strip()))
keyed = {t: set(sum([v for _, v in uniq.get(t, [])], []) + pk.get(t, [])) for t in tables}
for r in idx:
    m = re.match(r'CREATE (UNIQUE )?INDEX (\S+) ON public\.(\S+) USING btree \((.+)\)$', r['indexdef'])
    if m: keyed[m.group(3)] |= {x.strip().split(' ')[0] for x in m.group(4).split(',')}

def mtype(c, t):
    d, u = c['data_type'], c['udt_name']
    if d == 'uuid': return 'char(36)', 'uuid'
    if d == 'boolean': return 'tinyint(1)', 'bool'
    if d == 'integer': return 'int', 'int'
    if d == 'bigint': return 'bigint', 'int'
    if d == 'numeric': return 'decimal(14,2)', 'numeric'
    if d == 'jsonb': return 'json', 'json'
    if d == 'ARRAY': return 'json', 'array'
    if d.startswith('timestamp'): return 'datetime(6)', 'timestamp'
    if c['column_name'] in keyed[t] or u == 'app_role': return 'varchar(191)', 'text'
    return 'mediumtext', 'text'

def mdefault(c):
    d = c['column_default']
    if d is None: return None
    if 'gen_random_uuid' in d: return {'fn': 'uuid'}
    if d.startswith('now()'): return {'fn': 'now'}
    if d.startswith("'{}'::text[]"): return {'value': []}
    m = re.match(r"^'(.*)'::(jsonb|text|app_role)$", d, re.S)
    if m: return {'value': json.loads(m.group(1)) if m.group(2) == 'jsonb' else m.group(1)}
    if d in ('true', 'false'): return {'value': d == 'true'}
    if re.match(r'^-?\d+(\.\d+)?$', d): return {'value': float(d) if '.' in d else int(d)}
    if d.startswith('nextval'): return {'fn': 'auto'}
    raise SystemExit(f'unknown default {c["table_name"]}.{c["column_name"]}: {d}')

meta, ddl = {}, ['-- Captain Marine UAE — MySQL 5.7+/MariaDB 10.3+ schema (generated). utf8mb4, UTC timestamps.',
                 'SET NAMES utf8mb4;', 'SET FOREIGN_KEY_CHECKS=0;', '']
# auth tables (self-hosted replacement for the old sign-in service)
ddl += ['''CREATE TABLE IF NOT EXISTS `auth_users` (
  `id` char(36) NOT NULL,
  `email` varchar(191) NOT NULL,
  `encrypted_password` varchar(255) NULL,
  `email_confirmed_at` datetime(6) NULL,
  `raw_user_meta_data` json NULL,
  `raw_app_meta_data` json NULL,
  `last_sign_in_at` datetime(6) NULL,
  `recovery_token_hash` varchar(191) NULL,
  `recovery_sent_at` datetime(6) NULL,
  `confirmation_token_hash` varchar(191) NULL,
  `banned_until` datetime(6) NULL,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`), UNIQUE KEY `auth_users_email` (`email`),
  KEY `auth_users_recovery` (`recovery_token_hash`), KEY `auth_users_confirm` (`confirmation_token_hash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;''',
'''CREATE TABLE IF NOT EXISTS `auth_email_otps` (
  `user_id` char(36) NOT NULL,
  `otp_hash` char(64) NOT NULL,
  `expires_at` datetime(6) NOT NULL,
  `attempts` smallint unsigned NOT NULL DEFAULT 0,
  `last_sent_at` datetime(6) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `auth_email_otps_user_fk` FOREIGN KEY (`user_id`) REFERENCES `auth_users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;''',
'''CREATE TABLE IF NOT EXISTS `auth_refresh_tokens` (
  `token_hash` char(64) NOT NULL,
  `user_id` char(36) NOT NULL,
  `session_id` char(36) NOT NULL,
  `revoked` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`token_hash`), KEY `auth_refresh_user` (`user_id`), KEY `auth_refresh_session` (`session_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;''',
'''CREATE TABLE IF NOT EXISTS `storage_objects` (
  `bucket` varchar(64) NOT NULL,
  `name` varchar(191) NOT NULL,
  `mime` varchar(100) NOT NULL,
  `size` int NOT NULL,
  `created_at` datetime(6) NOT NULL,
  PRIMARY KEY (`bucket`,`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;''', '']
for t in sorted(tables):
    lines, meta[t] = [], {'columns': {}, 'pk': pk.get(t, []), 'unique': [v for _, v in uniq.get(t, [])]}
    for c in tables[t]:
        sqlt, kind = mtype(c, t)
        nn = c['is_nullable'] == 'NO'
        dflt = mdefault(c)
        meta[t]['columns'][c['column_name']] = {'type': kind, 'nullable': not nn, **({'default': dflt} if dflt else {})}
        lit = ''
        if dflt and 'value' in dflt and sqlt not in ('mediumtext', 'json'):
            v = dflt['value']; lit = ' DEFAULT ' + (str(int(v)) if isinstance(v, bool) else repr(v) if not isinstance(v, str) else "'" + v.replace("'", "''") + "'")
        lines.append(f"  `{c['column_name']}` {sqlt} {'NOT NULL' if nn else 'NULL'}{lit}")
    lines.append('  PRIMARY KEY (' + ','.join(f'`{x}`' for x in pk[t]) + ')')
    for name, cl in uniq.get(t, []): lines.append(f'  UNIQUE KEY `{name}` (' + ','.join(f'`{x}`' for x in cl) + ')')
    for r in idx:
        m = re.match(r'CREATE INDEX (\S+) ON public\.(\S+) USING btree \((.+)\)$', r['indexdef'])
        if m and m.group(2) == t: lines.append(f'  KEY `{m.group(1)}` (' + ','.join('`' + x.strip().split(' ')[0] + '`' for x in m.group(3).split(',')) + ')')
    for name, col, ref, rcol, extra in fks.get(t, []):
        lines.append(f'  CONSTRAINT `{name}` FOREIGN KEY (`{col}`) REFERENCES `{ref}` (`{rcol}`)' + (' ON DELETE CASCADE' if 'CASCADE' in extra else ''))
    ddl.append(f'CREATE TABLE IF NOT EXISTS `{t}` (\n' + ',\n'.join(lines) + '\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n')
ddl.append('SET FOREIGN_KEY_CHECKS=1;')
root = os.path.join(os.path.dirname(__file__), '..')
open(f'{root}/database/schema.sql', 'w').write('\n'.join(ddl) + '\n')
json.dump(meta, open(f'{root}/backend/sb/schema-meta.json', 'w'), indent=1)
print(len(meta), 'tables')
