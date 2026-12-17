# Captain Marine UAE — চূড়ান্ত যাচাই ও নতুন স্বতন্ত্র প্যাকেজ v59

পরীক্ষার তারিখ: ১৭ ডিসেম্বর ২০২৬। এই রিপোর্ট কেবল এই সময়ের যাচাই করা ফল। পুরোনো ভার্সনের রিপোর্টগুলি ইতিহাস; বর্তমান ফল হিসেবে পড়বেন না।

## কী দেওয়া হচ্ছে
একটি সম্পূর্ণ, নতুন cPanel Node.js + MySQL/MariaDB প্যাকেজ। প্রস্তুত ওয়েবসাইট, অ্যাডমিন, নিজস্ব সার্ভার/API/সাইন-ইন, ক্যাটালগ, ছবি/লোগো/ফন্ট, সম্পূর্ণ সোর্স, database/schema.sql এবং catalog-only database/data.sql আছে। আগের অ্যাপ ফোল্ডারের dependency বা absolute path নেই। নিজের domain, নতুন খালি ডাটাবেস, SMTP এবং cPanel-এ NPM Install করতে হবে: সেগুলি ইনস্টলেশন, আগের deployment-এর ওপর নির্ভরতা নয়। প্রথম অ্যাডমিন create-admin দিয়ে বানাতে হবে।

ব্যক্তিগত customer accounts, hashes/passwords, customer avatars, orders, messages বা পুরোনো admin অ্যাকাউন্ট দেওয়া হয়নি। এই নতুন ইনস্টলেশন পুরোনো কাস্টমার/অর্ডার স্থানান্তর করে না। পুরোনো live দোকান মুছবেন না।

## যাচাই করা সংশোধন
1. Shipping & Delivery নিজের ঠিকানা না রেখে About Us ঠিকানায় আটকে যেত। archived entry শুরু হওয়ার পরে নিজের ঠিকানা ও সংরক্ষিত শিরোনাম ফেরানো হয়েছে; query/hash অক্ষত। প্রিভিউতে প্রকৃত ব্রাউজার পরীক্ষায় ঠিক হয়েছে।
2. ক্যাটালগে সার্ভার অনুরোধের চেয়ে কম সারি ফেরালে বাকি সারি বাদ পড়ত। catalog, inventory এবং approved reviews এখন প্রকৃত ফেরত সারি অনুযায়ী পরের পৃষ্ঠা পড়ে এবং খালি পৃষ্ঠায় থামে। পরের পৃষ্ঠা ব্যর্থ হলে অসম্পূর্ণ তথ্যকে সফল বলা হয় না। ছোট cap ও ১,২০৫ সারির টেস্ট রাখা হয়েছে।
3. ProductSeo HTML-এর raw product-এ variation stock_qty প্রকাশ পেত, যদিও public API সেটি বাদ দিত। HTML-এও একই public shape প্রয়োগ হয়েছে; শূন্য option out-of-stock থাকে। পরীক্ষা রাখা হয়েছে।
4. প্রথম দর্শকের বড় JS/CSS request-এ synchronous compression চালু ছিল। ১৭৪টি static text asset-এর exact-content Brotli/gzip sidecar প্যাকেজেই তৈরি; বর্তমান sidecar থাকলে তা পড়ে, না থাকলে পুরোনো fallback থাকে। ছোট ফাইল ও ছবি অপরিবর্তিত।
5. নতুন SQL-এর সঙ্গে পুরোনো uploads directory নিলে ২৬টি সাম্প্রতিক catalog image/variant অনুপস্থিত থাকত। সেগুলি বর্তমান প্রিভিউ থেকে সংগ্রহ হয়েছে। এখন build প্রতিটি catalog storage row-এর ফাইল যাচাই করে, কিছু বাদ পড়লে package তৈরি বন্ধ করে।
6. catalog-only export ও প্যাকেজ থেকে customer avatars বাদ দেওয়ার সুনির্দিষ্ট বাধা যোগ হয়েছে। uploads-এর অন্য private bucket-ও প্যাকেজে কপি হয় না।
7. সরবরাহকৃত Apache configuration-এ mod_deflate থাকলে HTML/JSON-ও সংকুচিত পাঠায়। Node-এ ইতিমধ্যে সংকুচিত asset আবার সংকুচিত হয় না। নিজের hosting-এ এই সুবিধা সক্রিয় আছে কিনা যাচাই করতে হবে।

