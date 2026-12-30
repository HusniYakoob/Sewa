import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The Sewa phone apps (Android and iPhone) open the live website inside the
 * app, so every web release reaches the apps at once. The app adds
 * "SewaApp/<platform>" to its browser identity; the server reads it to leave
 * out things that cannot work inside an app (see src/lib/native-app.ts).
 *
 * SEWA_APP_URL picks the site the app opens (default: the live site). The
 * app id is fixed once the app is first uploaded to a store: confirm it
 * before the first upload (docs/PHONE_APPS.md).
 */
const url = process.env.SEWA_APP_URL ?? "https://sewa-two.vercel.app";
const platform = process.env.SEWA_PLATFORM === "ios" ? "ios" : "android";

const config: CapacitorConfig = {
  appId: "lk.sewa.app",
  appName: "Sewa",
  // Only the offline page (and a fallback start page) ship inside the app.
  webDir: "app-shell",
  appendUserAgent: `SewaApp/${platform}`,
  backgroundColor: "#ffffff",
  server: {
    url,
    cleartext: false,
    androidScheme: "https",
    // iPhone: Capacitor shows the bundled offline page when the site cannot
    // load. Android catches only lost connections itself (MainActivity),
    // because Capacitor's errorPath there would also replace the site's own
    // "page not found" and error pages.
    ...(platform === "ios" ? { errorPath: "offline.html" } : {}),
  },
  android: {
    // Payment and sign-in pages stay inside the app; links to other sites
    // open in the phone's browser (Capacitor's default for other hosts).
    allowMixedContent: false,
  },
  ios: {
    contentInset: "never",
    limitsNavigationsToAppBoundDomains: false,
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    SplashScreen: {
      // Closed by the site as soon as a page is ready (NativeBridge), or
      // after 3 seconds if the site is slow or cannot load.
      launchShowDuration: 3000,
      launchAutoHide: true,
      backgroundColor: "#9FE870",
      showSpinner: false,
      androidScaleType: "CENTER_CROP",
    },
    StatusBar: {
      overlaysWebView: false,
      style: "LIGHT",
      backgroundColor: "#ffffff",
    },
  },
};

export default config;
