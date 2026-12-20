# v61 — MySQL মাইগ্রেশন ও cPanel গাইড

## কী অপরিবর্তিত
নকশা, পৃষ্ঠা, cart/checkout, admin, brand search/assignment ও ব্যবসায়িক নিয়ম বদলানো হয়নি। একই custom Node.js backend ও একই ২৬টি MySQL table ব্যবহার হয়। নতুন duplicate business table নেই, PHP নেই, self-hosted runtime-এর Cloud connection নেই। পুরোনো archived bundle, category/settings fallback ও required assets বাদ দেওয়া হয়নি।

## দুই প্যাকেজ
- **First deployment**: সম্পূর্ণ code, catalog-only SQL, schema, migration tools, source এবং উপলব্ধ catalog media। পূর্বের app folder লাগে না। ব্যক্তিগত customer/order/account backup এতে নেই।
- **Lightweight update**: code, schema, tools, documentation ও required static assets; catalog SQL/upload/CDN payload নেই। এটি first installation নয়; verified MySQL ও persistent media আবশ্যক।

## প্রথমে backup এবং staging
1. Production-এর বর্তমান MySQL dump, সব media buckets, `.env`, `.runtime-secrets`, আগের code release ব্যক্তিগত backup করুন। সবগুলো `public_html`-এর বাইরে রাখুন।
2. বর্তমান app-এ tools থাকলে: `npm run backup-database -- /home/YOUR_CPANEL_USER/private-backups/before-migration.sql`। `mysqldump`/`mariadb-dump` থাকতে হবে; না থাকলে cPanel Backup দিয়ে সম্পূর্ণ database নামান। Hash file দেখুন। ব্যর্থ/খালি dump ব্যবহার করবেন না।
3. Backup আলাদা খালি database-এ restore করে row counts, login ও media পরীক্ষা করুন। Live database drop/truncate করবেন না। মাইগ্রেশনের সময় production writes বন্ধ রাখুন।
4. Existing cPanel business data migrate করতে আগে তার actual schema/records পরীক্ষা আবশ্যক। Initial catalog importer existing/partial database পেলেই থামে। পুরোনো live database-এ initial SQL চালাবেন না।

## নতুন খালি staging deployment
1. Full ZIP extract করে `app` directory Node.js Application Manager-এ নির্বাচন করুন; Node 20/22; startup `app.cjs`।
2. `.env.example` থেকে `.env`, নতুন খালি MySQL name/user/password এবং `SITE_URL=https://YOUR_DOMAIN` লিখুন।
3. App directory-তে `npm install` (lockfile অনুযায়ী চাইলে `npm ci --omit=dev`)।
4. `MEDIA_ROOT=/home/YOUR_CPANEL_USER/captain-media` নির্ধারণ করুন; application এবং `public_html`-এর বাইরে, symlink নয়।
5. `npm run migrate-media` — প্রতিটি source file SHA-256 যাচাই; copy; destination আবার যাচাই। কোনো ভিন্ন existing file overwrite হয় না। মূল ফাইল মুছে না।
6. `.env`-এ `UPLOADS_DIR=/home/YOUR_CPANEL_USER/captain-media/uploads`, `CDN_DIR=/home/YOUR_CPANEL_USER/captain-media/cdn`।
7. `npm run install-database` — সম্পূর্ণ source hash যাচাই, existing table counts প্রদর্শন, সব table খালি কিনা যাচাই, missing tables তৈরি, transaction-এ import। ব্যর্থ হলে data rollback; newly created empty tables থেকে যেতে পারে। Source SQL এক-INSERT-প্রতি-line; arbitrary phpMyAdmin dump এই command-এ দেওয়া যাবে না।
8. `npm run verify-migration` — imported snapshot table counts; `npm run verify-media` — manifest-এর প্রতিটি file SHA-256। এরপরই `npm run create-admin`; নতুন নিজের credentials সেট করুন।
9. `npm run check`; cPanel Restart। Site, admin, brands, products, search/filter, cart/checkout, test order, registration OTP, inquiries, SMTP ও Telegram পরীক্ষা করুন। 실제 owner hosting-এ এগুলো যাচাই না করে production-ready ঘোষণা করবেন না।

