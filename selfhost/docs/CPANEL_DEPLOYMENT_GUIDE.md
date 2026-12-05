# Captain Marine UAE — cPanel-এ সাইট চালু করার সম্পূর্ণ গাইড

এই গাইড ধাপে ধাপে দেখাবে কীভাবে আপনার নিজের cPanel হোস্টিংয়ে সাইটটা চালু করবেন।
সাইটের ডিজাইন, অ্যাডমিন প্যানেল, অর্ডার, কাস্টমার অ্যাকাউন্ট — সব আগের মতোই থাকবে।
চালু হওয়ার পর Lovable বা অন্য কোনো সার্ভিসের দরকার হবে না।

> cPanel-এর মেনুর নাম ইংরেজিতে যেমন দেখায়, তেমনই লেখা হয়েছে।
> `cpaneluser` লেখা জায়গায় আপনার নিজের cPanel ইউজারনেম বসবে (cPanel-এর ডান পাশে "Current User" অংশে দেখা যায়)।

---

## আগে যা লাগবে

- cPanel-এ **Setup Node.js App** মেনু (Node.js **20** বা **22** সংস্করণ)।
- **MySQL® Databases** ও **phpMyAdmin**।
- ডোমেইন `captainmarineuae.com` এই হোস্টিংয়ে যুক্ত, আর SSL (https) চালু।
- ZIP-এর ভেতরের ফোল্ডারগুলো:
  - `app/` — যেটা সার্ভারে আপলোড করবেন (ওয়েবসাইট + সার্ভার + ছবি)
  - `database/` — `schema.sql` (টেবিল) আর `data.sql` (আপনার বর্তমান অর্ডার/অ্যাকাউন্ট)
  - `source/` — সম্পূর্ণ সোর্স কোড (সংরক্ষণের জন্য; আপলোড করতে হবে না)

---

## PHASE A — ডাটাবেস তৈরি

1. cPanel খুলুন → **Databases** অংশে **MySQL® Databases**।
2. **Create New Database** ঘরে লিখুন: `captainmarine` → **Create Database**।
   পুরো নাম হবে `cpaneluser_captainmarine` — এটা লিখে রাখুন (এটাই `DB_NAME`)।
3. নিচে **MySQL Users → Add New User**: Username `cmuser`, একটা শক্ত পাসওয়ার্ড দিন (**Password Generator** ব্যবহার করতে পারেন) → **Create User**।
   পুরো ইউজারনেম `cpaneluser_cmuser` (এটাই `DB_USER`), পাসওয়ার্ড (এটাই `DB_PASSWORD`) লিখে রাখুন।
4. **Add User To Database**: User = `cpaneluser_cmuser`, Database = `cpaneluser_captainmarine` → **Add** → **ALL PRIVILEGES** টিক দিন → **Make Changes**।
5. cPanel → **phpMyAdmin** → বাম পাশে `cpaneluser_captainmarine` ক্লিক করুন।
6. উপরে **Import** → **Choose File** → `database/schema.sql` → নিচে **Import**।
   সফল হলে সবুজ লেখা আসবে, বাম পাশে ২৫টা টেবিল দেখাবে।
7. আবার **Import** → `database/data.sql` → **Import**।
   এতে আপনার বর্তমান অর্ডার, অ্যাডমিন অ্যাকাউন্ট (munna) আর সেটিংস চলে আসবে।

> phpMyAdmin না চাইলে: PHASE C শেষ হলে **Run JS script → install-database** চাপলেও একই কাজ হবে।

---

## PHASE B — ফাইল আপলোড

1. cPanel → **File Manager**।
2. আপনার হোম ফোল্ডারে (`/home/cpaneluser/`) একটা নতুন ফোল্ডার বানান: `captainmarine-app`।
   ⚠️ এটা **public_html-এর বাইরে** হবে — এতে আপনার গোপন সেটিংস (.env) ইন্টারনেট থেকে দেখা যাবে না।
3. `captainmarine-app` ফোল্ডারে ঢুকে **Upload** → ZIP-এর ভেতরের `app` ফোল্ডারের সব কিছু একটা ZIP করে আপলোড করুন (বা পুরো ZIP আপলোড করে **Extract** করুন, তারপর `app/`-এর ভেতরের ফাইলগুলো `captainmarine-app`-এ সরিয়ে দিন)।
4. শেষে `captainmarine-app` ফোল্ডারে এগুলো থাকবে:
   ```
   app.cjs   server.js   package.json   .env.example
   server/   public/   sb/   tools/   database/   uploads/
   ```
