# cPanel v21 আপডেট

## কী যোগ হয়েছে
- শূন্য দাম বা Price on Request চালু থাকা পণ্যে Request Price ফর্ম; Add to Cart নেই।
- Admin → Request for Price-এ অনুরোধ ও পণ্য/পরিমাণ/ভেরিয়েশন দেখা ও স্ট্যাটাস বদলানো।
- সংরক্ষণের পরে SMTP দিয়ে মালিক ও গ্রাহকের আলাদা মেইল; সেট করা Telegram-এ অনুরোধ।
- গ্রাহকের মেইলে বড় কোম্পানি লোগো; পুনরায় চেষ্টা করলেও একই অনুরোধের মেইল দুবার নয়।
- সব দোকানের পাতায় মোবাইল/ট্যাবলেট শিপিং লেখা এবং View All Brands-এর পূর্ণ পাতায় যাতায়াত।
- নতুন ভেরিয়েশন তৈরির সময় একসঙ্গে দাম দেওয়া যায়; পুরোনো ভেরিয়েশনের দাম/ছবি বদলায় না।

## চালু সাইটে বসানো
1. আগে সাইটের ফাইল ও ডাটাবেসের নিজের গোপন ব্যাকআপ রাখুন।
2. Node.js application বন্ধ করে নতুন `app/server`, `app/public`, `app/sb`, `app/tools` এবং `app/server.js` দিয়ে পুরোনোগুলো বদলান। `app/server/node_modules` রাখুন—এটি প্যাকেজের অংশ।
3. **পুরোনো `.env`, `.runtime-secrets`, `uploads`, logs ও MySQL ডাটাবেস বদলাবেন না।** `uploads`-এ গোপন মেইল receipt-ও আছে; এগুলো মুছলে একই মেইল আবার যেতে পারে।
4. **চালু সাইটে `data.sql` বা initial schema চালাবেন না।** এই আপডেটে ডাটাবেস পরিবর্তন নেই।
5. cPanel-এ প্রয়োজন হলে Run NPM Install, তারপর application restart করুন।

## বসানোর পরে নিজের পরীক্ষা
- Home → View All Brands; Shop/Category/Product/Cart-এ শিপিং লেখা।
- একটি পণ্যে Price on Request চালু করে Save; Request Price ফর্মে সঠিক পণ্য ও পরিমাণ দেখুন।
- ফর্ম পাঠিয়ে Admin → Request for Price-এ রেকর্ড দেখুন।
- অফিসিয়াল inbox, গ্রাহকের inbox ও সেট করা Telegram-এ ফল দেখুন; একই ফর্ম আবার পাঠালে duplicate মেইল আসে না।
- প্রাইসযুক্ত পণ্য/ভেরিয়েশন আগের মতো কার্ট ও checkout-এ যায়।
- লগে accepted মানে SMTP গ্রহণ করেছে; বাস্তব inbox/Spam পরীক্ষা ছাড়া পৌঁছেছে বলা যাবে না।

## ইমেইল
Admin → Notification Settings-এ নিজের SMTP এবং Contact & Communication-এ অফিসিয়াল ইমেইল থাকতে হবে। মালিকের contact alerts বন্ধ থাকলে মালিকের কপি বন্ধ থাকে, গ্রাহকের confirmation থাকে। Telegram সেটিংসের বিদ্যমান on/off মানা হয়। Lovable preview-তে যাচাইকৃত sender domain নেই, তাই preview থেকে SMTP ইমেইল যায় না; preview-তে অনুরোধ সংরক্ষণ হয়।

## নিরাপদ প্যাকেজ
প্যাকেজের data.sql-এ শুধু পণ্য, ক্যাটাগরি, ব্র্যান্ড ও প্রকাশ্য সেটিংস আছে; গ্রাহক, অর্ডার, পাসওয়ার্ড বা গোপন notification settings নেই।