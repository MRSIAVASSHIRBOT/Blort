# BlueWear | بلوبور

فروشگاه ساده و موبایل‌محور پوشاک مردانه با رابط فارسی RTL، سبد خرید، ثبت سفارش، پنل مدیریت و اعلان تلگرام.

## فناوری
- GitHub repository: `MRSIAVASSHIRBOT/Blort`
- Cloudflare Pages + Pages Functions
- Cloudflare D1
- Vanilla HTML, CSS and JavaScript؛ بدون چارچوب غیرضروری

## ساختار
- `index.html`, `styles.css`, `app.js`: فروشگاه، کاتالوگ، جزئیات محصول، سبد و checkout
- `functions/api/products.js`: فهرست عمومی محصولات
- `functions/api/orders.js`: اعتبارسنجی سفارش، بررسی قیمت و موجودی در سرور، ثبت سفارش و اعلان تلگرام
- `functions/api/admin/`: نشست مدیر، CRUD محصولات، مشاهده و تغییر وضعیت سفارش‌ها
- `migrations/0001_init.sql`: طرح مستقل پایگاه‌داده
- `tests/`: تست‌های اعتبارسنجی

## اجرای محلی
Node.js 20 یا جدیدتر لازم است:
```bash
npm test
npm run check
```

برای اجرای کامل Pages Functions به Wrangler و binding محلی D1 نیاز است.

## Cloudflare
یک Pages project با نام `bluewear-store` را به مخزن GitHub متصل کنید. شاخه Production برابر `main` باشد. مقدار binding پایگاه‌داده در Preview و Production باید با نام دقیق `DB` تعریف شود.

یک پایگاه‌داده مستقل D1 بسازید و migration زیر را اجرا کنید:
```bash
npx wrangler d1 execute bluewear-store-db --remote --file=migrations/0001_init.sql
npx wrangler d1 execute bluewear-store-db --remote --file=migrations/0002_record_order_consent.sql
```

Secrets/Variables زیر را در تنظیمات Pages برای محیط Production و Preview تعریف کنید:
- `ADMIN_USERNAME`: نام کاربری مدیر (بهتر است مقدار صریح تنظیم شود)
- `ADMIN_PASSWORD`: رمز قدرتمند و یکتا برای مدیر (Secret)
- `SESSION_SECRET`: رشته تصادفی محرمانه و طولانی برای امضای نشست (Secret)
- `TELEGRAM_BOT_TOKEN`: توکن بات تلگرام (Secret)
- `TELEGRAM_CHAT_ID`: شناسه چت خصوصی مدیر/فروشگاه (Secret)

مقادیر بالا را در Git، کد Frontend، Issue یا پیام عمومی قرار ندهید. توکن بات هرگز نباید به مرورگر ارسال شود.

## راه‌اندازی Telegram
بات باید قبلاً توسط مالک ساخته شده باشد و مدیر ابتدا در گفت‌وگوی خصوصی با آن `/start` را ارسال کند. سپس `chat_id` واقعی گفت‌وگو را از Bot API دریافت و در Secret با نام `TELEGRAM_CHAT_ID` تنظیم کنید. صرفاً داشتن نام کاربری `@bluewear_support` برای ارسال پیام Bot API کافی نیست.

## داده‌ها و سفارش‌ها
- فروشگاه در شروع خالی است؛ مدیر باید محصولات، قیمت‌ها، تصاویر، رنگ/سایز و موجودی را وارد کند.
- قیمت و موجودی ارسالی مرورگر معتبر شمرده نمی‌شود؛ API آن‌ها را از D1 می‌خواند.
- هیچ پرداخت آنلاین یا دریافت اطلاعات کارت بانکی وجود ندارد.
- مشتری فقط اطلاعات لازم برای ارسال سفارش را وارد می‌کند.
- سفارش فقط با رضایت صریح مشتری ثبت می‌شود و زمان رضایت نیز در D1 نگهداری می‌شود.
- سفارش با وضعیت `pending` ذخیره می‌شود؛ اعلان تلگرام جداگانه است و نتیجه آن در پاسخ API برگردانده می‌شود.

## پیش از استفاده واقعی
پس از تنظیم D1 و Secrets، مسیرهای `/api/health`, ورود مدیر، افزودن/ویرایش محصول، ثبت سفارش، موجودی هم‌زمان، دریافت اعلان تلگرام و تغییر وضعیت سفارش را در Preview آزمایش کنید. این مخزن به‌تنهایی به معنی پیکربندی یا تأیید محیط Production نیست.
