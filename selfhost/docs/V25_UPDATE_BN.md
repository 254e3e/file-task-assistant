# Captain Marine — v25 আপডেট (চূড়ান্ত সংশোধন)

## নতুন কী
- **অফিসিয়াল আইকন সব জায়গায়:** পুরো ক্যাপ্টেনের ছবি (মাথা, টুপি, মুখ কাটা নয়) চারপাশে ফাঁকা জায়গাসহ বর্গাকারে। favicon.ico (16–64), 16/32/48 PNG, 180 Apple, 192/512 ও maskable 512 আইকন। দোকান, Admin, Admin লগইন ও "পাতা পাওয়া যায়নি" পাতায় একই আইকন তালিকা; কোনো Lovable আইকন নেই।
- **ফ্রি শিপিং লেখা আর নড়ে না:** উপরের বারটি সার্ভার থেকেই সম্পূর্ণ আসে, পরে আর যোগ/সরানো হয় না।
- **হোমপেজ লোডের সময় লাফানো বন্ধ:** Featured পণ্যের সারির জায়গা প্রথম থেকেই রাখা থাকে।
- **পাতা বদলের সময় হালকা fade:** শুধু স্বচ্ছতা বদলায়, কিছু সরে না; "কম নড়াচড়া" সেটিং থাকলে বন্ধ।

## বসানোর নিয়ম (চালু সাইট)
1. আগে পুরো ব্যাকআপ নিন (ফাইল + MySQL)।
2. `app/server`, `app/public`, `app/sb`, `app/tools`, `app/server.js` বদলান; `app/server/node_modules` রেখে দিন।
3. পুরোনো `.env`, `.runtime-secrets`, `uploads`, লগ ও MySQL ডাটাবেস ছোঁবেন না। চালু সাইটে `data.sql` চালাবেন না।
4. `public_html/.htaccess`-এ `deployment/public_html.htaccess`-এর ৫ নম্বর লাইন (`AddType application/manifest+json .webmanifest`) যোগ করুন।
5. cPanel → Setup Node.js App → Restart।

## Google-এ নতুন আইকন দেখাতে
Google নিজের সময়ে আইকন বদলায় (কয়েক দিন থেকে কয়েক সপ্তাহ)। দ্রুত করতে:
1. https://captainmarineuae.com/favicon.ico খুলে দেখুন ক্যাপ্টেনের আইকন আসছে।
2. Google Search Console → URL Inspection → `https://captainmarineuae.com/` লিখুন → **Request Indexing**।
3. Sitemaps-এ `https://captainmarineuae.com/sitemap.xml` আবার জমা দিন।