5. **ছবি কোথায় থাকে:** অ্যাডমিন থেকে আপলোড করা প্রোডাক্টের ছবি `captainmarine-app/uploads/` ফোল্ডারে জমা হয়। পরে সাইট আপডেট করলে এই ফোল্ডার আর `.env` মুছবেন না।
6. **.env বানানো:** File Manager-এ `.env.example` ফাইলে রাইট-ক্লিক → **Copy** → নাম দিন `.env`।
   (লুকানো ফাইল না দেখালে ডান উপরে **Settings → Show Hidden Files** টিক দিন।)
   তারপর `.env`-এ রাইট-ক্লিক → **Edit** করে মানগুলো বসান:

   | ঘর | কী লিখবেন |
   |---|---|
   | `SITE_URL` | `https://captainmarineuae.com` |
   | `DB_HOST` | `localhost` |
   | `DB_NAME` | PHASE A-র পুরো ডাটাবেস নাম |
   | `DB_USER` | PHASE A-র পুরো ইউজারনেম |
   | `DB_PASSWORD` | PHASE A-র পাসওয়ার্ড |
   | `JWT_SECRET` | ফাঁকা রাখলেও চলবে — অ্যাপ নিজেই তৈরি করে `.runtime-secrets` ফাইলে রাখে |
   | `SERVICE_ROLE_KEY` | ফাঁকা রাখলেও চলবে (একইভাবে নিজে তৈরি হয়) |
   | `SMTP_*` | ইমেইল সেটিংস (ঐচ্ছিক — নিচে PHASE D দেখুন) |
   | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | টেলিগ্রাম অর্ডার অ্যালার্ট (ঐচ্ছিক) |

   নিজে বসাতে চাইলে: **Run JS script → check** শেষে দুটো নতুন লেখা দেখায় — কপি করে বসিয়ে **Restart**।

---

## PHASE C — Node.js অ্যাপ সেটআপ

1. cPanel → **Software** অংশে **Setup Node.js App** → **Create Application**।
2. ঘরগুলো পূরণ করুন:
   - **Node.js version**: `20.x` বা `22.x` (সবচেয়ে নতুনটা)
   - **Application mode**: `Production`
   - **Application root**: `captainmarine-app`
   - **Application URL**: `captainmarineuae.com` (পাশের ঘর ফাঁকা)
   - **Application startup file**: `app.cjs`
3. **Environment variables** অংশে কিছু না দিলেও চলবে (সব `.env`-এ আছে)। চাইলে এখানেও একই নাম ও মান দিতে পারেন — এখানে দেওয়া মান `.env`-এর চেয়ে অগ্রাধিকার পায়।
4. **Create** চাপুন।
5. অ্যাপের পাতায় **Run NPM Install** চাপুন। শেষ হলে "completed" দেখাবে।
6. **Run JS script** → `check` বাছাই → **Run**। দেখবেন:
   `Connected to ...`, `All 25 tables present` আর শেষে `everything looks good` — মানে সব ঠিক। `FIX` লেখা লাইন থাকলে সেটাই সমস্যা।
   (ডাটাবেস খালি থাকলে `install-database` চালান।)
7. উপরে **Restart** চাপুন।

---

## PHASE D — সংযোগ ও ঐচ্ছিক সার্ভিস

1. **API ঠিকানা:** আলাদা কিছু করতে হবে না। ওয়েবসাইট আর সার্ভার একই ডোমেইনে চলে (`/sb/...` ঠিকানায়)।
2. **পেজ রাউটিং ও .htaccess:** Node.js অ্যাপ বানানোর সময় cPanel নিজেই `public_html/.htaccess`-এ দরকারি লাইন লিখে দেয়। আগের কোনো পুরোনো সাইটের ফাইল (`index.html`, `index.php`) `public_html`-এ থাকলে সরিয়ে দিন।
3. **HTTPS:** cPanel → **SSL/TLS Status** → ডোমেইনের জন্য **Run AutoSSL**। তারপর **Domains** → ডোমেইনের পাশে **Force HTTPS Redirect** চালু।
4. **ইমেইল (Forgot password, ইমেইল কনফার্মেশন):**
   cPanel → **Email Accounts** → `info@captainmarineuae.com` → **Connect Devices**। সেখানে "Outgoing Server" আর পোর্ট (সাধারণত 465) দেখাবে। `.env`-এ বসান:
   ```
   SMTP_HOST=mail.captainmarineuae.com
   SMTP_PORT=465
   SMTP_USER=info@captainmarineuae.com
   SMTP_PASSWORD=(মেইলবক্সের পাসওয়ার্ড)
   ```
   SMTP দিলে নতুন কাস্টমারকে ইমেইল কনফার্ম করতে হবে। কনফার্মেশন বাদ দিতে `AUTH_AUTOCONFIRM=true`।
   SMTP না দিলে: কাস্টমার রেজিস্টার করেই লগইন করতে পারবে, কিন্তু "Forgot password" কাজ করবে না।
