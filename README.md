# آوانویس ۲ · Avanevis

[استودیوی تبدیل گفتار به متن](https://mrhamidrezam.github.io/avanevis/)

برای شروع زبان را انتخاب کنید و روی «شروع ضبط» بزنید، یا یک یا چند فایل صوتی و ویدیویی را روی صفحه بکشید. هر تبدیل یک پروژه می‌سازد. تشخیص گفتار در مرورگر انجام می‌شود. برای دانلود مدل و فایل‌های برنامه به GitHub Pages وصل می‌شوید. هیچ API تبدیل گفتار یا حساب کاربری لازم نیست.

## استفاده

- از تنظیمات، مدل دلخواه را دریافت کنید. مدل فارسی حدود ۳۶ مگابایت است. مدل عربی و مدل مشترک انگلیسی، روسی و اوکراینی اختیاری‌اند. پس از ذخیرهٔ صفحه و مدل، اجرای آفلاین را در همان مرورگر امتحان کنید.
- در حالت صدای سیستم، اشتراک صدای تب را فعال کنید. قابلیت و فرمت‌های ورودی به مرورگر وابسته‌اند. برای ساخت ویدیوی WebM با زیرنویس، Chrome دسکتاپ را امتحان کنید و تب را تا پایان پخش باز نگه دارید.
- با کلیک روی واژه می‌توانید از همان زمان بشنوید. بعد از اصلاح دستی، زمان کل بخش حفظ می‌شود. منوی هر بخش امکان اصلاح زمان، برچسب گوینده، تقسیم متن و تشخیص دوباره را می‌دهد.
- گروه‌بندی آزمایشی بر پایهٔ ویژگی‌های طیفی و زیر و بمی است. تعداد گروه‌ها را کاربر تعیین می‌کند. برای شناسایی هویت یا تفکیک گفتار هم‌زمان مناسب نیست. نتیجه را بازبینی کنید.
- متن پروژه‌ها در IndexedDB است. نگهداری فایل اصلی از تنظیمات برای ورودی‌های بعدی فعال می‌شود. برای پروژه‌های قبلی، فایل اصلی را دوباره پیوست کنید. پاک کردن داده‌های مرورگر می‌تواند پروژه‌ها و مدل‌ها را حذف کند. پشتیبان JSON فایل رسانه‌ای ندارد.
- خروجی‌ها شامل TXT، DOCX، Markdown، SRT، VTT، JSON و PDF از طریق چاپ مرورگر هستند. ZIP گروهی شامل متن و SRT است. فایل‌های بلند به حافظهٔ دستگاه وابسته‌اند.

## Development

Serve this directory with `python -m http.server 8000 --bind 127.0.0.1` and open http://127.0.0.1:8000/. No build or server secrets. Use HTTPS in production. Bump the shell cache identifier in sw.js and ui.js when deploying updated assets. Models are cached separately.

## Credits

Adapted from [TinyASR](https://github.com/dkaraush/tinyasr) under Apache-2.0. Includes its WebAssembly builds, recognition models, TinyPar and Silero VAD. The recognition worker and audio capture are adapted for the studio, including context biasing and configurable beam width. Vazirmatn is distributed under OFL.txt. Lucide 0.468.0 and fflate 0.8.2 have their licenses in lucide-LICENSE.txt and fflate-LICENSE.txt.
