# Black Star TCG

Online store and live auction house for Pokémon, One Piece, Dragon Ball and sports cards. Prices are in Rand.

- **Shop:** sealed product, singles and graded slabs, and pre-orders, with search, filters and sorting.
- **Cart and checkout:** the server sets every price, so a price changed in the browser is ignored. Delivery is to South African addresses.
- **Auction house:** live bidding with tiered increments and anti-snipe (a bid in the last 2 minutes extends the lot by 2 minutes). Bidder names are masked, and an outbid bidder sees an alert. Ended lots settle into orders automatically.
- **Admin dashboard:** products (with image upload), orders (paid, shipped and tracking), and auction lots.

Stack: Next.js 16, TypeScript, Tailwind v4, Supabase (Postgres, Auth, Storage, Realtime), Vercel.

---

## Run it locally (demo mode)

```bash
npm install
npm run dev
```

With no Supabase keys set, the site runs in **demo mode**. It uses built-in sample data held in memory, which resets on every restart. Sign-in needs only an email address.

- Use `admin@blackstartcg.test` to reach `/admin`. Demo admin works in development only, or when `DEMO_ALLOW_ADMIN=true`.
- Checkout uses a mock payment page with a "Complete test payment" button.

## Go live

### 1. Supabase

**Easiest: through Vercel.** In the Vercel project, open Storage → Supabase and create a database connected to this project. Vercel then adds the keys for you, and every deploy runs `scripts/migrate.mjs`. That script applies any new files in `supabase/migrations/` once each, and loads `seed.sql` if the shop has no products. Skip to "make yourself admin" below.

**Or by hand:**

1. Create a project at supabase.com. Choose a region close to SA; eu-west or af-south if offered.
2. In the SQL editor, run these files in order:
   - `supabase/migrations/0001_init.sql`: tables, row-level security, and the order, bid and settlement functions
   - `supabase/migrations/0002_storage.sql`: the `product-images` bucket
   - `supabase/seed.sql` (optional): the 15 starter products and 3 lots. Regenerate it with `npm run seed:sql`.
3. Under Authentication → URL configuration, set the Site URL to your domain.
4. Sign up on the site, then make yourself admin. Either set `ADMIN_EMAILS=you@example.com` in Vercel and redeploy, or run:
   ```sql
   update profiles set role = 'admin' where email = 'you@example.com';
   ```

The seed's product images point at `/products/*.webp` in this repo. New products added in admin upload their images to Supabase Storage.

### 2. Environment variables

Copy `.env.example` to `.env.local` for local work. On Vercel, set the same variables under Project → Settings → Environment Variables.

| Variable | What it does |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Your domain, e.g. `https://blackstartcg.co.za` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | From Supabase → Project settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only. Used to create orders, mark them paid and settle auctions. Never expose it. |
| `FREE_SHIPPING_THRESHOLD_CENTS` / `SHIPPING_FLAT_FEE_CENTS` | Default R2,000 / R120. Set your real courier rates. |
| `PAYMENT_PROVIDER` | `mock` until a gateway is added (see below) |
| `ALLOW_MOCK_PAYMENTS` | Leave `false` in production, or anyone can "pay" with the test button |
| `CRON_SECRET` | Random string. Vercel sends it to the auction-settling cron. |

### 3. Vercel

1. Import the GitHub repo into Vercel. It detects Next.js, so no build settings are needed.
2. Add the environment variables and deploy.
3. `vercel.json` runs `/api/cron/settle-auctions` once a day at 17:35 UTC (19:35 SAST), five minutes after the Friday auctions close. That fits the free Hobby plan. On Pro you can make it more frequent; between runs, the "Settle ended lots" button in admin does the same job.

---

## Payments (PayFast)

Checkout sends shoppers to PayFast (card, Apple Pay, Google Pay, instant EFT, Capitec Pay and more). Code: `src/lib/payments/payfast.ts`.

1. In the PayFast dashboard: Settings → Developer Settings. Copy the Merchant ID and Merchant Key, and set a Salt Passphrase.
2. In Vercel, add `PAYFAST_MERCHANT_ID`, `PAYFAST_MERCHANT_KEY` and `PAYFAST_PASSPHRASE` (sensitive), set `PAYMENT_PROVIDER=payfast`, then redeploy. For sandbox testing also set `PAYFAST_SANDBOX=true`.
3. `/admin/payments` shows whether everything is in place.

The checkout form is built and signed on the server from the order's stored total. An order is marked paid only when PayFast's notification (`/api/payments/payfast`) passes all four PayFast checks: signature, sender IP is PayFast's, amount matches, and PayFast's server answers `VALID`.

A Yoco integration (`src/lib/payments/yoco.ts`) is also included and can be used instead with `PAYMENT_PROVIDER=yoco`.

## Before launch, also

- **Policies and business details:** set in `src/lib/business.ts` and `src/app/policies/[slug]/page.tsx`. Have an attorney review them.
- **Emails:** order confirmation and outbid emails aren't built yet. Supabase Auth only sends sign-up and reset emails.
- **Supabase plan:** the free plan pauses projects after a week of inactivity. Use Pro for a live store.

## How it's built

- `src/lib/store/`: one `DataStore` interface with two backends. `supabase-store.ts` is used when the keys are set; `memory-store.ts` is demo mode and mirrors the SQL rules.
- The rules on price, stock, bids and settlement live in the database. Security-definer SQL functions with row-level security enforce them, so they hold even if the API is called directly.
- Money is stored as integer cents (ZAR). Auction times are shown in SAST (UTC+2).

## Scripts

```bash
npm test           # 39 tests: rules, demo store, and the real SQL migration in PGlite (incl. RLS)
npm run typecheck
npm run lint
npm run build
npm run seed:sql   # regenerate supabase/seed.sql
npm run db:migrate # apply migrations to POSTGRES_URL_NON_POOLING (runs automatically on build)
```
