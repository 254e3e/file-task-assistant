# v29 আপডেট

- পাতা বদলের সময় About Us পাতা হঠাৎ দেখা দিয়ে চলে যাওয়া বন্ধ (Quote, Service, Shipping, Brands)।
- ২০টি জমে যাওয়া পণ্যের পাতা ঠিক; ″/² চিহ্নওয়ালা ৫ পণ্যের ঠিকানা ঠিক (পুরোনো ঠিকানা নতুনটিতে যায়)।
- দামের ফিল্টার AED 100,000 পর্যন্ত (Webasto Chiller দেখা যায়)।
- UAE-র বাইরের ঠিকানায় UAE Delivery নেওয়া যায় না।
- Top Categories-এ সব সাব-ক্যাটাগরি; Contact-এ নমুনা ফোন/টিম সরানো।

আপডেট: শুধু `app/server`, `app/public`, `app/sb`, `app/server.js`, `app/tools` বদলান। `.env`, `uploads` ও ডাটাবেস বদলাবেন না, `data.sql` চালাবেন না। আপলোডের পরে Node.js অ্যাপ Restart করুন।
দ্রষ্টব্য: পণ্যের ঠিকানা, Top Categories ও Contact-এর পরিবর্তনগুলো ডাটাবেসে; আপনার লাইভ ডাটাবেসে এগুলো Admin থেকে করতে হবে (বা নতুন install-এ data.sql-এ আছে)।
