# Sewa Setup Steps

Everything the owner does after the December 2026 build, in order. Each part says where to click. Keys and passwords go only into Vercel or Supabase, never into chat or GitHub.

---

## Part 1. Tidy GitHub (5 minutes, once)

1. Open https://github.com/HusniYakoob/Sewa/settings.
2. **General**, section **Default branch**: if it does not say `main`, press the two arrows, choose `main`, **Update**, **I understand, update the default branch**.
3. Open https://github.com/HusniYakoob/Sewa/branches. Next to `claude/business-idea-feedback-ka6ftt`, press the bin icon to delete it.

## Part 2. Update the Database (10 minutes)

1. Open https://supabase.com/dashboard and choose the Sewa project.
2. Left menu **Database**, then **Extensions**. Search `pg_cron`. Turn it on, press **Enable extension**. This runs the 24-hour expiry every 10 minutes.
3. Left menu **SQL Editor**, then **+ New query** (top left).
4. In another tab open https://github.com/HusniYakoob/Sewa/blob/main/supabase/migrations/0012_security.sql. Press the **Copy raw file** button (two squares, top right of the file).
5. Back in Supabase, click inside the editor, paste, press **Run** (bottom right). Wait for **Success. No rows returned**.
6. **+ New query** again and do the same with `0013_operations.sql`.
7. **+ New query** again, paste this and press **Run**:
   ```sql
   select to_regclass('public.seller_payout_accounts') is not null as has_0012,
          to_regclass('public.payout_runs') is not null as has_0013,
          exists (select 1 from cron.job where jobname = 'sewa-expire-requests') as has_job;
   ```
   You should see `true` three times. If `has_job` is `false`, pg_cron was not on: turn it on (step 2) and run `0013_operations.sql` again; it is safe to run twice.

If any step shows a red error, take a screenshot of it and send it to me. Do not run anything else first.

## Part 3. Two Security Keys in Vercel (10 minutes)

These protect NIC numbers and the attempt limits. You make them yourself; nobody else sees them.

1. On your Mac open **Terminal** (Spotlight, type Terminal).
2. Type `openssl rand -hex 32` and press Enter. It prints a line of 64 letters and numbers. Copy it.
3. Save it in your password manager as "Sewa NIC_HASH_SECRET". Never change it later: changing it breaks the duplicate and ban checks.
4. Open https://vercel.com, the Sewa project, **Settings**, **Environment Variables**.
5. **Key**: `NIC_HASH_SECRET`. **Value**: paste. Tick **Production**, **Preview**, **Development**. Turn on **Sensitive**. **Save**.
6. Back in Terminal, run `openssl rand -hex 32` again and add a second variable the same way: **Key** `RATE_LIMIT_SALT`.
7. **Deployments** tab, the top one, the three dots, **Redeploy**, **Redeploy**. Wait for **Ready**.

## Part 4. Make Yourself Admin (2 minutes)

1. Sign up in the app with your own email if you have not already.
2. Supabase, **Table Editor**, table **profiles**. Find your row (your name). Double-click the **role** cell, choose `admin`, press Enter, then **Save**.
3. Open https://sewa-two.vercel.app/admin. You should see **Money** at the top.

## Part 5. PayHere Sandbox (20 minutes)

The sandbox is PayHere's practice mode: fake cards, no real money.

1. Sign up at https://sandbox.payhere.lk (separate from the live account).
2. **Settings**, **Domains and Credentials**, **Add Domain/App**. Domain `sewa-two.vercel.app`, **Request to Allow**. Sandbox domains are approved at once.
3. Copy the **Merchant ID** (top of the page) and the **Merchant Secret** shown for that domain.
4. Vercel, **Environment Variables**, add (all **Sensitive**):
   - `PAYHERE_MERCHANT_ID`: the merchant ID
   - `PAYHERE_MERCHANT_SECRET`: the merchant secret
   - `PAYHERE_PAYMENT_URL`: `https://sandbox.payhere.lk/pay`
