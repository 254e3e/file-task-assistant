# Captain Marine — সংশোধিত সোর্স v23

## এই সংস্করণে
- Brands এবং Categories-এ একই ডিজাইনের compact dropdown: প্রতীক, সংখ্যা, search, নির্বাচন সরানোর chip এবং keyboard Escape। Categories-এ parent/child expansion ও নির্বাচন আলাদা; parent নির্বাচন তার descendant পণ্যও দেখায়।
- Request Price ফর্মে পণ্যের ছবি, ব্র্যান্ড ও নামের পৃথক summary; পরিচ্ছন্ন field layout এবং mobile-এ এক কলাম। জমার পরে check mark, পণ্যের নাম, reference এবং Continue browsing-সহ ধন্যবাদ বার্তা।
- View All Brands document-এর ব্র্যান্ড ও counts ব্যবহার করে: অতিরিক্ত brand/product requests বাদ। Logo trimming idle-এ হয়। দ্রুত data আসার পরে archived router-এর 404 race ঠিক করা হয়েছে; entry load-এর পরে public URL ফিরে আসে।
- Shop-এর initial dropdown-এর জন্য জায়গা রাখা হয়; আগের দীর্ঘ category-list flash বাদ।

## যাচাই
- ৩০৩ app test ও ৬ category/brand test পাস; preview build OK।
- ৩৯০/৬৩৫/৭৬৮/১২৮০px-এ search, category নির্বাচন/expansion, Sierra নির্বাচন (৪ পণ্য), removal, form image এবং overflow পরীক্ষা হয়েছে।
- Shop → product → Back-এ Lighting নির্বাচন ফিরে আসে।
- View All Brands-এ ১২৬টি tile দেখা যায়; preview পরীক্ষায় প্রায় ১.০৭–১.৫৪ সেকেন্ড। বাস্তব hosting/network-এ সময় আলাদা হবে। Brand/count-এর অতিরিক্ত requests হয়নি।
- বাস্তব test request জমা, সংরক্ষণ read-back, ধন্যবাদ বার্তা ও Continue browsing যাচাই হয়েছে। শুধু সেই test request পরে মুছে দেওয়া হয়েছে। বাস্তব owner/customer email বা Telegram পৌঁছানো যাচাই হয়নি।

## ব্যবহার ও সীমাবদ্ধতা
- এটি সম্পূর্ণ development source ZIP; prebuilt cPanel installer নয়। Dependencies ও generated build output নেই। Existing selfhost/build.mjs এবং deployment guide অনুসরণ করুন।
- .env, customer/order/account exports, repository metadata এবং selfhost/imports নেই। catalog-snapshot-এ আগের v21-এর catalog-only reference ও ১,৬৪৯ ছবির কপি আছে; এই কাজে catalog data বদলানো হয়নি।
- Live database বা uploads মুছবেন না; catalog snapshot অন্ধভাবে live database-এ import করবেন না।
- পুরোনো archived React #418 warning এখনও আছে; এই পরিবর্তনে তা লুকানো হয়নি। cPanel install, MySQL, বাস্তব SMTP/Telegram এবং Google favicon/indexing যাচাই বাকি। আগের v22-এর SEO/favicon কাজ অন্তর্ভুক্ত।
