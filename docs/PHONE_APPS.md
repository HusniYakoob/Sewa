# Sewa Phone Apps

Phase 5. The Android and iPhone apps are a Capacitor shell around the live
site, the same way the Crossed apps work. Every screen, rule and price stays
on the website, so a website release changes the apps at once; a new store
build is only needed when the shell itself changes (icons, permissions,
plugins, the offline page).

Decided on 30 December 2026.

## What Is in the Shell

| Part | Where | What it does |
| --- | --- | --- |
| App id `lk.sewa.app`, name Sewa | `capacitor.config.ts` | Same id on both stores. **Confirm before the first upload**: it can never change after that. |
| Opens the live site | `server.url` in `capacitor.config.ts` | `SEWA_APP_URL` can point a test build at another address. |
| App identity | `appendUserAgent` | Adds `SewaApp/android` or `SewaApp/ios` to the browser identity. The root layout reads it and marks the page (`data-app` on `<html>`). |
| Offline page | `app-shell/offline.html` | Shown when the site cannot load. English, Sinhala and Tamil, light and dark. **Try Again** checks `/api/health` first. Android catches load errors in `MainActivity.java` (Capacitor's own error page also replaced real 404 pages); iPhone uses Capacitor's `errorPath`. |
| Icons and splash | `tools/app-icons/make.js` | Rendered from the logo vector in `src/components/brand/logo.tsx`. Run it again when the logo changes. |
| Splash screen | `NativeBridge` (`src/components/native-bridge.tsx`) | The app's own lime splash closes as soon as a page is ready (at most 3 seconds). The website's own launch splash is hidden in the apps so there are not two. |
| Status bar | `NativeBridge` | Follows light and dark mode. |
| Photos | `SewaChromeClient.java` | On Android a photo field offers both the camera and the gallery. The iPhone does this by itself. No camera permission is asked for: the phone's own camera app takes the picture. |
| Location | `getCurrentPosition` in `src/lib/native.ts` | Near Me, saved addresses, the PIN location stamp and Help use the phone's location service in the apps (one prompt, named for Sewa) and the browser's on the web. |
| Google sign-in | `.web-only` in `globals.css` | Hidden in the apps: Google does not allow its sign-in inside an app's web view. Email and phone sign-in work as on the website. This also means Apple does not require Sign in with Apple. |

Permissions asked for: location (only when you tap something that needs it)
and notifications. Wording for the iPhone prompts is in
`ios/App/App/Info.plist`.

## Push Notifications

Added in migration 0047 and `src/lib/server/push.ts`.

- **When**: everything that appears in the notification list (booking
  requests and answers, job day, payments, refunds, verification and so on),
  plus a new chat message straight away. The chat email still waits 10
  minutes; while it waits, more messages in the same chat send no further
  alert, so a long conversation does not buzz the phone each time.
- **Switches**: the same Bookings and Messages switches in Settings,
  Notifications, as email. Account notices (verification, payouts, refunds)
  always go out. The phone's own settings can turn alerts off completely.
- **Registering**: on the first signed-in screen in the app, `PushSetup`
  asks the phone for permission once, then sends the token to `/api/push`
  (rate limited), which saves it with `register_push_device`. A phone that
  signs in to another account moves to that account. Signing out removes
  the phone. At most 10 phones per account.
- **Sending**: the outbox has a `push` channel next to email and text.
  Android goes through Firebase Cloud Messaging, the iPhone straight to
  Apple. Tokens the phone no longer accepts are deleted. Alerts about one
  chat or one booking replace each other on the phone instead of stacking.
- **Tapping** an alert opens its screen in the app.
- **Keys** (Vercel): `FCM_SERVICE_ACCOUNT` for Android; `APNS_KEY`,
  `APNS_KEY_ID` and `APNS_TEAM_ID` for the iPhone. Without them nothing is
  sent and the outbox marks the row "push not set up". Owner steps are in
  `docs/SETUP_STEPS.md`, Part 11.

## Version Numbers

One version for both apps: `"version"` in `package.json` (1.0.0 for the first
store build). Android reads it in `android/app/build.gradle`; Codemagic writes
it into the iPhone app. The build numbers are Codemagic's own and go up by
themselves. Raise the version before every new store build, and update the
two matching `"version"` lines at the top of `package-lock.json`.

## Building

Codemagic builds both apps (`codemagic.yaml`):

- **Android Release**: a signed `.aab` for Google Play and a debug `.apk` to
  install directly.
- **iOS Release**: an `.ipa` uploaded to App Store Connect and TestFlight.

On a computer with the Android SDK: `npx cap sync android`, then
`cd android && ./gradlew assembleDebug`. The iPhone app needs a Mac with
Xcode (`SEWA_PLATFORM=ios npx cap sync ios`, then open
`ios/App/App.xcodeproj`).

## Owner Steps

These are in `docs/SETUP_STEPS.md`, Part 11.
