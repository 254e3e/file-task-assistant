# অ্যাডমিন নিরাপত্তা: প্রিভিউ ও cPanel যাচাই

## কী বদলেছে
Admin → System & access → Device Access-এ Admin Device Access Protection সুইচ আছে। ডিফল্ট ON; OFF করলে শুধু ডিভাইস অনুমোদন বাদ যায়, username/password ও অনুমতি লাগে। ON করলে পুরোনো অনুমোদনের নিয়ম ফেরে। আগের ডিভাইস, pending request, IP ও ইতিহাস মোছা হয় না। শুধু Super Admin এটি বদলাতে পারেন; পরিবর্তনের আগের/পরের মান ও পরিচয় activity-তে থাকে।

Admin Login-এর Forgot Username / Password? লিংক থেকে পৃথক Change Username এবং Reset Password আছে। শুধু প্রধান Super Admin-এর জন্য Contact-এর অফিসিয়াল ইমেইল ব্যবহার হয় (না থাকলে ADMIN_EMAIL)। একাধিক সক্রিয় Super Admin থাকলে ভুল অ্যাকাউন্ট বেছে না নিয়ে পুনরুদ্ধার বন্ধ থাকে। দর্শকের দেওয়া ইমেইলে কখনো কোড পাঠায় না।

## OTP নিরাপত্তা
৬ অঙ্কের crypto-generated OTP; ৫ মিনিট মেয়াদ, ৬০ সেকেন্ড resend বিরতি, সর্বোচ্চ ৫ ভুল চেষ্টা। শুধু HMAC রাখা হয়, আসল কোড শুধু বিদ্যমান SMTP দিয়ে পাঠানো হয়। API-তে কোড/hash নেই। অপারেশন, অ্যাকাউন্ট ও httpOnly recovery cookie-র সঙ্গে বাঁধা। নতুন OTP আগেরটি বাতিল করে। সঠিক যাচাই কোডটি সঙ্গে সঙ্গে মুছে দেয়, স্বল্পমেয়াদি verified grant দিয়ে নতুন credential নেওয়া হয়। সফল save grant-ও বাতিল করে; স্বয়ংক্রিয় লগইন হয় না।

পাসওয়ার্ড bcrypt দিয়ে হ্যাশ হয়; credential save ও refresh token বাতিল একই MySQL transaction-এ। অ্যাডমিন access token ও refresh-এর পুরোনো grace path-ও live session পরীক্ষা করে। গ্রাহকের OTP বা customer session-এর নিয়ম বদলানো হয়নি। আপনার পছন্দ অনুযায়ী নতুন IP/site-wide request limit যোগ হয়নি; OTP-র নিজস্ব বিরতি ও চেষ্টা-সীমা আছে।

## প্রিভিউ
/admin-recovery: স্পষ্ট Preview-only demonstration; demo 246810। আসল ইমেইল পাঠায় না, credential বদলায় না। development flag এবং আসল request host দুটো যাচাই হয়। cPanel source preparation পুরো preview module ও activation branch সরায়; ভুল হলে থামে। এটি পরীক্ষিত, কিন্তু চূড়ান্ত ZIP এখনও তৈরি হয়নি।

## যা সত্যিই পরীক্ষা হয়েছে
- 409 app tests পাস।
- 29 Node tests পাস: admin OTP expiry/cooldown/attempts/replay/session/operation binding/format/duplicate rollback; session revocation decision; unchanged customer registration tests; production preview-module isolation।
- Chromium: ভুল OTP, resend disabled, username/password forms, mismatch, success, Back to Login। এগুলি preview simulation।
- অস্থায়ী পরীক্ষার Super Admin: ON→OFF, reload-এ OFF থাকা, আবার ON; unsigned visitor সুইচ দেখেন না। পরে পরীক্ষার অনুমতি/config সরানো হয়েছে।
- build-errors: build OK।

## যা এখনও যাচাই হয়নি
আসল cPanel MySQL-এ credential পরিবর্তন, SMTP ইমেইল পৌঁছানো, নতুন/পুরোনো password দিয়ে login, পুরোনো বাস্তব browser session বাতিল ও server restart-এর পর persistence পরীক্ষা হয়নি। unit test বা preview simulation এগুলির প্রমাণ নয়।

## cPanel স্থাপনের সময়
এই admin কাজের জন্য নতুন table দরকার নেই; বিদ্যমান catalog_items private rows ব্যবহার হয়। আপনার .env, uploads, database ও customers/orders অক্ষত রেখে আগের update পদ্ধতি ব্যবহার করবেন। data.sql পুনরায় চালাবেন না। বিদ্যমান SMTP এবং Contact email ঠিক আছে কি না যাচাই করবেন। Node app restart-এর পরে পৃথক পরীক্ষার অ্যাডমিন দিয়ে ON/OFF ও email recovery যাচাই করবেন। আসল মালিকের credentials implementation-এর সময় reset করা হয়নি।

চূড়ান্ত cPanel ZIP শুধু মালিকের প্রিভিউ অনুমোদনের পরে তৈরি হবে। production নিজের Node.js/MySQL/SMTP-তেই চলবে; admin OTP production কোনো Lovable Cloud service ব্যবহার করে না।
