# Captain Marine UAE — cPanel-এ ওয়েবসাইট লাইভ করার সম্পূর্ণ বাংলা গাইড

এই গাইড সার্ভার-বিশেষজ্ঞ নন এমন মানুষের জন্য লেখা। প্রতিটি ধাপ যেভাবে লেখা আছে, ঠিক সেভাবে করুন।

**প্যাকেজে যা আছে:** পুরো ওয়েবসাইট আর অ্যাডমিন প্যানেল, নিজস্ব Node.js ব্যাকএন্ড, MySQL টেবিল (`schema.sql`), পণ্য-ক্যাটাগরি-ব্র্যান্ড-ওয়েবসাইট সেটিংস (`data.sql`) আর সব পণ্যের ছবি।
**যা নেই (ইচ্ছা করে):** কোনো গ্রাহকের তথ্য, অর্ডার, পাসওয়ার্ড, অ্যাডমিন অ্যাকাউন্ট বা গোপন চাবি। প্রথম অ্যাডমিন আপনি নিজে বানাবেন (পার্ট E)।

> এই ওয়েবসাইট পেজগুলো সার্ভারে তৈরি করে পাঠায়, তাই আলাদা `frontend/dist` ফোল্ডার নেই। ব্রাউজারের ফাইল (`app/public/`) আর সার্ভারের কোড (`app/server/`, `app/sb/`) একসাথে `app/` ফোল্ডারে থাকে, আর পুরো `app/` ফোল্ডার `public_html`-এর **বাইরে** রাখতে হবে।

---

## পার্ট A: ডাটাবেস তৈরি

1. **cPanel খুলুন:** হোস্টিং কোম্পানির দেওয়া লিংকে (সাধারণত `https://আপনার-ডোমেইন/cpanel` বা `:2083`) ইউজারনেম-পাসওয়ার্ড দিয়ে ঢুকুন।
2. **ডাটাবেস বানান:** cPanel → **MySQL® Database Wizard** → Step 1-এ নাম দিন, যেমন `captain` → **Next Step**। পুরো নাম হবে `cpanelইউজার_captain` — লিখে রাখুন।
3. **ডাটাবেস ইউজার বানান:** Step 2-এ ইউজারনেম (যেমন `cmapp`) দিন, **Password Generator** দিয়ে শক্ত পাসওয়ার্ড বানিয়ে কপি করে নিরাপদ জায়গায় রাখুন → **Create User**।
4. **অনুমতি দিন:** Step 3-এ এই অনুমতিগুলো টিক দিন: SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, DROP, REFERENCES, LOCK TABLES, CREATE TEMPORARY TABLES → **Next Step**। (সহজ করতে **ALL PRIVILEGES** দিলেও চলবে; এই ইউজার শুধু এই একটি ডাটাবেসের জন্য।)
5. **টেবিল ইমপোর্ট:** cPanel → **phpMyAdmin** → বাঁ দিকে নতুন ডাটাবেস ক্লিক → উপরে **Import** → `database/schema.sql` বেছে **Import**। সবুজ সফল বার্তা আসবে।
6. **পণ্য ও সেটিংস ইমপোর্ট:** আবার **Import** → `database/data.sql` → **Import**। (ফাইল বড় হলে হোস্টিং আপলোড সীমা পার হতে পারে; তখন পার্ট C-এর পর **Run JS script → install-database** চালান, এটা নিজেই দুটো ফাইল বসায়।)
7. **সেটিংস (.env):** ডাটাবেসের নাম, ইউজার আর পাসওয়ার্ড পার্ট B-এর ধাপ ৬-এ `.env` ফাইলে বসাবেন।

---

## পার্ট B: ফাইল আপলোড

**কোন ফাইল কোথায়:**

| জায়গা | কী থাকবে |
|---|---|
| `/home/cpanelইউজার/captainmarine-app/` (public_html-এর **বাইরে**) | ZIP-এর `app/` ফোল্ডারের সবকিছু: `app.cjs`, `server.js`, `server/`, `public/`, `sb/`, `tools/`, `database/`, `uploads/`, `package.json`, `.env` |
| `public_html/` | শুধু cPanel যে `.htaccess` বানায় সেটা + `deployment/public_html.htaccess`-এর লাইনগুলো। ওয়েবসাইটের কোনো ফাইল এখানে রাখবেন না। |
| কোথাও আপলোড করবেন না | `source/` (পুরো সোর্স কোড, শুধু আপনার রেকর্ডের জন্য), ডকুমেন্টগুলো |

