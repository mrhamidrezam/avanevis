# آوانویس ۲.۲ · Avanevis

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

Adapted from [TinyASR](https://github.com/dkaraush/tinyasr) under Apache-2.0. Includes its WebAssembly builds, recognition models, TinyPar and Silero VAD. The recognition worker and audio capture are adapted for the studio, including context biasing and configurable beam width. The variable [Estedad](https://github.com/aminabedi68/Estedad) webfont is distributed under Estedad-OFL.txt. The legacy Vazirmatn asset is covered by OFL.txt. Lucide 0.468.0 and fflate 0.8.2 have their licenses in lucide-LICENSE.txt and fflate-LICENSE.txt.

## نسخهٔ ۲.۱

- کنار زبان فارسی، «دوزبانه» را روشن کنید. موتور فارسی، مدل انگلیسی و TinyLID روی دستگاه اجرا می‌شوند. واژه‌نامهٔ شخصی در این حالت استفاده نمی‌شود. واژه‌های پیشنهادی با رنگ متفاوت مشخص می‌شوند. «مقایسه» متن اولیه را برمی‌گرداند. خروجی را پیش از استفاده بررسی کنید.
- در روش پیش‌فرض «بازبینی انتخابی»، موتور انگلیسی بعد از ضبط بازه‌های احتمالی را بررسی می‌کند. در «پردازش موازی» هر دو موتور تمام ورودی را هم‌زمان می‌شنوند. هنگام ضبط، سطر انگلیسی موقت است. ادغام پس از پایان انجام می‌شود.
- اگر مرورگر و سیاست‌های امنیتی آن اجازه دهند، سرویس‌ورکر با ایزوله کردن صفحه اجرای چندرشته‌ای را فعال می‌کند. اگر اولین بار تک‌رشته‌ای بود، پس از ذخیرهٔ پروژه و آماده شدن صفحهٔ آفلاین، آن را دوباره باز کنید. تنظیم «پردازش چندرشته‌ای خودکار» برای هر موتور حداکثر چهار رشته در نظر می‌گیرد. در حالت موازی بودجهٔ رشته‌ها بین دو موتور تقسیم می‌شود.
- TinyLID برای عبارت کوتاه و گفتار پیوسته خطا دارد. این ویژگی آزمایشی است و جایگزینی هر اصطلاح انگلیسی را تضمین نمی‌کند.

The helper and language detection workers and TinyLID model come from the same Apache-2.0 TinyASR distribution. The bilingual orchestration, local temporal alignment and review UI run in the browser.

## نسخهٔ ۲.۲

فونت متغیر استعداد از خود سایت بارگذاری می‌شود. راهنمای سه‌مرحله‌ای اولین ورود از بخش راهنما هم در دسترس است. حالت دوزبانه همچنان آزمایشی است.

مدل‌ها با حداکثر چهار درخواست موازی دریافت می‌شوند. دانلود را می‌توانید موقتاً متوقف کنید. اگر صفحه بسته شد، در همان مرورگر «تنظیمات و مدل‌ها» را باز کنید و «ادامه» را بزنید یا دوباره تبدیل را شروع کنید. هر قطعهٔ کامل یک مگابایتی در حافظهٔ سایت نگه داشته می‌شود و قطعه‌های نیمه‌کاره دوباره دریافت می‌شوند. پاک کردن داده‌های سایت یا کمبود فضای ذخیره‌سازی می‌تواند باعث از دست رفتن پیشرفت شود. سرعت و زمان باقی‌مانده تخمینی‌اند.

When updating a model, update its exact byte count and SHA-256 in downloads.js, and version the model cache. Partial transfers use HTTP Range and a separate content-addressed cache. A server that ignores ranges falls back to a full response. No analytics or remote font calls.

