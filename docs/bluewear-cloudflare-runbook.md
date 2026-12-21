# BlueWear Cloudflare Runbook

## Resources created
- Pages project: `bluewear-store`
- Public preview/production hostname: `bluewear-store.pages.dev`
- D1 database: `bluewear-store-db` (EU jurisdiction)
- D1 binding name: `DB`
- Git source: `MRSIAVASSHIRBOT/Blort`
- Production branch: `main`
- Preview branches: enabled

## Database
Migration `migrations/0001_init.sql` has been applied to the dedicated D1 database. It creates catalog, variants, orders and order items, plus a trigger preventing inventory from becoming negative during a concurrent order.

## Admin setup still required
Configure these values in Cloudflare Pages > Settings > Variables and Secrets for both Preview and Production:
- `ADMIN_USERNAME` (plain text; choose a non-default username)
- `ADMIN_PASSWORD` (Secret; choose a unique strong password)
- `SESSION_SECRET` (Secret; generate at least 32 random bytes)

Until both secrets exist, the admin login endpoint intentionally returns HTTP 503.

## Telegram setup still required
- `TELEGRAM_BOT_TOKEN` (Secret)
- `TELEGRAM_CHAT_ID` (Secret; private chat ID, not a username)

The bot must be created by the store owner and started by the receiving account first. The API does not expose the token to browsers.

## Product images
The admin currently accepts secure HTTPS image URLs. R2 bucket creation was blocked because R2 is not enabled on the Cloudflare account. Do not enable a paid account product without the owner's explicit financial approval. Once R2 is enabled, implement authenticated uploads and bind an R2 bucket.

## Release gate
Do not declare the store ready to accept real orders until:
1. Preview deployment passes JavaScript checks and tests.
2. `/api/health` confirms the D1 binding.
3. Admin credentials are configured and login is verified.
4. A product and variants can be created and shown publicly.
5. A test order confirms server-side price/inventory checking and persists in D1.
6. Telegram notification is verified with the store owner.
7. Customer privacy notice and order status behavior are verified.
