# চালু থাকা cPanel সাইট আপডেট করার গাইড (অ্যাডমিন লগইন + "Invalid checkout origin" সমাধান)

**গ্রাহকের অর্ডার ইমেইল আপডেট (v5):** আগে `CUSTOMER_EMAIL_UPDATE_BN.md` পড়ুন। এতে নতুন নির্দেশনা, ইমেইল পরীক্ষার নিয়ম এবং `uploads/.order-mail/` সংরক্ষণের নিয়ম আছে।

এই আপডেটে **ডিজাইন বা ফিচার কিছুই বদলায়নি**। শুধু সার্ভারের দুটো সমস্যা ঠিক করা হয়েছে।
**ডাটাবেসে কিছু Import করতে হবে না**, নতুন ডাটাবেসও লাগবে না। আপনার অর্ডার, কাস্টমার, প্রোডাক্ট যেমন আছে তেমনই থাকবে।

নিচে `captainmarine-app` মানে cPanel-এ আপনার অ্যাপের ফোল্ডার (Setup Node.js App-এ **Application root**-এ যে নাম আছে)। অন্য নাম দিলে সেটাই ধরবেন।

## সংস্করণ ১.২.০ — "Out of memory: Cannot allocate Wasm memory" সমাধান
আপনার হোস্টিং প্রতিটি প্রোগ্রামকে ৪ GB মেমরি-সীমার মধ্যে রাখে। Node.js-এর নিজস্ব ইন্টারনেট-টুল চালু হওয়ার সময় এর চেয়ে বেশি জায়গা চায়, তাই `test-email`/`test-telegram` বন্ধ হয়ে যেত — আর অর্ডারের টেলিগ্রাম অ্যালার্ট পাঠাতে গেলে পুরো সাইটও বন্ধ হয়ে যেতে পারত। এখন অ্যাপ এই সীমা নিজেই চিনে নেয় আর কম-মেমরির পথে পাঠায়। ডিজাইন, ডাটাবেস, `.env` কিছুই বদলায়নি।

**শুধু এই আপডেট বসাতে (আগে থেকে ১.১.০ চালু থাকলে):** File Manager → `captainmarine-app/tools/` → নতুন `env.mjs` আর `safe-fetch.mjs` আপলোড করুন (পুরোনো `env.mjs` রিপ্লেস) → Setup Node.js App → **Restart** → তারপর Run JS script → `test-telegram` ও `test-email`।

## ১.১.০-তে কী ঠিক হলো
1. **Invalid checkout origin:** cPanel-এ https সংযোগটা Apache-তেই শেষ হয়, তাই Node.js অ্যাপ নিজেকে `http://` ভাবত। ব্রাউজার বলত `https://` — না মেলায় অর্ডার আটকে যেত। এখন অ্যাপ `.env`-এর `SITE_URL` থেকে আসল `https` ঠিকানা জানে। অন্য সাইট থেকে পাঠানো অর্ডার আগের মতোই আটকায়। `www.` দিয়ে কেউ এলে মূল ঠিকানায় পাঠিয়ে দেয়।
2. **অ্যাডমিন লগইন:** (ক) `.env`-এ `JWT_SECRET`/`SERVICE_ROLE_KEY` ফাঁকা বা ছোট থাকলে লগইন সবসময় ব্যর্থ হতো — এখন অ্যাপ নিজেই নিরাপদ চাবি বানিয়ে নেয়। (খ) সার্ভারের ভেতরের সব লগইন একই "ভিজিটর" হিসেবে গোনা হতো, ১৫ মিনিটে ২০ বার ভুল হলে সবার লগইন বন্ধ হয়ে যেত — এখন প্রতিটি ভিজিটর আলাদা গোনা হয়। (গ) `create-admin` এখন কনফার্মেশন, ব্লক, অ্যাক্সেস, রোল সব ঠিক করে আর শেষে নিজেই পরীক্ষা করে দেখায়। (ঘ) Windows Notepad-এ সেভ করা `.env` (BOM/লাইন-এন্ডিং) এখন ঠিকমতো পড়া হয়, cPanel-এ ফাঁকা Environment variable থাকলেও `.env`-এর মান কাজ করে। (ঙ) লগইন ব্যর্থ হলে আসল কারণ লগে লেখা থাকে।

