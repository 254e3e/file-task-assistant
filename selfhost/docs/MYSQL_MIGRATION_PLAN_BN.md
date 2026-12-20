# একবারের MySQL মাইগ্রেশন পরিকল্পনা

## যাচাই করা বর্তমান ব্যবস্থা
- নিজস্ব Node.js backend, MySQL-এর ২৬টি বিদ্যমান টেবিল; কোনো PHP প্রয়োজন নেই।
- `catalog_items`-এ পণ্য/ক্যাটাগরি/ব্র্যান্ড/সেটিংস JSON; আলাদা inventory, orders, addresses, accounts, reviews, notification ও storage metadata টেবিল আছে।
- `src/legacy/db.json` প্রারম্ভিক fallback: ৪৫ demo product, ১০ demo brand, ২২০ category, ৬ settings। Live overrides জয়ী হয়; demo পণ্য/ব্র্যান্ড আলাদা নতুন ব্যবসায়িক রেকর্ড হিসেবে আমদানি করা হবে না। প্রয়োজনীয় category/settings fallback রাখা হবে।
- v60 catalog-only snapshot: ৭২৮ product, ২১২ brand, ২২০ category, ১৩ settings, ২ stock row, ১,৬৭৯ storage metadata row। ব্যক্তিগত গ্রাহক/অর্ডার/পাসওয়ার্ড এই বিতরণযোগ্য snapshot-এ নেই।
- নিজস্ব হোস্টের বাস্তব ডেটাবেসের schema/records এখানে দেওয়া হয়নি; সেটি পরীক্ষা না করে ব্যবসায়িক ডেটা সম্পূর্ণ স্থানান্তরের দাবি করা যাবে না।

## কাজের ক্রম
1. বর্তমান ডেটাবেস, মিডিয়া, .env, .runtime-secrets এবং আগের code release ব্যক্তিগতভাবে backup; production-এ writes বন্ধ। Backup নতুন আলাদা database-এ restore করে যাচাই।
2. একই ২৬ টেবিলের কাঠামো ব্যবহার। নতুন খালি staging database-এ প্রথম catalog snapshot আমদানি; existing database-এ এই command কোনো row overwrite করবে না।
3. Streaming SQL import একটি transaction-এ; failure-এ rollback; source hash ও table counts যাচাই। একসঙ্গে দুটি migration আটকাতে MySQL lock।
4. মিডিয়া manifest-এর প্রতিটি ফাইল SHA-256 দিয়ে যাচাই করে private persistent root-এ copy; existing ভিন্ন bytes হলে থামা; মূল কপি মুছবে না। Uploads ও CDN মূল URLs একই থাকবে।
5. Imported table counts এবং registered storage files আলাদা verification; এরপর storefront/admin/cart/checkout পরীক্ষা।
6. সফল independently verified installation-এর পরে lightweight code update; media/DB/.env/secrets এবং required fallback untouched।
7. Owner backup পাওয়ার পরে private records ও সব storage buckets আলাদাভাবে যাচাই/restore; public ZIP-এ password hashes বা customer records মেশানো হবে না।

## সীমা
কার্যকর app-এর fallback/archived browser bundle এখনই বাদ দেওয়া হবে না। Database backup আর media backup ছাড়া existing cPanel-এর শূন্য-ক্ষতি migration নিশ্চিত করা যায় না।
