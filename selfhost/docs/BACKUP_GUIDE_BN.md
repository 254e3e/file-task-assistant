# ব্যাকআপ ও পুনরুদ্ধার গাইড

## কী কী ব্যাকআপ রাখবেন
1. **ডাটাবেস** — সব অর্ডার, গ্রাহক, পণ্য, সেটিংস।
2. **`captainmarine-app/uploads/`** — অ্যাডমিনের আপলোড করা সব ছবি।
3. **`captainmarine-app/.env` ও `.runtime-secrets`** — গোপন সেটিংস (এগুলো হারালে সবাইকে আবার লগইন করতে হবে)।

## স্বয়ংক্রিয় দৈনিক ডাটাবেস ব্যাকআপ (cPanel Cron Jobs)
1. হোম ফোল্ডারে `backups` নামে ফোল্ডার বানান (public_html-এর **বাইরে**)।
2. হোম ফোল্ডারে `.my.cnf` ফাইল বানিয়ে লিখুন (পারমিশন 600):
   ```
   [mysqldump]
   user=cpanelইউজার_cmapp
   password="ডাটাবেস-পাসওয়ার্ড"
   ```
3. cPanel → **Cron Jobs** → Common Settings: **Once Per Day** → Command:
   ```
   mysqldump --single-transaction cpanelইউজার_captain | gzip > $HOME/backups/db-$(date +\%F).sql.gz; find $HOME/backups -name 'db-*.sql.gz' -mtime +14 -delete
   ```
   এতে প্রতিদিন একটি ব্যাকআপ হবে আর ১৪ দিনের পুরোনোগুলো মুছে যাবে।
4. মাসে অন্তত একবার একটি ব্যাকআপ নিজের কম্পিউটারে নামিয়ে রাখুন।

## হাতে ব্যাকআপ
- cPanel → **Backup** → "Download a MySQL Database Backup" → ডাটাবেস নাম ক্লিক।
- File Manager → `uploads` ডান-ক্লিক → **Compress** → ZIP নামিয়ে নিন।
- অ্যাডমিন প্যানেল → **Backup & Restore** → শুধু পণ্যের ব্যাকআপ ZIP (`PRODUCT_BACKUP_GUIDE_BN.md` দেখুন)।

## পুনরুদ্ধার
1. প্রথমে বর্তমান অবস্থার একটি ব্যাকআপ নিন।
2. phpMyAdmin → ডাটাবেস → সব টেবিল টিক দিয়ে **Drop** (শুধু পুরো পুনরুদ্ধারের সময়) → **Import** → `.sql.gz` ফাইল।
3. `uploads/` ZIP আপলোড করে একই জায়গায় Extract করুন।
4. Setup Node.js App → **Restart** → ওয়েবসাইট আর অ্যাডমিন পরীক্ষা করুন।

> ব্যাকআপ ফাইলে গ্রাহকের তথ্য থাকে: কখনো public_html-এ রাখবেন না, কাউকে পাঠাবেন না।