---

## ধাপ ১ — ব্যাকআপ (৫ মিনিট)
1. cPanel → **phpMyAdmin** → বাম পাশে আপনার ডাটাবেস → উপরে **Export** → **Go**। ফাইলটা কম্পিউটারে রাখুন।
2. cPanel → **File Manager** → হোম ফোল্ডারে `captainmarine-app`-এ রাইট-ক্লিক → **Compress** → **Zip Archive** → **Compress File(s)**। তৈরি হওয়া `captainmarine-app.zip` রাইট-ক্লিক → **Download**।

## ধাপ ২ — অ্যাপ বন্ধ
cPanel → **Setup Node.js App** → আপনার অ্যাপের পাশে **Stop** (■)।

## ধাপ ৩ — পুরোনো ফাইল সরানো
File Manager → `captainmarine-app` খুলুন (ডান উপরে **Settings → Show Hidden Files** টিক দিন)।

**এগুলো মুছবেন না (রেখে দিন):**
- `.env` — আপনার সব সেটিংস
- `uploads/` — অ্যাডমিন থেকে আপলোড করা ছবি
- `.runtime-secrets` (থাকলে)
- `node_modules/`, `stderr.log` (থাকলে ক্ষতি নেই)

**এগুলো সিলেক্ট করে Delete করুন:** `server/`, `public/`, `sb/`, `tools/`, `database/`, `server.js`, `app.cjs`, `package.json`, `package-lock.json`, `.env.example`

## ধাপ ৪ — নতুন ফাইল বসানো
1. কম্পিউটারে `captain-marine-cpanel-v4.zip` খুলুন → ভেতরে `captain-marine-cpanel/app/` ফোল্ডার।
2. `app` ফোল্ডারের **ভেতরের সব কিছু** সিলেক্ট করে একটা ZIP বানান (নাম যেমন `app-files.zip`)।
3. File Manager → `captainmarine-app` → **Upload** → `app-files.zip` → আপলোড শেষে ফাইলটায় রাইট-ক্লিক → **Extract** → ফোল্ডার `/home/আপনার-cpanel-user/captainmarine-app` → **Extract File(s)**। তারপর `app-files.zip` মুছে দিন।
4. শেষে `captainmarine-app`-এ থাকবে: `app.cjs server.js package.json package-lock.json .env.example .env server/ public/ sb/ tools/ database/ uploads/`
   - `server/` ফোল্ডারের ভেতরে নিজস্ব একটা `node_modules/` ফোল্ডার আছে (ভেতরে `tslib`)। এটা অবশ্যই থাকতে হবে, না হলে ওয়েবসাইট HTTP 500 দেখাবে।
   - যদি ভুল করে `captainmarine-app/app/...` এভাবে আরেকটা ফোল্ডারের ভেতরে চলে যায়, তাহলে `app`-এর ভেতরের সব কিছু এক ধাপ উপরে **Move** করুন।

## ধাপ ৫ — `.env` ঠিক করা
`.env`-এ রাইট-ক্লিক → **Edit** → নিচের মতো হবে (ডান পাশে নিজের মান):

```
SITE_URL=https://captainmarineuae.com
DB_HOST=localhost
DB_PORT=3306
DB_NAME=আপনার-cpanel-user_ডাটাবেসনাম
DB_USER=আপনার-cpanel-user_ডাটাবেসইউজার
DB_PASSWORD="ডাটাবেস ইউজারের পাসওয়ার্ড"
JWT_SECRET=
SERVICE_ROLE_KEY=
SMTP_HOST=mail.captainmarineuae.com
SMTP_PORT=465
SMTP_USER=info@captainmarineuae.com
SMTP_PASSWORD="info@ মেইলবক্সের পাসওয়ার্ড"
SMTP_FROM="Captain Marine UAE <info@captainmarineuae.com>"
AUTH_AUTOCONFIRM=false
TELEGRAM_BOT_TOKEN=বটের টোকেন
TELEGRAM_CHAT_ID=চ্যাট আইডি
ADMIN_USERNAME=dihan
ADMIN_PASSWORD="নতুন শক্ত পা���ও���়ার্ড"
```