নকশা, ফিচার, পণ্য/বিবরণ, gallery, SEO settings, order flow, admin authorization, stock freshness ও checkout validation নতুনভাবে তৈরি বা সরল করা হয়নি। প্রদত্ত use-mobile TS2686-এর কথিত বাক্য source-এ নেই; বর্তমান hook-এ React hooks সঠিকভাবে import করা আছে।

## বাস্তব পরীক্ষা
- App: ৭৫টি test file, **৪৩৪টি পরীক্ষা পাস**। cPanel/packaging: **৭১টি পরীক্ষা পাস**। সর্বশেষ platform typecheck: build OK।
- নতুন directory-তে dependencies install, নতুন খালি MariaDB database-এ install-database, নতুন admin create-admin, তারপর browser দিয়ে প্রকৃত sign-in ও dashboard সফল।
- **৪২টি admin URL/state** browser-এ খুলে section heading ও HTTP 200 যাচাই: catalog/product/brand/category/attribute, stock/media/backup, home/hero/sliders/menu, page/SEO, customer/inquiry, orders/returns/invoices, shipping/tax, notification, account/device/activity ইত্যাদি। এটা প্রতিটি বোতাম বা সব destructive mutation-এর পরীক্ষা নয়।
- Public browser: Home, Shop, Categories, Brands, About, Contact, Privacy, Auth, My Account, Wishlist, Compare, Reset Password, Cart, Checkout; Quote/Service/Shipping নিজস্ব ঠিকানা; Rule ২৭, Universal ২৪২, Whale ০ এবং No products found; mobile Shop drawer।
- Public data-তে ৬৭৮ দৃশ্যমান product এবং ২১০ category। সব মিলিয়ে **৮৮৮টি product/category document URL** HTTP 200 ও title সহ যাচাই; প্রতিটির gallery interaction browser-এ আলাদা করে পরীক্ষা হয়নি। ২০৩টি সক্রিয় brand; ৭২৮টি raw product row-এ hidden/deletion records-ও আছে, সেগুলি মুছে ফেলা হয়নি।
- Cart-এ পণ্য যোগ, cart drawer, reload-এ পণ্য এবং Checkout-এর Billing Details পর্যন্ত browser-এ পরীক্ষা।
- শুধু local database-এ guest order save, server-derived price, duplicate submission 409, non-UAE address-এ UAE Delivery rejection। anonymous private-table reads কোনো সারি ফেরায়নি।
- শুধু local database-এ customer registration pending/OTP-required, response-এ OTP/session নেই এবং verification-এর আগে login অস্বীকৃত; Quote inbox save সফল। আসল SMTP না থাকায় mail পৌঁছানো এবং সম্পূর্ণ email OTP verification পরীক্ষা হয়নি।
- ZIP CRC, bundled server node_modules, public script imports, catalog media manifest এবং নিষিদ্ধ credentials/customer rows পরীক্ষা করা হয়েছে। ১,২৩২টি relative/absolute local static import-এ missing reference পাওয়া যায়নি।

## গতি: মাপা ফল, কোনো কল্পিত স্কোর নয়
অ্যাপ Lovable-এ published নয়; বাস্তব দর্শকের web vitals পাওয়া যায়নি। নিচেরগুলো **স্থানীয় lab**, প্রতি পৃষ্ঠায় মাত্র ৩টি fresh browser run, ১০০ ms network latency, ২০০ KB/s download এবং ৪× CPU slowdown। real-user p75 বা Lighthouse score নয়। প্রথম reference run-এ Node সরাসরি HTML/JSON পাঠিয়েছে; পরের run-এ একই Node application-এর সামনে প্যাকেজের mod_deflate rule দিয়ে Apache proxy। এটি compression সক্রিয় বনাম নিষ্ক্রিয় তুলনা; ইতিমধ্যে সংকুচিত live hosting-এ একই উন্নতি দাবি করা যায় না।

