# Captain Marine — v26 আপডেট (মেনু ঠিক করা ও অ্যানিমেশন)

## নতুন কী
- **মেনুতে ভুল লেখা আলো হওয়া ঠিক:** Get A Quote, Service / Warranty ও Brands পাতায় Menu খুললে আর About Us আলো হয় না; যে পাতায় আছেন সেটাই আলো হয়।
- **পণ্যের ছবি লোড অ্যানিমেশন:** ছবি আসার আগে হালকা ঝিলিক, তারপর ঝাপসা থেকে পরিষ্কার হয়ে আসে। স্ক্রল করলে পণ্যগুলো একে একে উঠে আসে। মাউস রাখলে ছবির ওপর আলোর রেখা বয়ে যায়।
- **ব্র্যান্ড লোগো অ্যানিমেশন:** লোগো লোড হলে আলতো করে ফুটে ওঠে; মাউস রাখলে লোগো একটু ভেসে ওঠে ও ঝিলিক দেয়।
- **Shop by Category / Shop by Brand মেনু মসৃণভাবে খোলে:** উপর থেকে নেমে আসে, ভেতরের ঘরগুলো পরপর আসে, তীর চিহ্ন ঘুরে যায়।
- এসব শুধু পণ্য ও লোগোতে; ফোনে "কম নড়াচড়া" সেটিং থাকলে বন্ধ থাকে। পাতা লোডে কিছু লাফায় না।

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