| ঘর | কোথা থেকে পাবেন |
|---|---|
| `SITE_URL` | আপনার ডোমেইন, `https://` সহ, শেষে `/` ছাড়া |
| `DB_NAME`, `DB_USER` | cPanel → **MySQL® Databases** → "Current Databases" ও "Current Users" (phpMyAdmin-এ বাম পাশে যে নাম দেখেন) |
| `DB_PASSWORD` | ডাটাবেস ইউজার বানানোর সময় দেওয়া পাসওয়ার্ড। মনে না থাকলে MySQL® Databases → Current Users → **Change Password** → নতুন দিন, এখানেও বসান |
| `JWT_SECRET`, `SERVICE_ROLE_KEY` | ফাঁকা রাখুন (অ্যাপ নিজেই বানাবে)। আগে বসানো থাকলে যেমন আছে রাখুন |
| `SMTP_*` | cPanel → **Email Accounts** → `info@captainmarineuae.com` → **Connect Devices** → "Secure SSL/TLS Settings": Outgoing Server = `SMTP_HOST`, SMTP Port = `SMTP_PORT` (465)। `SMTP_PASSWORD` = মেইলবক্সের পাসওয়ার্ড |
| `TELEGRAM_BOT_TOKEN` | Telegram → **@BotFather** → `/mybots` → আপনার বট → **API Token** |
| `TELEGRAM_CHAT_ID` | আগে আপনার বটে **START** চাপুন। তারপর **@userinfobot**-এ যেকোনো মেসেজ দিন → যে `Id` নম্বর দেয় সেটাই। গ্রুপে চাইলে বটকে গ্রুপে যোগ করুন, গ্রুপের আইডি `-100` দিয়ে শুরু হয় |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | শুধু পাসওয়ার্ড রিসেটের সময়; ধাপ ৭-এর পর মুছে দেবেন |

নিয়ম: `=` এর দুই পাশে ফাঁকা নয়। পাসওয়ার্ডে `#` বা ফাঁকা থাকলে পুরোটা `"..."` এর ভেতরে লিখুন। **Save Changes**।

> cPanel → Setup Node.js App → অ্যাপ → **Environment variables**-এ কিছু থাকলে সেগুলো `.env`-এর চেয়ে অগ্রাধিকার পায়। সেখানে পুরোনো/ভুল মান থাকলে মুছে দিন (বা সেখানেও ঠিক মান দিন)।

## ধাপ ৬ — NPM Install আর ডাটাবেস চেক
1. **Setup Node.js App** → অ্যাপের পাশে ✏️ (Edit)। নিশ্চিত হোন: Node.js version **20** বা **22**, Application startup file **`app.cjs`**, Application root `captainmarine-app`।
2. **Run NPM Install** চাপুন, শেষ হওয়া পর্যন্ত অপেক্ষা করুন।
3. **Run JS script** → তালিকা থেকে **check** → **Run Script**। ফলাফলে দেখবেন:
   - `OK Connected to "..."`, `OK All 25 tables present`
   - শেষে `Result: everything looks good.`
   - `FIX` লেখা লাইন থাকলে সেই লাইনেই কী ঠিক করতে হবে লেখা আছে।
   - `Missing tables` দেখালে **Run JS script → install-database** চালান (এটা কিছু মোছে না, শুধু না-থাকা টেবিল বানায়)।
   - **কোনো SQL ফাইল Import করবেন না** — `data.sql` আবার Import করলে ঝামেলা হবে। এই আপডেটে ডাটাবেসে পরিবর্তন লাগে না।

