"""Export all current store data (tables + accounts) from the cloud backend into MySQL INSERT statements.
Usage: python3 selfhost/tools/export_data.py OUTPUT.sql   (contains customer data + password hashes: keep private, never commit)
       CATALOG_ONLY=1 python3 selfhost/tools/export_data.py OUTPUT.sql   -> products, categories, brands, stock, coupons and
       website settings only: no accounts, password hashes, orders, messages, reviews, devices or private settings (safe to share)."""
import json, subprocess, sys, os
META = json.load(open(os.path.join(os.path.dirname(__file__), '..', 'backend', 'sb', 'schema-meta.json')))

def run(sql):
    out = subprocess.run(['lovable', 'supabase', 'query', sql], capture_output=True, text=True, check=True).stdout.strip()
    return [] if out in ('', 'no rows') else json.loads(out)

def lit(v, kind):
    if v is None: return 'NULL'
    if kind in ('json', 'array'): v = json.dumps(v, ensure_ascii=False)
    elif kind == 'bool': return '1' if v else '0'
    elif kind in ('int', 'numeric'): return str(v)
    elif kind == 'timestamp':
        s = str(v).replace('T', ' ')
        # normalise to UTC 'YYYY-MM-DD HH:MM:SS.ffffff'
        from datetime import datetime, timezone
        d = datetime.fromisoformat(str(v).replace('Z', '+00:00')).astimezone(timezone.utc)
        v = d.strftime('%Y-%m-%d %H:%M:%S.%f')
    s = str(v).replace('\\', '\\\\').replace("'", "''").replace('\n', '\\n').replace('\r', '\\r').replace('\x00', '')
    return f"'{s}'"

CATALOG_ONLY = os.environ.get('CATALOG_ONLY') == '1'
SAFE_TABLES = {'catalog_items', 'inventory_levels', 'coupons'}
PRIVATE_KINDS = "('private_settings','admin_devices','invoices','inquiries','watermark_files')"  # watermark progress belongs to each host's own processed copies
lines = ['-- Captain Marine UAE — catalog and website settings only (no customer data).' if CATALOG_ONLY else '-- Captain Marine UAE — data exported from the previous backend. PRIVATE: contains customer data.', 'SET NAMES utf8mb4;', 'SET FOREIGN_KEY_CHECKS=0;', '']
counts = {}
users = [] if CATALOG_ONLY else run("select id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, raw_app_meta_data, last_sign_in_at, created_at, updated_at, banned_until from auth.users")
ucols = {'id': 'uuid', 'email': 'text', 'encrypted_password': 'text', 'email_confirmed_at': 'timestamp', 'raw_user_meta_data': 'json', 'raw_app_meta_data': 'json', 'last_sign_in_at': 'timestamp', 'created_at': 'timestamp', 'updated_at': 'timestamp', 'banned_until': 'timestamp'}
for u in users:
    u['email'] = (u['email'] or '').lower()
    lines.append('INSERT INTO `auth_users` (' + ','.join(f'`{k}`' for k in ucols) + ') VALUES (' + ','.join(lit(u.get(k), t) for k, t in ucols.items()) + ');')
counts['accounts'] = len(users)
for t, m in META.items():
    if CATALOG_ONLY and t not in SAFE_TABLES: continue
    cols = list(m['columns'])
    where = f" where kind not in {PRIVATE_KINDS}" if CATALOG_ONLY and t == 'catalog_items' else ''
    rows = run(f'select {", ".join(chr(34)+c+chr(34) for c in cols)} from public.{t}{where}')
    counts[t] = len(rows)
    for r in rows:
        lines.append(f'INSERT INTO `{t}` (' + ','.join(f'`{c}`' for c in cols) + ') VALUES (' + ','.join(lit(r.get(c), m['columns'][c]['type']) for c in cols) + ');')
# Uploaded product pictures: register them so the self-hosted file store serves the copies placed in uploads/<bucket>/.
public_only = " and name not like 'avatars/%'" if CATALOG_ONLY else ''
objs = run("select bucket_id, name, coalesce(metadata->>'mimetype','image/webp') mime, coalesce((metadata->>'size')::int,0) size, created_at from storage.objects where bucket_id='catalog-images' and name ~ '^[A-Za-z0-9_-]+/[A-Za-z0-9_-]+[.](jpe?g|png|webp|gif)$'" + public_only)
counts['storage_objects'] = len(objs)
for o in objs:
    lines.append('INSERT IGNORE INTO `storage_objects` (`bucket`,`name`,`mime`,`size`,`created_at`) VALUES (' + ','.join([lit(o['bucket_id'],'text'), lit(o['name'],'text'), lit(o['mime'],'text'), str(o['size']), lit(o['created_at'],'timestamp')]) + ');')
lines += ['', 'SET FOREIGN_KEY_CHECKS=1;']
open(sys.argv[1], 'w').write('\n'.join(lines) + '\n')
print(json.dumps(counts))
