# آوانویس · Avanevis
[تبدیل گفتار فارسی به متن](https://mrhamidrezam.github.io/avanevis/)

ضبط زنده یا انتخاب فایل صوتی و ویدیویی در مرورگر. برای شنیدن دوباره، روی واژه‌های متن بزنید. پیش از بستن صفحه خروجی را ذخیره کنید. صوت و متن به سرور فرستاده نمی‌شوند. دریافت اولیهٔ مدل حدود ۳۶ مگابایت است.

## Development
Serve this directory on localhost (e.g. python -m http.server 8000 --bind 127.0.0.1). Use HTTPS for microphone access in production. No build step or API keys. Bump the service worker cache version when changing assets.

## Credits and licensing
Adapted from [TinyASR](https://github.com/dkaraush/tinyasr) by Telegram under Apache-2.0. The web demo was modified for Persian-only recognition, localized controls, visualization, export and local caching. Includes the upstream WASM binaries, Persian model, TinyPar and Silero VAD. [Vazirmatn](https://github.com/rastikerdar/vazirmatn) is distributed under the SIL Open Font License (OFL.txt).