1. cPanel → **File Manager** → উপরে ডানে **Settings** → **Show Hidden Files (dotfiles)** টিক দিন।
2. হোম ফোল্ডারে (যেখানে `public_html` দেখা যায়) **+ Folder** → নাম `captainmarine-app`।
3. ZIP আপলোড করুন হোম ফোল্ডারে → ডান-ক্লিক → **Extract**।
4. `captain-marine-cpanel/app/` খুলে **Select All** → **Move** → `/captainmarine-app` → Move।
5. `public_html`-এ পুরোনো `index.html`/`index.php` থাকলে সরিয়ে দিন (ব্যাকআপ রেখে)।
6. `captainmarine-app`-এ `.env.example` ডান-ক্লিক → **Copy** → নাম `.env`। তারপর `.env` → **Edit**:
   - `SITE_URL=https://captainmarineuae.com` (শেষে `/` নয়)
   - `DB_NAME`, `DB_USER` = পার্ট A-এর পুরো নাম (cPanel ইউজারনেম সহ), `DB_PASSWORD="পাসওয়ার্ড"`
   - `SMTP_PASSWORD="info@captainmarineuae.com মেইলবক্সের পাসওয়ার্ড"`
   - `JWT_SECRET` আর `SERVICE_ROLE_KEY` ফাঁকা রাখলে অ্যাপ নিজে শক্ত চাবি বানিয়ে `.runtime-secrets`-এ রাখবে।
   - সেভ করুন। প্রতিটি সেটিং কী করে তা `.env.example`-এর মন্তব্যে লেখা আছে।
7. **ফাইল পারমিশন:** `.env` আর `.runtime-secrets` → ডান-ক্লিক → **Change Permissions** → `600`। ফোল্ডার `755`, সাধারণ ফাইল `644`। `uploads/` ফোল্ডার `755` (অ্যাপ এখানে ছবি লেখে)।
8. `public_html/.htaccess` খুলুন (পার্ট C-র পর cPanel এটি বানাবে), একদম উপরে `deployment/public_html.htaccess`-এর লাইনগুলো পেস্ট করুন। নিচের `PASSENGER`/`CLOUDLINUX` অংশ মুছবেন না।

> হোস্ট যদি কোনো কারণে অ্যাপ ফোল্ডার public_html-এর ভেতরে রাখতে বাধ্য করে, তাহলে `deployment/app-folder.htaccess` ফাইলটি ওই ফোল্ডারে `.htaccess` নামে রাখুন, যাতে কেউ সরাসরি `.env` বা কোড নামাতে না পারে।

---

## পার্ট C: Node.js অ্যাপ চালু

1. cPanel → **Setup Node.js App** → **Create Application**।
2. **Node.js version:** 20 বা 22 (যেটা বড় পাওয়া যায়)। **Application mode:** Production।
3. **Application root:** `captainmarine-app`
4. **Application URL:** আপনার ডোমেইন (`captainmarineuae.com`), পাশের ঘর ফাঁকা।
5. **Application startup file:** `app.cjs`
6. **Environment variables:** দরকার নেই, সব `.env`-এ আছে। (চাইলে এখানেও বসানো যায়; এখানে বসালে সেটাই আগে ধরা হবে।)
7. **Create** চাপুন → পেজের নিচে **Run NPM Install** → শেষ হওয়া পর্যন্ত অপেক্ষা করুন।
8. **Run JS script** → `check` → **Run**। শেষে `everything looks good` আর `Database: connected` দেখাবে। ডাটাবেস খালি দেখালে `install-database` চালান।
9. উপরে **Restart**। পরে `.env` বদলালে প্রতিবার Restart করবেন।
10. **লগ দেখা:** File Manager → `captainmarine-app/stderr.log` (ত্রুটি) আর `logs/admin-security.log` (অ্যাডমিন লগইন ইতিহাস)। কিছু হোস্টে লগ থাকে Setup Node.js App পেজের লগ লিংকে।

---

## পার্ট D: ডোমেইন ও SSL

1. **ডোমেইন সংযোগ:** ডোমেইন অন্য কোম্পানিতে কেনা হলে সেখানে nameserver আপনার হোস্টিংয়ের nameserver-এ বদলান (হোস্টিংয়ের welcome মেইলে থাকে), অথবা `A` রেকর্ডে হোস্টিংয়ের IP দিন। ছড়াতে কয়েক মিনিট থেকে ২৪ ঘণ্টা লাগতে পারে।
2. **SSL চালু:** cPanel → **SSL/TLS Status** → ডোমেইন টিক দিয়ে **Run AutoSSL**। সবুজ তালা আসা পর্যন্ত অপেক্ষা করুন।
3. **HTTP থেকে HTTPS:** cPanel → **Domains** → ডোমেইনের পাশে **Force HTTPS Redirect** চালু করুন। (পার্ট B-এর `.htaccess` লাইনগুলোও একই কাজ করে।)
4. **API ঠিকানা:** আলাদা কিছু লাগবে না। ওয়েবসাইট আর ব্যাকএন্ড একই ঠিকানায় (`/sb`) চলে, ঠিকানা নেয় `.env`-এর `SITE_URL` থেকে। শুধু খেয়াল রাখুন `SITE_URL` হুবহু `https://` সহ আসল ঠিকানা।
5. **সংযোগ যাচাই:** ব্রাউজারে `https://captainmarineuae.com` খুলুন → Shop-এ পণ্য আর ছবি আসছে কিনা দেখুন → একটা পণ্য কার্টে দিন। পণ্য আসলে ব্যাকএন্ড আর ডাটাবেস ঠিকমতো যুক্ত।