| Page | FCP p75 আগে | compression-সহ FCP p75 | Load-event p75 আগে | compression-সহ পরে |
|---|---:|---:|---:|---:|
| Home | 4.12 s | 1.25 s | 16.18 s | 6.42 s |
| Shop | 4.06 s | 1.28 s | 8.93 s | 6.41 s |
| Brands | 3.08 s | 1.15 s | 5.25 s | 3.92 s |

Home HTML ২৯৪,৩০৩ → ৬৩,৬৮৬ bytes (৭৮.৪% কম); Shop HTML ২৮৯,৮৮১ → ৬১,৩৫৫ (৭৮.৮% কম); ৬৭৮-product list JSON ১,২৫৫,৩৩২ → ১৫৮,৫৫৭ (৮৭.৪% কম)। Decode করে একই পৃষ্ঠা ও JSON content যাচাই।

প্রথম বড় asset-এর runtime compression-এ baseline-এ প্রায় ২০–৩৯ ms CPU সময় ছিল; sidecar থাকার পরে সেই compression আর first request-এ চলে না। Node-only lab-এ সামগ্রিক page speed-এর নির্ভরযোগ্য উন্নতি দেখা যায়নি; main benefit compression-enabled hosting path ও first-request CPU অপসারণ। Auto-playing hero-র কারণে শেষ LCP পরিবর্তন হয়, এই ছোট lab থেকে final LCP/CLS/INP ঘোষণা করা হয়নি। Shop-এর বড় catalog/ছবি এবং imported HTML পুনরায় client-render এখনও খরচের অংশ; সেগুলি redesign না করে রেখে দেওয়া হয়েছে।

## সৎ সীমাবদ্ধতা
- Imported storefront-এ পূর্ববর্তী React hydration mismatch warning এখনও আছে; tested paths পরে render এবং ব্যবহার করা গেছে। একে পুরোপুরি error-free বলা হচ্ছে না; archived design পুনর্লিখে তা চাপা দেওয়া হয়নি।
- প্রতিটি feature/permission role, সব editor Save/Delete/Restore, concurrent orders, real devices, browser speaker sound, দীর্ঘদিনের usage ও সব gallery state আলাদা end-to-end পরীক্ষা করা হয়নি। ছোট automated tests তাদের অনেক নিয়ম পরীক্ষা করে, কিন্তু সব বাস্তব ব্যবহার নয়।
- বর্তমান security tool-এ কিছু complete scan-এ finding নেই, কিন্তু deep scan পুরোনো/incomplete। প্রকল্পকে পুরোপুরি secure বলা যায় না; Security tab-এ fresh scan দরকার। অনুরোধকৃত independent reviewer এই turn-এর তখনকার empty diff দেখেছিল; সেটা baseline whole-project audit-এর প্রমাণ নয়। এই রিপোর্টের ফল নিজস্ব code/data/tests/browser/package checks থেকে এসেছে।
- নতুন ব্র্যান্ডগুলির source-product assignments আগের মতোই অনুপস্থিত যেখানে উৎস site verification-এ আটকে দিয়েছে; অনুমান করে সংযোগ বসানো হয়নি। Owner-কে বাস্তব source mapping দিতে হবে।
- কিছু বিদ্যমান পণ্যের অসম্পূর্ণ/ভুল-বানান content মালিকের বর্তমান record; কোনো invented description বা product photo যোগ করা হয়নি।
- আসল cPanel SSL/Passenger/LiteSpeed, email delivery, Telegram delivery এবং live traffic speed এই sandbox থেকে যাচাই হয়নি। Hosting-এ final go-live check করতে হবে। Lab score চাইলে pagespeed.web.dev-এ নিজের public domain পরীক্ষা করুন।

## ব্যবহার
**NEW_INSTALL_BN.md** অনুসরণ করুন। নতুন অ্যাপ root ও নতুন খালি database, নিজের settings, NPM Install, install-database, create-admin, check, Restart, HTTPS ও নিজের test order/mail verification। এটা partial update/patch ZIP নয়।
