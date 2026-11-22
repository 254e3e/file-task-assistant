# Captain Marine UAE — একদম নতুন করে বসানোর গাইড (v8)

এই ZIP একটা সম্পূর্ণ নতুন প্যাকেজ। পুরোনো কোনো ফাইল, ফোল্ডার বা আগের ভার্সন লাগবে না।
ভেতরে আছে পুরো ওয়েবসাইট, সার্ভার, সব ছবি, ডাটাবেসের টেবিল (`schema.sql`) আর বর্তমান ডাটা (`data.sql`: অ্যাডমিন অ্যাকাউন্ট, সেটিংস, অর্ডার)।

> ⚠️ `data.sql`-এ কাস্টমারের তথ্য আছে। এই ZIP কাউকে শেয়ার করবেন না।

## ১. নতুন ডাটাবেস
1. cPanel → **MySQL® Databases** → নতুন ডাটাবেস বানান (যেমন `captainmarine`)।
2. নতুন MySQL ইউজার বানান, শক্ত পাসওয়ার্ড দিন।
3. **Add User To Database** → **ALL PRIVILEGES** → **Make Changes**।
4. পুরো ডাটাবেস নাম, ইউজারনেম আর পাসওয়ার্ড লিখে রাখুন।
5. **phpMyAdmin** → নতুন ডাটাবেস → **Import** → `database/schema.sql` → **Import**।
6. আবার **Import** → `database/data.sql` → **Import**।

## ২. ফাইল আপলোড
1. **File Manager** → হোম ফোল্ডারে (public_html-এর **বাইরে**) নতুন ফোল্ডার: `captainmarine-app`।
2. ZIP আপলোড করে **Extract** করুন। `captain-marine-cpanel/app/`-এর ভেতরের **সবকিছু** (লুকানো ফাইলসহ) `captainmarine-app`-এ সরান।
3. শেষে থাকবে: `app.cjs`, `server.js`, `package.json`, `.env.example`, `server/`, `public/`, `sb/`, `tools/`, `database/`, `uploads/`।
4. `public_html`-এ পুরোনো `index.html` / `index.php` থাকলে সরিয়ে দিন।

## ৩. `.env` সেটিং
`.env.example` কপি করে নাম দিন `.env` (লুকানো ফাইল দেখতে: Settings → Show Hidden Files)। Edit করে বসান:

| ঘর | মান |
|---|---|
| `SITE_URL` | `https://captainmarineuae.com` |
| `DB_NAME` / `DB_USER` / `DB_PASSWORD` | ধাপ ১-এর তথ্য |
| `SMTP_PASSWORD` | `info@captainmarineuae.com` মেইলবক্সের পাসওয়ার্ড |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | চাইলে (অর্ডার অ্যালার্ট) |

`JWT_SECRET` আর `SERVICE_ROLE_KEY` ফাঁকা রাখুন, অ্যাপ নিজেই বানিয়ে নেবে।

## ৪. Node.js অ্যাপ চালু
1. cPanel → **Setup Node.js App** → **Create Application**।
2. Node.js **20** বা **22**, Mode **Production**, Application root `captainmarine-app`, URL `captainmarineuae.com`, Startup file `app.cjs` → **Create**।
3. **Run NPM Install** → শেষ হলে **Run JS script → check**। শেষে `everything looks good` দেখাবে।
4. **Restart**।
5. **SSL/TLS Status → Run AutoSSL**, তারপর Domains → **Force HTTPS Redirect**।

## ৫. পরীক্ষা
1. `https://captainmarineuae.com` খুলুন — হোমপেজ, Shop, প্রোডাক্টের ছবি দেখুন।
2. `https://captainmarineuae.com/admin` → ইউজারনেম **munna** আর এখনকার পাসওয়ার্ড।
   পাসওয়ার্ড কাজ না করলে: `.env`-এ `ADMIN_USERNAME=munna` আর `ADMIN_PASSWORD="নতুন-পাসওয়ার্ড"` লিখুন → **Run JS script → create-admin** → ওই দুই লাইন মুছে **Restart**।
3. একটা টেস্ট অর্ডার দিন আর Contact ফর্ম জমা দিন → `info@captainmarineuae.com`-এ ইমেইল এসেছে কিনা দেখুন।

## সমস্যা হলে
- 503 / "Incomplete response": **Run NPM Install** আবার → **Restart**।
- `Database: NOT connected`: DB নাম/ইউজারে cPanel ইউজারনেমসহ পুরো নাম দিন।
- লগ: `captainmarine-app/stderr.log`।

পরে আপডেট দিলে শুধু নতুন ফাইল বসাবেন। `.env`, `.runtime-secrets` আর `uploads/` কখনো মুছবেন না।