5. **টেলিগ্রাম অর্ডার অ্যালার্ট:** Telegram-এ **@BotFather** → আপনার বট (@captainmarineuaebot) → **API Token** কপি করে `TELEGRAM_BOT_TOKEN`-এ দিন। যে চ্যাটে অ্যালার্ট যাবে তার নম্বর `TELEGRAM_CHAT_ID`-এ দিন।
6. `.env` ��দ��ালে প্রতিবার **Setup Node.js App → Restart** চাপুন।

---

## PHASE E — সাইট চালু ও পরীক্ষা

1. ব্রাউজারে `https://captainmarineuae.com` খুলুন — হোমপেজ আগের মতো দেখাবে।
2. **কাস্টমার:** My Account → Register → নতুন অ্যাকাউন্ট → লগইন।
3. **অ্যাডমিন:** `https://captainmarineuae.com/admin` → ইউজারনেম `munna` ও বর্তমান পাসওয়ার্ড।
   পাসওয়ার্ড মনে না থাকলে বা নতুন অ্যাডমিন লাগলে: `.env`-এ `ADMIN_USERNAME=...` আর `ADMIN_PASSWORD=...` লিখুন → **Run JS script → create-admin** → তারপর ওই দুই লাইন `.env` থেকে মুছে দিন।
4. **প্রোডাক্ট:** Admin → Products → একটা প্রোডাক্ট এডিট → Save।
5. **ছবি আপলোড:** Admin → Media Library → ছবি আপলোড।
6. **অর্ডার:** একটা প্রোডাক্ট কার্টে → Checkout → Privacy টিক → Place Order।
7. **অর্ডার ম্যানেজমেন্ট:** Admin → Orders → নতুন অর্ডার দেখা যাবে → স্ট্যাটাস বদলান।
8. সমস্যা হলে লগ দেখুন: **File Manager → captainmarine-app → stderr.log** (বা Setup Node.js App পাতায় লগের লিংক)।

---

## সাধারণ সমস্যা ও সমাধান

| সমস্যা | সমাধান |
|---|---|
| "Incomplete response" / 503 | **Run NPM Install** হয়েছে কিনা দেখুন, তারপর **Restart**। Node.js সংস্করণ 20 বা তার বেশি কিনা দেখুন। |
| `Missing settings in .env` লগে | `.env`-এ ঘরটা ফাঁকা। পূরণ করে Restart। |
| `Database: NOT connected` | `DB_NAME`/`DB_USER`-এ cPanel ইউজারনেমসহ পুরো নাম দিন; ইউজারকে ডাটাবেসে **ALL PRIVILEGES** দিন। |
| সাইটে পুরোনো পেজ দেখায় | `public_html`-এ পুরোনো `index.html`/`index.php` সরান। |
| অ্যাডমিন লগইন হয় না | `create-admin` দিয়ে নতুন পাসওয়ার্ড দিন → `check` চালান → **Restart**। লগে `[auth] sign-in refused ...` লাইনে কারণ লেখা থাকে। |
| "Invalid checkout origin" | নতুন প্যাকেজের `server.js` বসান, `SITE_URL`-এ `https://` সহ ঠিক ডোমেইন দিন → **Restart**। |
| Forgot password কাজ করে না | `SMTP_*` সেটিংস দিন। |
| `Out of memory: Cannot allocate Wasm memory` (test-email/test-telegram বা লগে) | হোস্টিং-এর মেমরি সীমার কারণে। নতুন প্যাকেজে (১.২.০) এটা ঠিক করা আছে — `tools/env.mjs` আর `tools/safe-fetch.mjs` নতুনটা বসিয়ে **Restart** দিন। |
| টেলিগ্রাম আসে না | `TELEGRAM_BOT_TOKEN` ও `TELEGRAM_CHAT_ID` ঠিক কিনা, বটকে চ্যাটে একবার মেসেজ দিয়েছেন কিনা দেখুন। |
| আপলোড করা ছবি দেখায় না | `uploads` ফোল্ডারের পারমিশন 755 রাখুন। |

## সাইট আপডেট করলে

বিস্তারিত ধাপ: `UPDATE_GUIDE_BN.md`। সংক্ষেপে: নতুন প্যাকেজের `app/` ফাইলগুলো বসান, কিন্তু **`.env`, `.runtime-secrets` আর `uploads/` রেখে দিন**। তারপর **Run NPM Install → Restart**।

## ব্যাকআপ

- ডাটাবেস: phpMyAdmin → Export (অথবা cPanel → Backup)।
- ছবি: `captainmarine-app/uploads/` ফোল্ডার ডাউনলোড করে রাখুন।
