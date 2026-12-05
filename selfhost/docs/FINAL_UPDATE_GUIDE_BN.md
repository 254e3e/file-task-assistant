# সর্বশেষ cPanel আপডেট — v7

## চালু সাইটে বসানো
1. আগে phpMyAdmin থেকে বর্তমান ডাটাবেস Export এবং অ্যাপ ফোল্ডারের ZIP ব্যাকআপ নিন।
2. Setup Node.js App থেকে অ্যাপ Stop করুন।
3. নতুন ZIP খুলে `captain-marine-cpanel/app/`-এর ভেতরের ফাইল ব্যবহার করুন। `server/`, `public/`, `sb/`, `tools/` এবং অ্যাপের চালানোর ফাইল নতুন কপি দিয়ে বদলান।
4. **বর্তমান `.env`, `.runtime-secrets`, পুরো `uploads/` এবং তার লুকানো `.order-mail/` ফোল্ডার রাখুন।** অর্ডার ও invoice-এর duplicate protection সেখানেই থাকে; অন্য লুকানো ফোল্ডার থাকলেও রাখুন। নতুন ZIP-এর খালি uploads দিয়ে পুরোনোটি বদলাবেন না। অ্যাকাউন্ট, SMTP ও ডাটাবেস সেটিংস পাল্টাবেন না।
5. `server/node_modules/` নতুন প্যাকেজের সঙ্গে রাখুন। Setup Node.js App → Run NPM Install → Restart করুন।
6. **চালু সাইটে schema.sql বা data.sql Import করবেন না; create-admin চালাবেন না।** বর্তমান পণ্য, অর্ডার, ব্যবহারকারী ও অনুমতি আগের ডাটাবেসেই থাকবে। পুরোনো গাইডের পাসওয়ার্ড রিসেটের ধাপ এই আপডেটের জন্য নয়।
7. ব্রাউজার রিফ্রেশ করে Admin, Shop, Cart এবং Checkout খুলুন।

## ডাউনলোড করা পণ্য আবার ফেরানো
1. Admin → Product Backup & Restore → Export Products → Products only দিয়ে ZIP ডাউনলোড করুন। ছবির কোনো warning থাকলে আগে সেটি ঠিক করুন; অনুপস্থিত ছবি সম্পূর্ণ অফলাইন ব্যাকআপে থাকবে না।
2. **আগে সব পণ্য নিজে Delete করবেন না।** Import Products-এ সেই ZIP দিন। Preview-তে সব পণ্যের category মিলেছে কি না দেখুন।
3. **Replace product catalog** বেছে Start restore চাপুন, `REPLACE` লিখে নিশ্চিত করুন।
4. ���্���াকআপের পণ্য তাদের আগের category/subcategory-তে ফিরবে। একই ID থাকলে তার তথ্য প্রতিস্থাপিত হবে; ব্যাকআপে নেই এমন পণ্য দোকান থেকে সরবে। category/subcategory, অর্ডার, কাস্টমার ও অ্যাডমিন অক্ষত থাকবে। পুরোনো অর্ডারের রেফারেন্স বাঁচাতে অপসারণটি দোকান থেকে লুকিয়ে করা হয়, স্থায়ী ডাটাবেস মুছে নয়।
5. কোনো category না মিললে Replace থামবে। ছবি আপলোড ব্যর্থ হলে পণ্যের লেখা শুরু হবে না; একই ZIP দিয়ে আবার চেষ্টা করুন।
6. স্টক সেভ ও পণ্য উপস্থিতি যাচাইয়ের পর পুরোনো বাড়তি পণ্য সরানো হয়। সম্পূর্ণ কাজটি একক transaction নয়; মাঝপথে সংযোগ বন্ধ হলে কিছু পণ্য লেখা হয়ে থাকতে পারে—একই ZIP ও একই mode দিয়ে Continue restore করুন।
7. শেষে পণ্যসংখ্যা, কয়েকটি category, ছবি, gallery ও stock মিলিয়ে দেখুন। খালি পণ্যের ZIP দিয়ে Replace করা যাবে না।

## ইমেইল পরীক্ষা
বর্তমান অর্ডার-অ্যাডমিন ইমেইলের ব্যবস্থা অপরিবর্তিত। কাস্টমারের অর্ডার রসিদ ও Confirmed invoice আলাদা; newsletter, review ও return জমার মালিক-ইমেইলও যোগ হয়েছে। Contact, quote, warranty, service, sales/product inquiry Admin → Customer Inquiries-এ সংরক্ষিত হয় এবং official email-এ পাঠানোর চেষ্টা হয়। newsletter/review/return নিজেদের অ্যাডমিন পাতায় থাকে।

1. Admin → Contact & Communication-এ official email `info@captainmarineuae.com` নিশ্চিত করুন। আপনার আগের কাজ করা SMTP সেটিংস রাখুন।
2. Setup Node.js App → Run JS script → **test-email** চালান। বর্তমান SMTP_USER অথবা TEST_EMAIL_TO-তে পরীক্ষার ইমেইল যাবে; Inbox ও Spam দেখুন। এটি শুধু SMTP পরীক্ষা—প্রতিটি ফর্মের পরীক্ষা নয়।
3. Contact, Get a Quote এবং Service & Warranty-তে আলাদা পরীক্ষার বার্তা দিন। Warranty/Service-এর আলাদা পছন্দ ও attachment থাকলে সেগুলোও পরীক্ষা করুন। Customer Inquiries-এ সংরক্ষিত বার্তা ও ইমেইল মিলিয়ে দেখুন।
4. Newsletter-এ নতুন ঠিকানা দিন; নিজস্ব গ্রাহক অ্যাকাউন্টে একটি review ও একটি return request দিন। সংশ্লিষ্ট Admin পাতা এবং মালিকের Inbox দেখুন। ইমেইল শুধু নতুন জমায়; অ্যাডমিনের status edit/delete থেকে নতুন মেইল পাঠানো হয় না।
5. নিজস্ব পরীক্ষার গ্রাহক ইমেইল দিয়ে নতুন অর্ডার দিন। Admin-এর আগের order notification এবং গ্রাহকের রসিদ দুটোই দেখুন; Confirm করলে invoice যায় কি না দেখুন। সফল অর্ডার আবার refresh করলে duplicate রসিদ যাওয়ার কথা নয়।
6. সাইন-আপের confirmation ও password recovery প্রযোজ্য থাকলে নিজেদের পরীক্ষার অ্যাকাউন্ট দিয়ে যাচাই করুন।
7. SMTP গ্রহণ করলে লগে `SMTP accepted`; পাঠানো না গেলে saved submission থাকে। গ্রহণ মানেই Inbox delivery নয়; Inbox/Spam থেকে নিশ্চিত করুন।

## যাচাইয়ের সীমা
এই ZIP আপনার cPanel-এ আপলোড করা হয়নি। এখান থেকে আপনার cPanel বা মেইলবক্সে প্রবেশাধিকার নেই; বাস্তব Inbox delivery যাচাই করা যায়নি। প্যাকেজের পরীক্ষার ফল `FINAL_CHECK_REPORT_BN.md`-তে দেখুন।