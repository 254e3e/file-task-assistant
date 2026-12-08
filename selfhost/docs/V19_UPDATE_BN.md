# cPanel v19 — বর্তমান সাইট আপডেট

ব্র্যান্ডের ছবি, ছবি না পেলে পৃষ্ঠার কাঁপুনি এবং কার্টের ভুল অপেক্ষার লেখা সংশোধিত।

## আগে ব্যাকআপ
বর্তমান সাইটের পুরো ফোল্ডার ও MySQL ডেটাবেসের ব্যাকআপ নিন।

## চালু সাইটের জন্য
1. Node.js application সাময়িক থামান।
2. ZIP-এর `app/server/`, `app/public/`, `app/sb/`, `app/tools/`, `app/server.js`, `app/app.cjs`, `app/package.json`, `app/package-lock.json` দিয়ে পুরোনো একই ফাইলগুলো বদলান। `server/node_modules` অবশ্যই রাখুন।
3. **নিজের `.env`, `.runtime-secrets`, `uploads/`, logs এবং ডেটাবেস বদলাবেন না। `data.sql` ইমপোর্ট করবেন না।** এতে অর্ডার, গ্রাহক, স্টক, সেটিংস ও নতুন ছবি অক্ষত থাকে।
4. Run NPM Install করুন, application Restart করুন। ব্রাউজারে Ctrl+Shift+R চাপুন।
5. Homepage ও Brands-এ লোগো, পণ্যে লোগো/স্থির বিবরণ, option নির্বাচন করে Add to Cart, Checkout পরীক্ষা করুন।

## কার্টে পুরোনো পণ্য থাকলে
“Remove unavailable products to checkout” দেখালে “Currently unavailable” পণ্যগুলো Remove করুন। বাকি বৈধ পণ্য নিয়ে Checkout করা যাবে। অনুপলব্ধ পণ্যের জন্য নিরাপত্তা/স্টক পরীক্ষা বন্ধ করা হয়নি।

## নতুন ইনস্টল
মূল ইনস্টল গাইড অনুসরণ করুন; কেবল নতুন/খালি ডেটাবেসেই schema.sql ও data.sql ব্যবহার করুন। প্যাকেজের uploads ছবিগুলো নতুন ইনস্টলে কপি করুন।

এই প্যাকেজ বর্তমান cPanel-এ নিজে থেকে আপডেট হয় না; উপরের ফাইলগুলো আপলোড করতে হবে। বাস্তব অর্ডার, MySQL, SMTP ও Telegram নিজের হোস্টিংয়ে পরীক্ষা করুন।