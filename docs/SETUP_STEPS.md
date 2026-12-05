# Sewa Setup Steps

Steps for the owner after the December 2026 build. Do them in this order. Keys go only into Vercel or Supabase, never into chat.

## 1. Update the Database

1. Open https://supabase.com/dashboard and choose the Sewa project.
2. Left menu: **Database**, then **Extensions**. Search **pg_cron** and turn it on. (This runs the 24-hour expiry every 10 minutes.)
3. Left menu: **SQL Editor**, then **New query**.
4. Open `supabase/migrations/0012_security.sql` on GitHub, press **Copy raw file**, paste it into the editor, press **Run**. Wait for "Success".
5. New query again. Do the same with `supabase/migrations/0013_operations.sql`.
6. Check it worked: run this, and you should see three rows with `true`:
   ```sql
   select to_regclass('public.seller_payout_accounts') is not null as has_0012,
          to_regclass('public.payout_runs') is not null as has_0013,
          exists (select 1 from cron.job where jobname = 'sewa-expire-requests') as has_job;
   ```

Note: 0012 moves sellers' bank details into a new private table and removes the old columns. Test data only today, so nothing is lost.

## 2. Add the New Keys in Vercel

Vercel, the Sewa project, **Settings**, **Environment Variables**. For each one: **Add New**, type the name, paste the value, tick Production, Preview and Development, **Save**. Choose type **Sensitive**.

| Name | Value |
| --- | --- |
| `NIC_HASH_SECRET` | A random value of 64 characters. On your Mac: open Terminal, type `openssl rand -hex 32`, press Enter, copy the line it prints. Keep a copy in your password manager. Never change it later. |
| `RATE_LIMIT_SALT` | Another value made the same way. |

Then **Deployments**, the newest one, the three dots, **Redeploy**.

Until `NIC_HASH_SECRET` is set, NIC verification shows "not available right now"; nothing else breaks.

## 3. Phone Sign-In Codes (when you are ready)

1. Create an account at https://notify.lk and top up a small amount. Ask them for a sender name "Sewa" (until approved, codes come from "NotifyDEMO").
2. In Notify.lk, **Settings**, **API Keys**: note your **User ID** and **API Key**.
3. Vercel: add `NOTIFY_LK_USER_ID`, `NOTIFY_LK_API_KEY`, `NOTIFY_LK_SENDER_ID` (Sewa once approved) and `SMS_PROVIDER` = `notifylk`.
4. Supabase: **Authentication**, **Sign In / Providers**, **Phone**: turn on. Provider can stay as it is; the hook below replaces it.
5. Supabase: **Authentication**, **Hooks**, **Add hook**, **Send SMS hook**, type **HTTPS**, URL `https://sewa-two.vercel.app/api/auth/sms-hook` (or your domain). Press **Generate secret**, copy it, then **Create**.
6. Vercel: add `SEND_SMS_HOOK_SECRET` with that secret. Redeploy.
7. Test: open the app, sign in with your phone, and check the code arrives.

## 4. Make Yourself Admin (if not done)

Supabase, **Table Editor**, **profiles**, find your row, set **role** to `admin`, **Save**. Then open `/admin`.

## 5. First Console Settings

1. `/admin/prices`: set Low and High for each category you launch with.
2. `/admin/boosts`: check the boost prices (starting values 7 days LKR 1,000 and 14 days LKR 1,800).
3. `/admin/settings`: Boosted Listings and Paid Seller Plans start Off. Turn them on when each category has enough sellers.

## 6. How the Money Works in the Console

- **Payout days (Monday and Thursday):** `/admin/payouts`, check any **Bank Accounts to Check**, type RUN, **Create Payout Run**, **Download File**, upload it in your bank's bulk transfer page, then type the bank reference and PAID, **Mark Paid**.
- **Refunds:** `/admin/refunds`. Each item under **To Send in PayHere**: open the payment in the PayHere portal, refund the amount shown, then paste PayHere's reference and **Mark Sent**.
- **Profit:** `/admin` shows **Profit ready to move**. After moving money to your own account, record it there (type MOVE).
- **Accountant:** `/admin`, **Monthly Statement**, choose the month, **Download**.