5. Redeploy as in Part 3, step 7.

You do not set a notify URL in PayHere: Sewa sends it with every payment.

## Part 6. Test the Whole Flow (45 minutes)

Use two different browsers (for example Safari and Chrome) so you can be buyer and seller at the same time. Use two new test accounts, not your admin account.

1. **Seller (browser A):** sign up, choose **Seller**. Go to **Account**, **Verification**, enter a real-looking NIC and two photos. (Use your own NIC for the test; the photos are deleted after you decide.)
2. **You as admin (browser A, then sign in as admin, or a third browser):** `/admin/nic`, check the photos, **Approve**. The message confirms the photos were deleted.
3. **Seller:** **Account**, **Bank Details**, add an account in the same name as the NIC.
4. **Admin:** `/admin/payouts`, under **Bank Accounts to Check** press **Names Match**.
5. **Admin:** `/admin/prices`, set Low and High for the category you will test.
6. **Seller:** **My Ads**, create an ad. While typing prices you should see Low, Good or High.
7. **Buyer (browser B):** sign up as a buyer, open the ad, choose a time, **Continue to Pay**, then pay with a PayHere sandbox test card (listed on PayHere's sandbox help page).
8. You should land on **Request Sent**. **Seller:** the request appears under **Jobs**. Press **Accept**. The buyer's phone number now shows for the seller.
9. **Seller:** **Arrived**. **Buyer:** open the booking and read out the **Start PIN**. **Seller:** enter it. Then the same with the **End PIN**.
10. **Admin:** `/admin`. The seller's money shows under **Owed to sellers**, inside the 72-hour hold.
11. To test payouts without waiting 72 hours, run this in the Supabase SQL Editor (test data only):
    ```sql
    update wallet_entries set available_at = now() where type = 'earning';
    ```
    Then `/admin/payouts`, type `RUN`, **Create Payout Run**, **Download File**, open it to check, then type any reference and `PAID`, **Mark Paid**.
12. Also try: the seller declining a request, and a buyer booking that nobody answers. Within 24 hours, and up to 10 minutes after, the request should close by itself and appear in `/admin/refunds` under **To Send in PayHere**. In the sandbox you can refund it from the PayHere sandbox portal and press **Mark Sent**.

Send me screenshots of anything that looks wrong.

## Part 7. Phone Sign-In with Text.lk (when you are ready)

1. Sign up at https://text.lk. The free Starter plan is enough; top up Rs 500 or more (about Rs 0.84 per text at that level, less for bigger top-ups).
2. Dashboard, **Sending**, **Sender ID**: request `Sewa`. Approval takes a few hours to 3 business days. Text.lk does not allow its demo sender (TextLKDemo) for sign-in codes, so wait for this approval before going live.
3. Dashboard, **Developers**: copy the **API Token**.
4. Vercel, add (all **Sensitive**): `SMS_PROVIDER` = `textlk`, `TEXTLK_API_TOKEN` = the token, `TEXTLK_SENDER_ID` = `Sewa`.
5. Supabase, **Authentication**, **Sign In / Providers**, **Phone**: turn it on, **Save**.
6. Supabase, **Authentication**, **Hooks**, **Add hook**, **Send SMS hook**. Type **HTTPS**. URL `https://sewa-two.vercel.app/api/auth/sms-hook`. Press **Generate secret**, copy it, press **Create**.
7. Vercel, add `SEND_SMS_HOOK_SECRET` with that secret. Redeploy.
8. Test: open `/phone` in the app, enter your number, and the code should arrive from "Sewa".

## Part 7b. Notifications and Email

Sewa tells people what happened in three ways: the bell list in the app (works as soon as the database update below is in), emails (needs Resend), and text messages for urgent booking events (needs Text.lk, Part 7, and the console switch).

**1. Database update.** Supabase, **Database**, **Extensions**: turn on `pg_net`. Then **SQL Editor**, **+ New query**, paste all of `supabase/migrations/0014_notifications.sql`, **Run**.

**2. Resend (free up to 3,000 emails a month).**
1. Sign up at https://resend.com.
2. **API Keys**, **Create API Key**, name it Sewa, permission **Sending access**, **Add**. Copy it.
3. Vercel: add `RESEND_API_KEY` (Sensitive) with that key.
4. Until you add a domain, Resend only delivers to your own Resend sign-in email, which is enough for testing. For real use: Resend, **Domains**, **Add Domain**, your domain, then add the DNS records it shows at your domain provider, wait for **Verified**, and add `EMAIL_FROM` in Vercel as `Sewa <notifications@your-domain>`.

**3. The queue secret (so reminders and expiry notices go out on time).**
1. Terminal: `openssl rand -hex 32`. Copy the line. Save it in your password manager as "Sewa OUTBOX_SECRET".
2. Vercel: add `OUTBOX_SECRET` (Sensitive) with it. Redeploy.
3. Supabase, **SQL Editor**, **+ New query**. Paste the two lines below, replace PASTE_THE_SECRET with your value (keep the quotes), **Run**:
   ```sql
   select vault.create_secret('https://sewa-two.vercel.app/api/notify/outbox', 'sewa_outbox_url');
   select vault.create_secret('PASTE_THE_SECRET', 'sewa_outbox_secret');
   ```
4. Check: `select jobname, schedule from cron.job;` should list `sewa-expire-requests` and `sewa-send-notifications`. If the second is missing, `pg_net` was off: turn it on and run `0014_notifications.sql` again.

**4. Text message alerts (optional, cost money).** After Text.lk is set up (Part 7): console, **Switches**, **Text Message Alerts**, **Turn On**. Only people with a verified phone receive them.

## Part 7c. Safer Sign-In (email codes, bot check, phone on email accounts)

New in this build: sign-up confirms the email with a 6-digit code, Sign In has **Email Me a Code**, a bot check sits on the sign-in forms, breached passwords are refused, and **Settings, Phone Number** adds a number to an email or Google account.

**1. Emails that carry the code (Supabase, 10 minutes).**
1. Supabase, **Authentication**, **Sign In / Providers**, **Email**. Check that **Confirm email** is on and **Email OTP Expiration** is `3600`. **Email OTP Length**: `6` (the app expects 6). If you change it, set `NEXT_PUBLIC_EMAIL_OTP_LENGTH` in Vercel to the same number and redeploy, or codes will not fit the boxes. While there, set **Minimum password length** to `8` and **Password Requirements** to **Letters and digits**. **Save**.
2. **Authentication**, **Emails**, **Templates**, **Confirm signup**. **Subject**: `Your Sewa Code`. Replace the whole **Body** with:
   ```html
   <h2>Confirm Your Email</h2>
   <p>Your Sewa code is:</p>
   <p style="font-size:28px;font-weight:800;letter-spacing:6px">{{ .Token }}</p>
   <p>Type it on the Check Your Email screen. It works for one hour. If you did not sign up for Sewa, you can ignore this email.</p>
   ```
   **Save changes**.
3. Same page, **Magic Link**. **Subject**: `Your Sewa Sign-In Code`. **Body**:
   ```html
   <h2>Sign In to Sewa</h2>
   <p>Your sign-in code is:</p>
   <p style="font-size:28px;font-weight:800;letter-spacing:6px">{{ .Token }}</p>
   <p>Type it on the Check Your Email screen. It works for one hour. Sewa will never ask you for this code. If you did not ask for it, you can ignore this email.</p>
   ```
   **Save changes**.
3b. Same page, **Reset Password**. **Subject**: `Your Sewa Password Reset Code`. **Body**:
   ```html
   <h2>Reset Your Password</h2>
   <p>Your password reset code is:</p>
   <p style="font-size:28px;font-weight:800;letter-spacing:6px">{{ .Token }}</p>
   <p>Type it on the Reset Your Password screen. It works for one hour. Sewa will never ask you for this code. If you did not ask for it, you can ignore this email and your password stays the same.</p>
   ```
   **Save changes**. (Forgot Password now works with a code, which works on any phone, instead of a link.)
4. Supabase's own email sender only reaches your team's addresses and a few emails an hour. For real people: **Authentication**, **Emails**, **SMTP Settings**, turn on **Enable custom SMTP**. Host `smtp.resend.com`, port `465`, username `resend`, password: a Resend API key (Part 7b), sender email `no-reply@your-domain` (a domain verified in Resend), sender name `Sewa`. **Save**. Then **Authentication**, **Rate Limits**: set **Rate limit for sending emails** to about `100` per hour. **Save**.
5. Leave **Authentication**, **Attack Protection**, **Enable Captcha protection** off: Sewa checks the bot test itself.
6. **Authentication**, **URL Configuration**, **Redirect URLs**: check that `https://sewa-two.vercel.app/**` is listed (add it with **Add URL** if not).

**2. Bot check (Cloudflare Turnstile, free, 10 minutes).**
1. Sign up or sign in at https://dash.cloudflare.com. Left menu **Turnstile** (under Application Security), **Add widget**.
2. **Widget name** `Sewa`. **Hostname Management**, **Add Hostnames**: `sewa-two.vercel.app` (and your own domain later). **Widget Mode**: **Managed**. **Pre-clearance**: **No**. **Create**.
3. Copy the **Site Key** and the **Secret Key**.
4. Vercel, **Settings**, **Environment Variables**, add both (tick Production, Preview, Development):
   - `NEXT_PUBLIC_TURNSTILE_SITE_KEY`: the site key (not Sensitive; it is shown in the page).
   - `TURNSTILE_SECRET_KEY`: the secret key, **Sensitive**.
5. Redeploy as in Part 3, step 7. Add both keys or neither: until both are in, the check stays off.

**3. Test.**
1. Sign up with a new email: you land on **Check Your Email**, the email shows a 6-digit code, typing it takes you to **How Will You Use Sewa?**
2. Sign out. **Sign In**, **Email Me a Code**, your email, **Send Code**, type the code: you are signed in.
3. **Account**, **Settings**, **Phone Number**: enter your mobile number, **Send Code**, type the SMS code. (Needs Text.lk, Part 7.)
4. **Settings**, **Password and Security**: change your password. A second browser where you were signed in is signed out.

## Part 7d. Places and Nearest Ads (10 minutes)

Areas are now chosen from a list of about 18,000 Sri Lankan places (GeoNames, free under CC BY 4.0, plus Colombo 01 to 15) instead of typed. The list lives in the app (`src/data/lk-places.json`); nothing to sign up for.

1. Supabase, **SQL Editor**, **+ New query**, paste all of `supabase/migrations/0019_places.sql`, **Run**. Wait for **Success. No rows returned**. It is safe to run twice.
2. Once the new version is live, open https://<your Sewa address>/admin/places (signed in as admin). It lists the older ads, the place each typed area matches and the ones that match nothing.
3. Check the matches, then press **Fill In Places**. Older ads now sort by distance too. Ads under **No Match** keep their typed area and show after nearer ads. You can run it again at any time; it only touches ads without a place.

Until step 1 is done, Home falls back to matching the typed area, as before.

## Part 8. Console Settings Before Launch

1. `/admin/prices`: Low and High for every launch category.
2. `/admin/boosts`: set the boost prices you want (starting values are 7 days Rs 1,000 and 14 days Rs 1,800).
3. `/admin/settings`: Boosted Listings and Paid Seller Plans start **Off**. Turn them on when each category has enough sellers.
4. **Going live with real money** (after the lawyer session): in Vercel change `PAYHERE_PAYMENT_URL` to `https://www.payhere.lk/pay`, and the merchant ID and secret to the live ones from your live PayHere account (add the domain there too). Redeploy.

## Part 9. Your Regular Work in the Console

- **Monday and Thursday:** `/admin/payouts`: check any bank accounts waiting, type `RUN`, **Create Payout Run**, **Download File**, upload it in your bank's bulk transfer page, then enter the bank's reference, type `PAID`, **Mark Paid**.
- **Every day:** `/admin` **To Do** boxes. **Refunds to send**: refund each in the PayHere portal, paste PayHere's reference, **Mark Sent**. **Disputes**: decide within 72 hours. **NIC checks**: approve or reject.
- **When you take profit:** `/admin` shows **Profit ready to move**. Move the money in your bank, then record it here (type `MOVE`).
- **Each month:** `/admin`, **Monthly Statement**, download, send to your accountant.

## Part 10. Things Only You Can Do

- Send me the launch category list (everyday services for Colombo and suburbs).
- Send the brand assets when ready (logo, colours, fonts); then the screens are redesigned and the remaining text translated.
- Ask PayHere: do they accept a services marketplace; settlement days; refund fees; and whether a refund API is available on your account.
- Ask your bank: bulk transfer file format (send me a blank template) and the fee per transfer.
- Book the lawyer session before the first real booking (holding customer money, terms, privacy policy).
- Find a native Sinhala speaker and a native Tamil speaker to check the translations.

## Part 11. Phone Apps (once, before the first store upload)

What the apps are and how they are built is in `docs/PHONE_APPS.md`. You need a Google Play developer account, an Apple Developer account and a Codemagic account (the same kind you use for Crossed).

1. **Confirm the app id.** It is `lk.sewa.app` on both stores and can never change after the first upload. If you want a different one, tell me before step 2.
2. **Firebase** (for Android notifications): https://console.firebase.google.com, **Add project**, name it Sewa. Then **Project settings**, **Add app**, Android, package name `lk.sewa.app`. Download `google-services.json` and send it to me (it is not secret, it goes into the code).
3. **Google Play**: https://play.google.com/console, **Create app**, name Sewa, app, free.
4. **Android upload key**: in Codemagic, **Teams**, **Code signing identities**, **Android keystores**, **Generate keystore**. Name it exactly `sewa_keystore`. Keep a copy of the keystore file and its passwords in your password manager: losing it means a new Play listing.
5. **Apple**: https://developer.apple.com/account, **Identifiers**, **+**, App IDs, bundle id `lk.sewa.app`, tick **Push Notifications**. Then in https://appstoreconnect.apple.com, **Apps**, **+**, **New App**, bundle id `lk.sewa.app`, name Sewa.
6. **Apple signing in Codemagic**: **Teams**, **Integrations**, **Developer Portal**, add your App Store Connect API key and name the integration exactly `Sewa App Store Connect`. Then **Code signing identities**: fetch an App Store profile for `lk.sewa.app` named `sewa_app_store` and a distribution certificate named `sewa_distribution`.
7. In Codemagic add the Sewa GitHub repository and start **Android Release** and **iOS Release**.
8. **Keys for phone alerts** (in Vercel, **Settings**, **Environment Variables**, Production, turn on **Sensitive** for each, then redeploy):
   - Android: Firebase, **Project settings**, **Service accounts**, **Generate new private key**. Open the downloaded file, copy all of it, and add it as `FCM_SERVICE_ACCOUNT`. Then delete the file from your computer.
   - iPhone: https://developer.apple.com/account, **Keys**, **+**, name it Sewa Push, tick **Apple Push Notifications service (APNs)**, **Continue**, **Register**, **Download** (it can be downloaded only once). Add the file's whole text as `APNS_KEY`, the Key ID shown on that page as `APNS_KEY_ID`, and your Team ID (top right of the developer site, under your name) as `APNS_TEAM_ID`. Keep the file in your password manager.
   Until these are added the apps work, but send no alerts.
9. **After the first iPhone release**: copy the App Store link of the Sewa listing (it ends in `id` and a number) into the console, **Switches**, **Phone App Versions**, iPhone, **Store Link**, and **Save**. The Android link is already filled in.

