# Captain Marine — v27 আপডেট (মেনু ঠিক করা ও অ্যানিমেশন)

## নতুন কী (v27)
- Admin → Admin Accounts-এর Current team-এ `@admin.captainmarine.local`-এর বদলে `@captainmarineuae.com` দেখায় (শুধু দেখানো; লগইন আগের মতো username দিয়েই)।
- Admin-এ এক পাতা থেকে আরেক পাতায় গেলে উপরে পাতলা কমলা লোডিং রেখা চলে, যতক্ষণ নতুন পাতার তথ্য আসে।
- v26-এর সব পরিবর্তন (মেনুর ভুল আলো ঠিক, পণ্য ও লোগোর অ্যানিমেশন, মসৃণ মেনু) এতে আছে।

## বসানোর নিয়ম (চালু সাইট)
1. আগে পুরো ব্যাকআপ নিন (ফাইল + MySQL)।
2. `app/server`, `app/public`, `app/sb`, `app/tools`, `app/server.js` বদলান; `app/server/node_modules` রেখে দিন।
3. পুরোনো `.env`, `.runtime-secrets`, `uploads`, লগ ও MySQL ডাটাবেস ছোঁবেন না। চালু সাইটে `data.sql` চালাবেন না।
4. v25 বসানো না থাকলে `public_html/.htaccess`-এ `AddType application/manifest+json .webmanifest` লাইনটি যোগ করুন।
5. cPanel → Setup Node.js App → Restart।

## Google-এ নতুন আইকন দেখাতে
Google নিজের সময়ে আইকন বদলায় (কয়েক দিন থেকে কয়েক সপ্তাহ)। দ্রুত করতে:
1. https://captainmarineuae.com/favicon.ico খুলে দেখুন ক্যাপ্টেনের আইকন আসছে।
2. Google Search Console → URL Inspection → `https://captainmarineuae.com/` লিখুন → **Request Indexing**।
3. Sitemaps-এ `https://captainmarineuae.com/sitemap.xml` আবার জমা দিন।
