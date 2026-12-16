# ইমেইল OTP চালু করার ডেটাবেস পরিবর্তন

এই migration শুধু `auth_email_otps` নামে একটি নতুন সারণি যোগ করে। এটি বিদ্যমান গ্রাহক, পাসওয়ার্ড, প্রোফাইল বা অর্ডার পরিবর্তন/মোছে না।

## cPanel-এ বিদ্যমান সাইট আপডেট

1. আগে cPanel-এর নিয়মিত MySQL backup নিন।
2. phpMyAdmin-এ **সঠিক live database** নির্বাচন করে `database/migrations/20261216_customer_email_otp.sql` ফাইলটি Import করুন।
3. অ্যাপের বিদ্যমান `.env`-এ SMTP host, port, username, password এবং sender আগে থেকেই ঠিক আছে কি না যাচাই করুন; কোনো নতুন ইমেইল সেবা লাগে না।
4. cPanel Node.js app Restart করুন।
5. নতুন গ্রাহকের জন্য নিবন্ধন → ইমেইল কোড → যাচাই পরীক্ষা করুন। পুরোনো verified account ও order data অক্ষত থাকবে।

এই migration একাধিকবার চালানো নিরাপদ (`CREATE TABLE IF NOT EXISTS`)। Live database-এ `database/data.sql` চালাবেন না।