## পুনরায় চালানো ও ব্যর্থতা
- Data command দ্বিতীয়বার populated database দেখে থামবে; কোনো row overwrite/delete নয়। Verify command read-only। MySQL advisory lock একই সময়ের দুই import আটকায়।
- Media command একই bytes-এর destination skip করে; সংঘর্ষ/নিখোঁজ/ভুল hash হলে nonzero exit। আগে copy হওয়া files এবং originals রেখে দেয়; safe retry সম্ভব।
- Media verification server start-এর আগে staging copy-তে চালান। Runtime-এ watermark/resize copies legitimateভাবে বদলাতে পারে; তখন initial manifest mismatch মানেই original data হারানো নয়। Original catalog images ও migration source untouched রাখুন।
- Row counts initial snapshot যাচাই; পরবর্তীতে admin edits/new products করলে mismatch স্বাভাবিক। Counts alone record contents প্রমাণ করে না; independently compare IDs/relationships এবং business workflows।
- একটি transaction dataset বড় হলে MySQL disk/undo capacity যথেষ্ট রাখতে হবে; Node একবারে একটি statement পড়ে, পুরো SQL RAM-এ ওঠায় না। Media hashing/copy file-ভিত্তিক; file list metadata RAM-এ থাকে।

## মিডিয়া ও URL
- MySQL-এ `storage_objects`: bucket/name/mime/size/time, product JSON-এ image paths/associations; binaries database-এ নয়।
- `UPLOADS_DIR`-এ originals, watermark/resize caches এবং private receipts; একই folder update-এর পরে ধরে রাখুন।
- `CDN_DIR`-এ পূর্বের hosted images/fonts; `/cdn/...` ও পুরোনো `/__l5e/assets-v1/...` URL অপরিবর্তিত।
- LiteSpeed যদি `/cdn` Node bypass করে static serve করে, verified persistent directory-র একই URL mapping hosting-এ দিন অথবা requests Node-এ পাঠান; private uploads প্রকাশ করবেন না।
- Avatar/attachment/private buckets public catalog ZIP-এর অংশ নয়; existing server-এর private backup থেকে permissions বজায় রেখে স্থানান্তর করুন।

## ভবিষ্যৎ lightweight update
আগে initial installation ও independent verification সম্পূর্ণ করুন। Lightweight ZIP নতুন release folder-এ extract/install করুন; পুরোনো `.env` ও `.runtime-secrets` নিরাপদে রাখুন, একই `DB_NAME`, `UPLOADS_DIR`, `CDN_DIR` ব্যবহার করুন। Data import করবেন না, media replace করবেন না। Schema change হলে নির্দিষ্ট additive migration review/test করে চালান। নতুন release smoke-test করে App Manager-এর application root বদলান ও restart।

Development-এর জন্য production থেকে আলাদা sanitized MySQL clone এবং media copy ব্যবহার করুন। Self-hosted app custom backend-এ MySQL পড়ে; current Lovable preview আলাদা Cloud configuration বজায় রাখে। অন্য AI platform-এ Node package ও staging env দিয়ে preview চালান; live credentials/shareable customer backup দেবেন না। Lightweight source-এ existing build tooling dependencies রয়েছে; runtime data/media-এর জন্য Cloud account লাগে না।

## Rollback
Production DB/media unchanged থাকলে আগের release root এবং আগের settings ফিরিয়ে restart করুন। যদি schema/data migration হয়, আগে ব্যর্থ অবস্থার private backup নিন; known-good backup **নতুন আলাদা database**-এ restore করে independently verify, তারপর `DB_NAME` বদলান। Original live DB বা media delete করবেন না। Media originals retained; conflicting files overwrite না করে আলাদা root ব্যবহার করুন।

## সব deployment environment settings
- Required: `SITE_URL`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`।
- DB optional: `DB_HOST` (localhost), `DB_PORT` (3306), `DB_SOCKET`, `DB_POOL_SIZE` (8)।
- Persistent media: `MEDIA_ROOT` (copy tool), `UPLOADS_DIR`, `CDN_DIR` (runtime); absolute private paths।
- Secrets: `JWT_SECRET`, `SERVICE_ROLE_KEY` (32+ random characters; absent হলে `.runtime-secrets`-এ তৈরি); never browser/public files।
- SMTP: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, optional `SMTP_SECURE`; `ORDER_ADMIN_EMAIL`/`ORDER_CONTACT_EMAIL` fallback only; official Contact setting wins।
- Telegram: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`।
- Admin setup only: `ADMIN_USERNAME`, `ADMIN_PASSWORD` (command শেষে remove); optional `ADMIN_EMAIL` recovery fallback।
- Existing optional controls: `AUTH_AUTOCONFIRM`, `IMAGE_RESIZE`, `WATERMARK_LIVE`, `WATERMARK_LOGO_FILE`, `UPLOAD_MAX_BYTES`, `SECURITY_LOG_DIR`, `PORT`, `SAFE_FETCH`, `MYSQLDUMP_BIN`।
- Tests only: `TEST_EMAIL_TO`। Internal backend variables application নিজেই sets; platform credentials দিতে হবে না।
