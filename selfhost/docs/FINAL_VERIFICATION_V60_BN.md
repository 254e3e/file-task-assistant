# Captain Marine UAE — পূর্ণাঙ্গ v60 যাচাই ও নতুন ইনস্টল

তারিখ: ১৮ ডিসেম্বর ২০২৬। এই সংস্করণে অ্যাপের নকশা, মূল আচরণ বা সংযোগে কোনো নতুন পরিবর্তন করা হয়নি। বর্তমান প্রকল্প থেকেই নতুন করে স্বতন্ত্র cPanel প্যাকেজ তৈরি হয়েছে; এটি প্যাচ নয় এবং আগের deployed app folder লাগে না।

## যা পরীক্ষা পাস করেছে

- ৭৫টি ফাইলে ৪৩৭টি অ্যাপ পরীক্ষা; কোডের typecheck পাস।
- ৬৬টি self-hosted backend এবং ৫টি packaging-tool পরীক্ষা—মোট ৭১টি। SMTP, OTP, order notification, stock, permissions ও form notification-এর স্বয়ংক্রিয় পরীক্ষাগুলো অন্তর্ভুক্ত; বাস্তব মেইল পাঠানোর বদলে পরীক্ষার মেইল ব্যবস্থা ব্যবহৃত।
- তৈরি ZIP খুলে দুটি নতুন স্থানীয় MariaDB ডাটাবেসে v59 এবং v60 আলাদা ইনস্টল। নতুন প্যাকেজের নিজস্ব package-lock অনুযায়ী নির্ভরতা ইনস্টল; ২৬টি টেবিল, ৭২৮টি পণ্য, নতুন Super Admin ও লগইন যাচাই। sharp দিয়ে সত্যিকারের PNG তৈরি পাস।
- ZIP-এ ১,৬৭৯টি নিবন্ধিত catalog upload-এর ফাইল যাচাই, ৭০৩টি hosted image/font স্থানীয়ভাবে অন্তর্ভুক্ত, ১৭৪টি static text ফাইলে Brotli/gzip sidecar। পূর্বের ZIP-এর নথি, সোর্স, আপলোড বা অন্যান্য ফাইল বাদ পড়েনি (বিল্ডে বদলানো নাম স্বাভাবিকভাবে মিলিয়ে দেখা হয়েছে)।
- ZIP integrity ও নিরাপত্তা পরীক্ষা: অ্যাপের live credentials, customer accounts, passwords, orders, private messages, customer avatars, source maps বা top-level app/node_modules নেই। server/node_modules-এর প্রয়োজনীয় bundled add-ons আছে।
- নতুন প্যাকেজের সাইটম্যাপের ৮৯৭টি ঠিকানা HTTP 200; একই v59 তুলনাও ৮৯৭টি HTTP 200।
- ব্রাউজারে Home, Shop, Brands, About, Contact, Shipping, product, Add to Cart, Cart এবং Checkout Billing Details যাচাই; দেখা ছবিতে ভাঙা ছবি নেই। অ্যাডমিন লগইন, পণ্য সম্পাদক, ব্র্যান্ড সম্পাদক, orders, categories, customers ও settings খোলা হয়েছে।
- পণ্য সম্পাদক: ২০৩টি সক্রিয় ব্র্যান্ড A–Z; “univ” অনুসন্ধানে Universal; Clear-এ সব বিকল্প ফেরে।
- ব্র্যান্ড সম্পাদক: বর্তমান Rule ব্র্যান্ডের ২৭টি সক্রিয় পণ্য ও একই মোট সংখ্যা। স্থানীয় পরীক্ষার CM-00044 পণ্য Universal-এ সরালে Save change সফল ও Rule ২৭→২৬। পণ্যের brand এবং brand_assigned_at ছাড়া অন্য তথ্য বদলায়নি। পরীক্ষার পরিবর্তন ও অ্যাকাউন্ট শুধু স্থানীয় ডাটাবেসে—ZIP-এর ক্যাটালগে নেই।

## গতির তুলনা

একই sandbox-এ v59 এবং v60 পাশাপাশি, browser cache খালি, 100ms network latency, 200 KB/s download এবং 4× CPU throttling। প্রতি পৃষ্ঠায় ৩বার, নিচে median First Contentful Paint; এটি বাস্তব দর্শকের পরিমাপ বা Lighthouse score নয়।

| পৃষ্ঠা | v59 | v60 |
|---|---:|---:|
| Home | 3.97s | 4.06s |
| Shop | 3.97s | 3.93s |
| Brands | 3.01s | 3.09s |
| Product | 3.16s | 3.16s |
| About | 3.21s | 3.18s |

Shop, Brands, Product ও About-এর load সময় এবং পাঠানো আকার প্রায় একই। Home-এর autoplay/lazy loading-এর কারণে request count ও load time বদলেছে, তাই সেটিকে নিশ্চিত উন্নতির দাবি করা হচ্ছে না। FCP-তে 0–0.09s-এর পার্থক্য; এই পরীক্ষায় উল্লেখযোগ্য slowdown দেখা যায়নি, তবে প্রত্যেক বাস্তব ডিভাইসে “কোনো ধীরগতি হবে না” গ্যারান্টি দেওয়া যায় না। ৬টি সমান্তরাল request-এ ৮৯৭-পৃষ্ঠা sweep median v59 139ms বনাম v60 136ms, p95 226ms বনাম 217ms। ছবির ফাইল, ফন্ট, caching এবং compression-এর পূর্বের ব্যবস্থা অক্ষত।

## সৎ সীমা ও প্রকাশের আগে জরুরি পরীক্ষা

- পূর্বের imported storefront-এর React hydration সতর্কতা এখনও আছে। একই Shop/Product/Cart পরীক্ষায় v59 ও v60 উভয়েই একই সতর্কতা এসেছে; অ্যাডমিনের brand move পরীক্ষায় page error বা HTTP failure ছিল না। এটি নতুন ব্র্যান্ড পরিবর্তনের regression নয়, তবে সতর্কতামুক্ত প্রকল্প দাবি করা হচ্ছে না।
- আপনার আসল cPanel-এর HTTPS/SSL, Passenger/LiteSpeed binding, outbound SMTP ও Telegram delivery এবং বাস্তব দর্শকের গতি এখানে যাচাই করা যায়নি। স্থানীয় check-এর একমাত্র FIX ছিল http:// পরীক্ষার ঠিকানা; production-এ সঠিক https:// SITE_URL প্রয়োজন।
- অনুপস্থিত ব্র্যান্ডের পণ্য-সংযোগের ঐতিহাসিক উৎস এখনও অনুপলব্ধ; নতুন সংযোগ বানিয়ে দেওয়া হয়নি।
- নতুন ক্যাটালগ ইনস্টলে customer accounts/orders/private data নেই। পুরোনো দোকান, তার database, .env ও uploads মুছবেন না।

## নতুন cPanel ইনস্টল

এই ZIP-এর `NEW_INSTALL_BN.md` অনুসরণ করুন: নতুন Application root, নতুন খালি MySQL ডাটাবেস, নিজের HTTPS SITE_URL ও SMTP credentials; Node.js 20+, Production, startup `app.cjs`; Run NPM Install; `install-database`; নিজের শক্ত অ্যাডমিন পরিচয় দিয়ে `create-admin`; ওই সাময়িক ADMIN_* লাইন সরিয়ে `check`, Restart। আসল দর্শক আসার আগে নিজের একটি test order, inquiry, OTP registration, owner/customer email এবং Telegram (চালু থাকলে) যাচাই করুন।
