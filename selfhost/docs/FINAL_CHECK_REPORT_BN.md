# চূড়ান্ত পরীক্ষার ফল — cPanel v7

পরীক্ষার তারিখ: ২২ নভেম্বর ২০২৬। মালিকের চালু সাইট বা আসল ডাটাবেসে কোনো পরীক্ষা/পণ্য মুছে ফেলা হয়নি। নতুন প্যাকেজের আলাদা Node.js + MySQL দোকানে পরীক্ষা হয়েছে।

## পণ্য ব্যাকআপ ও পুনরুদ্ধার
- অ্যাডমিনের Username/Password দিয়ে ঢুকে Export থেকে আসল ZIP ডাউনলোড করা হয়েছে এবং Import-এ সেই ফাইল ব্যবহার হয়েছে।
- ব্যাকআপে ৪৫ পণ্য, ১০ brand এবং ২২টি পৃথক ব্যবহৃত ছবি; ছবির missing warning শূন্য।
- ১০টি পণ্য সরিয়ে ও একটি বাড়তি পণ্য যোগ করে Replace পরীক্ষা: ৪৫ পণ্য ফিরে এসেছে, বাড়তি পণ্য দোকান থেকে সরেছে।
- পরে **সব ৪৫টি পণ্য সরানো অবস্থায়** একই ডাউনলোড করা ZIP থেকে সফলভাবে ফিরেছে।
- সব পণ্যের ID, category, SKU ও price সরাসরি মিলেছে। ৪৫টি stock row-এর quantity ১৭ ও threshold ২—ব্যাকআপের পরীক্ষার মান—সঠিকভাবে ফিরেছে।
- ১৫৬টি category/subcategory অপরিবর্তিত; পরীক্ষার অর্ডার ও ব্যবহারকারী অক্ষত। Shop-এ দেখা ২৪টির ২৪টি product image লোড হয়েছে।
- নতুন নিরাপত্তা: category অনুপস্থিত থাকলে Replace থামে; ছবি upload ব্যর্থ হলে product write শুরু হয় না; খালি backup দিয়ে Replace বন্ধ; পণ্য উপস্থিতি ও stock save-এর পর পুরোনো বাড়তি পণ্য সরানো হয়।
- বড় catalog-এর inventory export-এ paging যোগ হয়েছে; ১০০১ পণ্যের stock পরীক্ষায় শেষ stock-ও অন্তর্ভুক্ত।
- স্থায়ী ডাটাবেস DELETE নয়: bundled পুরোনো পণ্য ফিরে আসা ও পুরোনো order reference নষ্ট হওয়া এড়াতে অতিরিক্ত পণ্য soft-remove হয়।

## ফর্ম ও ইমেইল
আসল SMTP transport ব্যবহার করে **আলাদা স্থানীয় পরীক্ষার SMTP receiver**-এ বার্তা গ্রহণ হয়েছে; এটি info@captainmarineuae.com-এর আসল Inbox নয়। পরীক্ষায় মোট ২৩টি বার্তা ধরা হয়েছে (কিছু ফর্ম পুনঃপরীক্ষা হয়েছে):

| জমা | সংরক্ষণ ও পরীক্ষার ইমেইল |
|---|---|
| Contact | আসল UI-তে Send Message → সফল বার্তা; Customer Inquiries-এ সংরক্ষণ; owner SMTP গ্রহণ |
| Quote | আসল UI ও endpoint; PDF attachment-সহ সংরক্ষণ; owner SMTP গ্রহণ |
| Service Request | সব required ঘর পূরণ করে আসল UI Submit → সফল বার্তা; endpoint ও Customer Inquiries read-back; owner SMTP গ্রহণ |
| Warranty Claim | সব required ঘর পূরণ করে আসল UI Submit → সফল বার্তা; endpoint ও Customer Inquiries read-back; owner SMTP গ্রহণ |
| Newsletter | নতুন subscriber সংরক্ষণ; owner SMTP গ্রহণ |
| Product Review | সাইন-ইন অবস্থায় জমা; owner SMTP গ্রহণ |
| Return Request | সাইন-ইন অবস্থায় নিজের order-এর request; owner SMTP গ্রহণ |
| New Order | আসল checkout endpoint দিয়ে অর্ডার; admin ও buyer দুজনের আলাদা SMTP বার্তা |
| Confirmed Invoice | Orders popup-এ Confirm & email invoice; buyer SMTP-তে invoice গৃহীত |
| Signup confirmation | sign-up endpoint; confirmation SMTP গ্রহণ |
| Password recovery | recovery endpoint; reset SMTP গ্রহণ |

রিভিউ, রিটার্ন এবং নতুন newsletter জমায় আগে owner-email hook ছিল না; এখন স্বাধীন post-save notification যোগ হয়েছে। অ্যাডমিনের কাজ করা order email-এর কোড বদলানো হয়নি। ইমেইল ব্যর্থ হলে saved submission থাকে; ভুল SMTP password হলে Inbox-এ যাবে না। শুধু status update থেকে এই নতুন form notifications পুনরায় পাঠানো হয় না।

Service/Warranty ও PDF-সহ Quote-এর UI-তে সফল জমার বার্তা দেখা হয়েছে। Production Inbox delivery যাচাই করা যায়নি। Signup/recovery-এর পাঠানো link ক্লিক করে সম্পূর্ণ account flow এই পরীক্ষার অংশ নয়।

## স্বয়ংক্রিয় পরীক্ষা
- ব্যাকআপ, checkout, invoice, contact settings ও inquiries-এর ৪৪টি focused test সফল।
- cPanel order/invoice/inquiry/other-submission mail-এর ১৮টি test সফল। স্বাধীন admin/customer delivery, duplicate receipt এবং rollback-এর পরে mail না পাঠানোও অন্তর্ভুক্ত।
- অ্যাপের সর্বশেষ পরীক্ষায় build OK। Node-target প্যাকেজ তৈরি ও ZIP integrity পরীক্ষা করা হয়েছে।
- cPanel প্যাকেজে React-imported asset pointer-ও ���্���ানীয় CDN-এ রূপান্তর করা হয়েছে, যাতে admin logo পুরোনো হোস্টের পথ না ধরে।

## যা এখনও মালিকের হোস্টিংয়ে পরীক্ষা করতে হবে
এই পরিবেশে cPanel প্রবেশাধিকার বা বাস্তব SMTP credentials নেই; Lovable preview-তেও কোনো sender setup নেই। **info@captainmarineuae.com বা গ্রাহকের আসল Inbox-এ একটি বাস্তব test email পাঠানো/পৌঁছানো যাচাই করা যায়নি।** স্থানীয় SMTP accepted-কে বাস্তব delivery হিসেবে বলা হচ্ছে না।

ZIP আপলোডের পরে `FINAL_UPDATE_GUIDE_BN.md`-এর email ধাপ অনুসারে বর্তমান SMTP দিয়ে test-email, প্রতিটি form এবং একটি নতুন order পরীক্ষা করুন; Inbox/Spam দেখুন। বাস্তব cPanel server compatibility, তার resource limit ও hosted delivery এখনও যাচাই বাকি।