---

## পার্ট E: প্রথম অ্যাডমিন নিরাপদে তৈরি

এই প্যাকেজে কোনো অ্যাডমিন অ্যাকাউন্ট বা ডিফল্ট পাসওয়ার্ড নেই, আর ওয়েবসাইটে অ্যাডমিন রেজিস্ট্রেশনের কোনো পাবলিক পেজও নেই।

1. File Manager → `captainmarine-app/.env` → Edit → শেষে দুটি লাইন যোগ করুন:
   ```
   ADMIN_USERNAME=আপনার-ইউজারনেম
   ADMIN_PASSWORD="কমপক্ষে-১২-অক্ষরের-শক্ত-পাসওয়ার্ড"
   ```
2. Setup Node.js App → **Run JS script** → `create-admin` → Run। `New Super Admin "..." created` আর `password matches YES` দেখাবে।
3. **সঙ্গে সঙ্গে** `.env` থেকে ওই দুই লাইন মুছে সেভ করুন → **Restart**। (এটাই একবার-ব্যবহারের ব্যবস্থা বন্ধ করা; লাইন না থাকলে টুল কিছুই করে না।)
4. `https://captainmarineuae.com/admin` → ইউজারনেম আর পাসওয়ার্ড দিয়ে ঢুকুন। প্রথম যে ডিভাইস থেকে Super Admin ঢোকেন, সেটাই অনুমোদিত ডিভাইস হয়; পরে নতুন ডিভাইসের অনুমতি চাইলে info@ ঠিকানায় মেইল যায়।
5. বাকি স্টাফ অ্যাকাউন্ট অ্যাডমিন প্যানেল → Accounts থেকে বানান, প্রত্যেককে শুধু দরকারি সেকশনের অনুমতি দিন।
6. পাসওয়ার্ড ভুলে গেলে একই ধাপ ১–৩ আবার করুন; গ্রাহকের কোনো তথ্য বদলায় না।

---

## পার্ট F: লাইভ করার আগে শেষ চেকলিস্ট

- [ ] `https://captainmarineuae.com` খোলে, সবুজ তালা দেখায়; `http://` দিলে `https://`-এ যায়
- [ ] `check` টুলে `Database: connected`
- [ ] হোমপেজ, Shop, পণ্যের পাতা, ছবি, মোবাইলে দেখা ঠিক আছে
- [ ] অ্যাডমিন লগইন কাজ করে; ভুল পাসওয়ার্ড বারবার দিলে ব্লক হয়
- [ ] নতুন গ্রাহক অ্যাকাউন্ট খোলা, লগইন, একটি টেস্ট অর্ডার (Cash on Delivery) দেওয়া যায় এবং অ্যাডমিন → Orders-এ দেখা যায়
- [ ] টেস্ট অর্ডার Cancelled করলে স্টক ফিরে আসে (Inventory পাতায় দেখুন)
- [ ] Contact ফর্ম জমা দিলে info@-এ মেইল আসে (`test-email` টুলেও পরীক্ষা করা যায়)
- [ ] `https://captainmarineuae.com/.env` খুললে 404/403 আসে, ফাইল নামে না
- [ ] `public_html`-এ ওয়েবসাইটের কোনো কোড বা `.env` নেই
- [ ] পেজের সোর্সে কোথাও Lovable লোগো/নাম দেখা যায় না; সব ডেটা নিজের ডাটাবেস থেকে আসে
- [ ] `stderr.log`-এ নতুন লাল ত্রুটি নেই
- [ ] `BACKUP_GUIDE_BN.md` অনুযায়ী স্বয়ংক্রিয় ব্যাকআপ চালু

## সমস্যা হলে
- **503 / Incomplete response:** Run NPM Install আবার → Restart। তারপর `stderr.log` দেখুন।
- **Database: NOT connected:** DB নাম ও ইউজারে cPanel ইউজারনেম সহ পুরো নাম দিন; পাসওয়ার্ডে `#` থাকলে `"..."`-এর ভেতরে রাখুন।
- **"Invalid checkout origin":** `SITE_URL` হুবহু ব্রাউজারের ঠিকানার মতো (www থাকলে www সহ) দিন → Restart।
- **ছবি আসে না:** `uploads/catalog-images/` ফোল্ডার আছে কিনা আর পারমিশন 755 কিনা দেখুন।

আপডেট দেওয়ার সময় `.env`, `.runtime-secrets` আর `uploads/` কখনো মুছবেন না।
