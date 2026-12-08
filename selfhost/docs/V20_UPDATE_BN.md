# Captain Marine — v20 আপডেট (চালু থাকা cPanel সাইটে)

## নতুন যা আছে
1. **পণ্যের সরাসরি লিংক:** Admin → Products → Add/Edit-এ Save করার পর একই পেজে থাকবেন; শিরোনামের নিচে পণ্যের আসল পাবলিক লিংক ও "Copy link" বোতাম দেখাবে। Save ব্যর্থ হলে কোনো লিংক দেখায় না।
2. **স্টক সংখ্যা:** "Pricing & stock" অংশে "Track stock quantity" চালু করে Available quantity ও Low stock alert দিন। ০ হলে পণ্য Out of stock হয় এবং অর্ডার নেওয়া যায় না। বেশি পরিমাণ অর্ডার করলে চেকআউটে "Insufficient stock: only N … available" দেখায়। Variation-এর স্টক আগের মতো প্রতিটি variation-এ আলাদা।

## নিরাপত্তা
সার্ভার ও ডাটাবেস দুই স্তরে স্টক যাচাই হয়; একসাথে অনেক অর্ডারেও স্টকের বেশি বিক্রি হয় না (row lock)। Cancel করলে স্টক একবারই ফেরত আসে।

## আপডেট করার ধাপ (ডাটাবেস বদল লাগে না)
1. cPanel → Setup Node.js App → অ্যাপ **Stop** করুন।
2. File Manager-এ বর্তমান অ্যাপ ফোল্ডারের ব্যাকআপ নিন।
3. ZIP-এর `captain-marine-cpanel/app/` থেকে শুধু `server/`, `public/`, `package.json` ও `tools/` বদলান। **`.env`, `uploads/`, `.runtime-secrets` ও ডাটাবেস ছোঁবেন না।** `database/data.sql` চালাবেন না — এটি শুধু নতুন ইনস্টলের জন্য।
4. "Run NPM Install" → **Start/Restart**।
5. Admin-এ একটি পণ্য Save করে লিংক দেখুন, এবং একটি পণ্যে স্টক ২ রেখে ৩টি অর্ডারের চেষ্টা করে দেখুন যে আটকে যায়।

Environment variables আগের মতোই (`configuration/.env.example` দেখুন); নতুন কোনো variable নেই।
