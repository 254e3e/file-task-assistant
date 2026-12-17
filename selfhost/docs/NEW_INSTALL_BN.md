# Captain Marine UAE — নতুন, স্বতন্ত্র ইনস্টলেশন (v59)

এই সম্পূর্ণ প্যাকেজের জন্য আগের অ্যাপ ফোল্ডার বা পুরোনো ফাইলের দরকার নেই। আগের দোকান ও তার তথ্য মুছবেন না: নতুন অ্যাপ ফোল্ডার এবং নতুন, খালি MySQL/MariaDB ডাটাবেস ব্যবহার করুন।

প্যাকেজে আছে সম্পূর্ণ প্রস্তুত ওয়েবসাইট ও অ্যাডমিন, সার্ভার, নিজস্ব তথ্য/সাইন-ইন ব্যবস্থা, পণ্যের ছবি, ব্র্যান্ডের লোগো, ফন্ট, সম্পূর্ণ সোর্স, টেবিল তৈরির SQL এবং ক্যাটালগের SQL। **কাস্টমারের অ্যাকাউন্ট, পাসওয়ার্ড, অর্ডার, ব্যক্তিগত বার্তা ও আগের অ্যাডমিন এখানে নেই।** নতুন ইনস্টলেশন নতুন ক্যাটালগ দোকান; পুরোনো কাস্টমার/অর্ডার এতে স্থানান্তরিত হয় না।

## ১. নতুন ডাটাবেস
cPanel → MySQL Databases-এ নতুন ডাটাবেস ও ইউজার বানিয়ে সেই ডাটাবেসে ALL PRIVILEGES দিন। নামের cPanel prefix-সহ পুরো নাম লিখে রাখুন। পুরোনো ডাটাবেস বেছে নেবেন না।

## ২. নতুন অ্যাপ ফোল্ডার
File Manager-এ public_html-এর বাইরে নতুন Application root বানান। ZIP Extract করে `captain-marine-cpanel/app/`-এর সব ফাইল, লুকানো ফাইলসহ, সেই root-এ রাখুন। মূল ZIP-টি public_html-এ রাখবেন না। অ্যাপের root-এ `app.cjs`, `server.js`, `package.json`, `.env.example`, `server/`, `public/`, `sb/`, `tools/`, `database/`, `uploads/` থাকবে।

## ৩. নিজের সেটিংস
`.env.example` কপি করে `.env` বানান। নিজের HTTPS domain-সহ `SITE_URL` এবং নতুন ডাটাবেসের `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` দিন। উদাহরণের পাসওয়ার্ডগুলি আসল নয়। `JWT_SECRET` ও `SERVICE_ROLE_KEY` ফাঁকা রাখলে অ্যাপ নিজের গোপন চাবি বানাবে। নিজের মেইলবক্সের SMTP সেটিংস দিন; OTP নিবন্ধন ও পুনরুদ্ধারে আসল মেইল পৌঁছানো জরুরি। কোনো ডেমো OTP এই প্যাকেজে চালু নেই। Telegram চাইলে নিজের সেটিংস দিন।

## ৪. ইনস্টল ও অ্যাডমিন
Setup Node.js App → Node.js 20 বা পরের সমর্থিত সংস্করণ, Production, নতুন root, Startup file `app.cjs`। Run NPM Install করুন (এটি package-lock অনুযায়ী server dependencies ইনস্টল করে; এটি আগের অ্যাপের dependency নয়)।

Run JS script → `install-database` চালান: সব টেবিল বানিয়ে খালি ডাটাবেসে সঙ্গে থাকা সম্পূর্ণ ক্যাটালগ বসাবে। বিকল্পভাবে কেবল নতুন খালি ডাটাবেসে `database/schema.sql` তারপর `database/data.sql` Import করা যায়। দুই পদ্ধতি একসঙ্গে দরকার নেই।

`.env`-এ নিজের `ADMIN_USERNAME` ও শক্ত `ADMIN_PASSWORD` দিয়ে Run JS script → `create-admin` চালান। সফল হলে ওই দুই লাইন মুছুন। Run JS script → `check` চালান; কোনো FIX থাকলে আগে সমাধান করুন। Restart করুন।

## ৫. Domain, HTTPS ও পরীক্ষা
Domain-এর সঠিক নতুন অ্যাপ binding, SSL ও HTTPS redirect নিশ্চিত করুন। LiteSpeed/Apache-র জন্য `deployment/`-এর নির্দেশনা দেখুন। `SITE_URL` নিজের ব্যবহৃত HTTPS origin-এর সঙ্গে মিলতে হবে।

হোম, Shop, ব্র্যান্ড, ক্যাটাগরি, পণ্য/গ্যালারি, কার্ট, Checkout ও /admin খুলুন। একটি নিজস্ব টেস্ট অর্ডার, Contact/Quote/Service request এবং একটি নতুন ইমেইলের OTP নিবন্ধন পরীক্ষা করুন। মালিক ও কাস্টমার মেইল, OTP expiry, Telegram (চালু করলে), ওয়াটারমার্ক ও ছবির ছোট সংস্করণ যাচাই করে তারপর আসল দর্শক আনুন।

## সীমা
স্থানীয় প্যাকেজ পরীক্ষা আপনার hosting-এর SSL, Passenger/LiteSpeed settings, SMTP delivery বা প্রকৃত দর্শকের গতির বিকল্প নয়। রিপোর্টে যাচাই করা ও না-করা বিষয় আলাদা আছে। এই নতুন ইনস্টলেশন কোনো পুরোনো customer/order export অন্তর্ভুক্ত করে না।
