# Sari-Sari Store POS — Phase 1 (MVP)

Mobile-first POS for Filipino sari-sari stores. Next.js 14 (App Router) +
TypeScript + Tailwind + Supabase.

## Phase 1 scope

Auth, store isolation (RLS), dashboard, product management, real mobile
barcode scanning, cart, receipt preview, cash checkout, inventory deduction,
transaction history. Utang/customers/interest, SMS, reports, and roles are
later phases — the schema already has hooks for them (e.g. `sales.type`
accepts `'utang'`, but Phase 1 only wires up `'cash'`).

## 1. Create the Supabase project

1. Go to https://supabase.com → New project.
2. Once it's ready, open **SQL Editor** → paste the contents of
   `supabase/migrations/0001_phase1_init.sql` → Run.
   This creates all Phase 1 tables, RLS policies, and the two checkout/
   stock-in RPCs.
3. Go to **Project Settings → API** and copy:
   - Project URL
   - `anon` `public` key

## 2. Configure environment variables

```bash
cp .env.example .env.local
```

Fill in:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

(`SUPABASE_SERVICE_ROLE_KEY` isn't used yet in Phase 1 — leave it blank or
fill it in for later phases. Never expose it to the client.)

## 3. Install and run

```bash
npm install
npm run dev
```

Open http://localhost:3000 — you'll be redirected to `/login`.

Run these before you consider Phase 1 done, and fix anything they flag:

```bash
npm run typecheck
npm run lint
npm run build
```

I could not run `npm install` / `tsc` / `next build` myself in this
sandbox — it has no network access to the npm registry — so please run the
three commands above once you have this locally and tell me what comes
back if anything fails.

## 4. Camera scanning requires HTTPS (or localhost)

Browsers only allow camera access on secure origins. `localhost` is exempt,
so scanning works fine in local dev on your laptop. To test on an actual
Android phone, either:

- Deploy to Vercel (free tier is fine) and open the HTTPS URL on the phone, or
- Tunnel your local dev server with `ngrok http 3000` and open the HTTPS
  tunnel URL on the phone.

If the camera won't start, the scanner screen will show why (permission
denied, no camera found, etc.) instead of failing silently.

## 5. Manual test script

1. **Sign up** at `/signup` with a store name, email, password.
   - If your Supabase project has email confirmation ON (default), confirm
     via the email, which lands you back on `/auth/callback` and creates
     your store automatically.
   - To skip email confirmation while testing: Supabase Dashboard →
     Authentication → Providers → Email → turn off "Confirm email".
2. You land on **/dashboard** — all stats are zero, no low stock, no
   recent transactions.
3. Go to **Inventory → Add Product**. Create a product, e.g.:
   - Name: `Coke 1.5L`, Barcode: `4800000000012`, Cost: `55`, Selling: `70`,
     Initial stock: `20`, Low-stock alert: `5`.
4. Go to **Scan** (bottom nav or the dashboard's big button). Allow camera
   access. Point it at a barcode with the value `4800000000012` (you can
   generate one online, e.g. barcodeapi or any "text to barcode" generator,
   and show it on another screen) — or use the **search box** under the
   scanner to add the product manually without a physical barcode.
5. Confirm the item lands in the cart. Adjust quantity with +/−.
6. Tap **Review** → you land on the receipt preview showing the store name,
   line items, and total.
7. Tap **CASH** → enter a cash amount ≥ the total → watch the change
   calculate live → **Confirm Checkout**.
8. You land on **✓ SALE COMPLETE** with total/cash/change. Tap **New Sale**
   to scan again, or **View Receipt** to jump to History.
9. Go to **Inventory → Coke 1.5L** → confirm stock dropped by the quantity
   sold, and the movement history shows a `Sale` entry.
10. Go to **History** → confirm the transaction appears with correct items,
    total, cash, and change.
11. Try checking out with cash less than the total — it should block you
    with an inline error, not let the sale through.
12. On the product detail page, use **Stock In** to add units — confirm
    stock increases and a `Stock In` movement is recorded.

## Known Phase 1 limitations (by design, not bugs)

- Only cash checkout works; the UTANG button is visibly present but
  disabled — Phase 2.
- Role enforcement (owner vs cashier) exists for the *application logic*
  (e.g. only an owner can archive a product), but fine-grained per-role
  RLS policies come in Phase 4 — right now any store member can write to
  most tables at the database level, which is acceptable for a single-owner
  MVP but should be tightened before adding real cashier accounts.
- No offline support yet — the DB access is isolated behind the
  `lib/services` layer specifically so a local-first adapter can be dropped
  in later without touching UI code.
- Multi-unit pricing (per-piece/6-pack/case) isn't in the UI yet, though
  `selling_price` on `products` is where a future `product_units` table
  would attach.

Once you've run through the test script and the build/typecheck/lint pass,
let me know and we'll move on to Phase 2 (customers, utang, partial
payments, utang limits, and the interest system we designed).
