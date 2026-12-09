# Captain Marine — সম্পূর্ণ সংশোধিত সোর্স v22

## পরিবর্তন
- অফিসিয়াল Captain Marine লোগো থেকে ১৬–৬৪px ICO, ৬৪px PNG, Apple Touch Icon এবং ১৯২/৫১২px application icon তৈরি হয়েছে। পুরোনো default ICO প্রতিস্থাপিত হয়েছে। Public ও Admin একই আইকন ব্যবহার করে।
- Shop এবং পণ্যের তালিকায় compact Brands dropdown, search, multiple selection এবং নির্বাচিত ব্র্যান্ড সরানোর ব্যবস্থা আছে। পণ্য দেখে ফিরে এলে নির্বাচন পুনরুদ্ধার হয়।
- Category ancestor counts এবং brand totals একবার গণনা হয়; বারবার পুরো পণ্যতালিকা ঘেঁটে গণনা হয় না। প্রথম filter data document থেকে নেওয়া হয়। পুরোনো visibility guard-এর কারণে পুরো sidebar অদৃশ্য থাকার ত্রুটি সরানো হয়েছে।
- Request Price বোতামে উন্নত spacing, border, রঙ ও keyboard focus; ফর্ম ও সংরক্ষণের ব্যবস্থা অপরিবর্তিত।
- পাতার transition থেকে content translation, blur, বড় spinner এবং অতিরিক্ত scroll reset সরানো হয়েছে।
- বিদ্যমান URL ও পণ্যের SEO লেখা অক্ষত রাখা হয়েছে। Public page head hydration-এর পরে পুরোনো শিরোনামে ফিরে যায় না; legacy “Genuine Marine” site suffix Captain Marine হয়েছে।
- Hidden পণ্য sitemap থেকে বাদ; request-price পণ্যে zero-priced Offer নেই; pagination input যাচাই, official-logo business schema ও Twitter metadata যোগ হয়েছে।

## পরীক্ষার ফল
- ৩০৩টি app test, ৬টি category/brand test ও ২৯টি cPanel mail test পাস।
- ১৭ ধরনের public/admin পাতা × ৩ আকার = ৫১টি পরীক্ষা: horizontal overflow নেই।
- ৩৯০/৭৬৮/১২৮০px-এ Request Price popup, Brands search, selection/removal পরীক্ষা হয়েছে।
- Shop → product → Back-এ Sierra নির্বাচন ও ৪টি matching product পুনরুদ্ধার হয়েছে।
- Sitemap-এ ৮৯৭টি public URL; robots Googlebot-কে block করে না; পরিদর্শিত public পাতায় একটি করে canonical।
- নতুন price request জমা দিয়ে বাস্তব owner email/Telegram পাঠানো হয়নি; সংরক্ষণ ব্যবস্থা এই পরিবর্তনে বদলানো হয়নি এবং তার tests পাস।

## যেগুলো এখনও নিশ্চিত নয়
- Archived storefront-এর server HTML এবং browser rendering-এর পুরোনো React #418 hydration সতর্কবার্তা এখনও আছে। এটি লুকানো হয়নি। তাই এই ZIP-কে সম্পূর্ণ warning-free production certification বলা হচ্ছে না।
- Lovable-hosted “Edit with Lovable” badge বন্ধ করার অনুরোধ বর্তমান plan/permission-এর কারণে অনুমোদিত হয়নি। নিজের cPanel-এর package-এ এ ধরনের hosting badge নেই।
- Google-এর পুরোনো favicon এই সোর্স পরিবর্তন করলেই live হয় না: নিজের server-এ পরিবর্তিত code deploy করে Google-এর পরবর্তী crawl অপেক্ষা করতে হবে। Google Search Console-এ পুনরায় crawl অনুরোধ করা যায়; র‌্যাঙ্ক বৃদ্ধির নিশ্চয়তা নেই।
- Live cPanel, MySQL, বাস্তব SMTP/Telegram এবং Google indexing/ranking এই পরীক্ষায় যাচাই হয়নি।

## ZIP ব্যবহার
- এটি **সম্পূর্ণ development source**, prebuilt cPanel installer নয়। `src`, `public`, configuration, tests, `selfhost` tools এবং existing project structure আছে।
- Dependencies ও generated build output বাদ দেওয়া হয়েছে; `bun install` করে dependencies পুনরায় নিন।
- `.env`, private credentials, customer/order/account exports এবং repository metadata নেই। পরিবেশের সেটিংস আপনার বিদ্যমান project থেকে নিন; private keys source-এ লিখবেন না।
- `catalog-snapshot`-এ পূর্ববর্তী v21-এর catalog-only snapshot ও catalog ছবির কপি আছে। এই কাজে পণ্যের তথ্য বদলানো হয়নি। এটি backup/reference; চলমান দোকানের database-এ অন্ধভাবে import করবেন না।
- cPanel build-এর জন্য existing `selfhost/build.mjs` এবং deployment নির্দেশনা অনুসরণ করুন। Live database বা uploads মুছবেন না।

## SEO গবেষণা
Semrush UAE data: “marine equipment dubai” ১০ search/month, “boat accessories dubai” ২০ search/month; এই সংখ্যা সীমিত evidence, ranking guarantee নয়। প্রথম term-এর SERP report পাওয়া যায়নি।
বর্তমান search-result pages-এর category-oriented বিষয়: engines, navigation, electrical parts, pumps, hardware এবং safety। Captain Marine-এর বাস্তব catalog-এ এগুলো আছে; নতুন অপ্রমাণিত specifications বা distributor claims যোগ করা হয়নি।
উদাহরণ: https://highseasmarineuae.com/shop/ এবং https://seaonemarine2020.com/ ।