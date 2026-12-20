# v61 মাইগ্রেশন যাচাই প্রতিবেদন

## কী সত্যিই যাচাই হয়েছে
v60-এর উপলব্ধ catalog-only snapshot নতুন MariaDB 11.4.13 database-এ আমদানি হয়েছে। Owner-এর actual cPanel database বা private backup এখানে নেই; পুরো customer/order/admin history স্থানান্তরের দাবি নয়। Live Cloud data-এর public counts snapshot-এর সঙ্গে মিলে: ৭২৮ product, ২১২ brand, ২২০ category, ১৩ settings।

| রেকর্ড | মূল snapshot | আমদানির পরে |
|---|---:|---:|
| products | 728 | 728 |
| brands | 212 | 212 |
| categories | 220 | 220 |
| site_settings | 13 | 13 |
| inventory_levels | 2 | 2 |
| storage_objects | 1,679 | 1,679 |
| catalog_items মোট | 1,173 | 1,173 |
| মোট imported rows | 2,854 | 2,854 |

Product rows-এর ৫১টিতে আগে থেকেই deletion marker আছে; ৭২৮ বলতে stored records, সবগুলো sellable active product নয়। মাইগ্রেশনে এই marker বদলানো হয়নি। Original IDs, catalog JSON fields ও সম্পর্ক এবং stock/storage rows backup restore-এর পরে আগের SQL import-এর সঙ্গে deep comparison-এ identical।

## মিডিয়া
- Full payload: **13,562 files** = uploads 12,859 + CDN images/fonts 703; 13,558 image-file entries। মূল bytes মোট 661,704,865। Media variants-কে unique original product images বলা হয়নি।
- Catalog uploads: 1,679 originals/registered files + 1,597 existing wm copies + 9,582 sz variants; README আলাদা।
- Live storage metadata public count 3,308; তার মধ্যে wm 1,617। Snapshot-এ originals-এর 1,679 registered metadata; wm/resize runtime-derived filesও full media-তে রাখা হয়েছে। Metadata rows ও physical variant files একই সংখ্যা হবে না।
- প্রতিটি file size/SHA-256 source→persistent copy→independent clean verification পাস। Zero original file deletion। Runtime watermark কাজ copies বদলাতে পারে, তাই server চালু করার আগে baseline verification করুন।
- পূর্বের v60 package-এর কোনো file full staging থেকে বাদ নেই। Hosted CDN bytes পুনরায় optimize না করে রাখা হয়েছে; current source-এ unavailable pre-optimization original উদ্ধার করার দাবি নয়।

## Tests
- 437 app tests (75 files), 66 backend tests, 11 packaging/migration tests পাস। Preview build OK।
- নতুন MySQL import success; repeat run populated database দেখে nonzero exit, rows unchanged।
- Deliberate duplicate insert শেষে ব্যর্থ হলে transaction rollback: catalog/storage/stock total 0। Newly created empty tables থাকে; DDL rollback দাবি নয়।
- Full mysqldump private backup + separate `cm_restore` database restore; counts/fields identical।
- Media conflict, damaged source, traversal, public backup destination ও ancestor symlink tests পাস।
- 897 sitemap URL HTTP 200 ও title; প্রধান storefront pages, 40 admin URL variants (একই /admin slash variantসহ), login, product brand 204 options including No brand, Universal search/selection, Rule Added Products 27→26 explicit saved reassignment পাস। Brand ছাড়া product JSON fields অপরিবর্তিত।
- Product → Add to Cart → Checkout Billing Details browser-এ পাস। Guest order server-priced save, duplicate 409, invalid UAE delivery 409, anonymous private order read protected।
- Customer registration creates pending OTP account, no session/code exposed; unverified login rejected। Actual SMTP OTP receipt/verified-customer sign-in not exercised।
- Code-only runtime (data.sql/uploads/CDN payload removed) reads MySQL product and persistent image in browser। Persistent CDN original URLs and legacy aliases exact hash; traversal returns 404।

## নকশা ও runtime limits
No storefront/admin source change; self-host infrastructure/tools only। Existing React hydration #418 warning remains on imported pages; not a new design change, not claimed fixed। Early local admin watermark processing produced transient MySQL deadlocks; admin tests were isolated from automatic watermark work. Real cPanel watermark workload needs verification; no claim of every integration working.

## যে তথ্য এখানে নেই
Actual cPanel 26-table contents, private customer/order/password/admin backup, private media buckets, older unavailable historical exports। Public initial ZIP deliberately does not contain customer/account secrets। Owner must privately back up and verify these separately before production cutover। Missing-brand source assignments remain unresolved; source blocked earlier।

## গ্রহণযোগ্যতার সীমা
Packages are deployment candidates, **not a certification of the owner's production environment**। HTTPS/Passenger proxy, SMTP delivery/OTP, Telegram, existing private business records and real visitor speed must be checked on staging/owner hosting. Keep originals, production database/media and prior release until independently accepted.

## একই পরিবেশে লোডিং তুলনা
একই MariaDB, 100ms network latency, 200 KB/s download, 4× CPU, প্রতিটি page/version-এ ৩টি fresh-browser run-এর median first-contentful-paint। পুরোনো v60 বনাম নতুন v61:

| পৃষ্ঠা | v60 (ms) | v61 (ms) |
|---|---:|---:|
| Home | 4036 | 3948 |
| Shop | 4016 | 3964 |
| Brands | 3088 | 3056 |
| Product | 3164 | 3128 |
| About | 3152 | 3160 |

পরীক্ষায় উল্লেখযোগ্য slowdown দেখা যায়নি; About-এ 8ms পার্থক্য। এটি ৩-run local lab, guarantee বা real visitor measurement নয়। Source UI unchanged। Lightweight runtime-এ admin login/brand search এবং product image browser-এ পাস।