## ধাপ ৭ — অ্যাডমিন পাসওয়ার্ড রিসেট
1. `.env`-এ `ADMIN_USERNAME=dihan` আর `ADMIN_PASSWORD="নতুন পাসওয়ার্ড"` আছে কিনা দেখুন (৮+ অক্ষর)।
2. **Run JS script** → **create-admin** → **Run Script**। দেখাবে:
   `Check: username linked YES | password matches YES | confirmed YES | not blocked YES | access active YES | role super_admin`
3. **Run JS script** → **check** আবার চালান → `"dihan" (super_admin) can sign in — password verified`।
4. এখন `.env` থেকে `ADMIN_USERNAME` আর `ADMIN_PASSWORD` দুই লাইন মুছে **Save**।
   (এতে নতুন অ্যাডমিন তৈরি হয় না, কাস্টমারদের কিছু বদলায় না।)

## ধাপ ৮ — অ্যাপ চালু
**Setup Node.js App** → **Start** (বা **Restart**)। `.env` বদলালে প্রতিবার **Restart** লাগবে।

## ধাপ ৯ — পরীক্ষা
1. **অ্যাডমিন:** `https://captainmarineuae.com/admin` → Username `dihan` → নতুন পাসওয়ার্ড → ড্যাশবোর্ড খুলবে।
2. **চেকআউট:** সাইটে একটা প্রোডাক্ট → Add to cart → Checkout → ফর্ম পূরণ → Privacy টিক → **Place Order** → অর্ডার নম্বরসহ সফল পাতা।
3. **অ্যাডমিনে অর্ডার:** Admin → **Orders** → নতুন অর্ডারটা উপরে দেখাবে।
4. **টেলিগ্রাম:** **Run JS script → test-telegram** → "Telegram test message sent"। আর ধাপ ২-এর অর্ডারের অ্যালার্টও টেলিগ্রামে আসবে।
5. **ইমেইল:** **Run JS script → test-email** → `info@captainmarineuae.com`-এ একটা টেস্ট মেইল যাবে (Spam-ও দেখুন)। ইমেইল ব্যবহৃত হয় কাস্টমারের ইমেইল কনফার্মেশন ও "Forgot password"-এ। অর্ডারের খবর আসে টেলিগ্রামে।

## সমস্যা হলে
লগ দেখুন: File Manager → `captainmarine-app/stderr.log` (বা Setup Node.js App পাতায় লগ)।

| লগ / ফলাফল | মানে ও সমাধান |
|---|---|
| `[auth] sign-in refused for ...: wrong password` | পাসওয়ার্ড মিলছে না → ধাপ ৭ আবার |
| `... email not confirmed` / `account is blocked` | ধাপ ৭ (create-admin) চালালেই ঠিক হয় |
| `too many login attempts` | ১৫ মিনিট অপেক্ষা করুন, অথবা Restart |
| `No .env file found` | `.env` ফাইলের নাম ভুল (যেমন `.env.txt`) বা অন্য ফোল্ডারে |
| `Missing settings in .env: ...` | ওই ঘরগুলো পূরণ করে Restart |
| `Cannot connect` (check-এ) | DB_NAME/DB_USER/DB_PASSWORD ভুল, বা ইউজারকে ডাটাবেসে ALL PRIVILEGES দেওয়া নেই |
| চেকআউটে এখনও "Invalid checkout origin" | `server.js` নতুনটা কিনা, `SITE_URL` ঠিক ডোমেইন কিনা দেখুন → Restart। ব্রাউজারে Ctrl+F5 |
| Email FAILED ... 535 | SMTP_USER পুরো ইমেইল ঠিকানা, SMTP_PASSWORD মেইলবক্সের পাসওয়ার্ড কিনা দেখুন; 465 না চললে `SMTP_PORT=587` |
| Telegram FAILED: chat not found | বটে START চাপুন, Chat ID আবার নিন |
