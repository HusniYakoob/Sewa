import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Bricolage_Grotesque, Inter, Noto_Sans_Sinhala, Noto_Sans_Tamil } from "next/font/google";
import { getLocale } from "@/i18n/server";
import { I18nProvider } from "@/i18n/client";
import { DICTIONARIES } from "@/i18n/dictionaries";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { NavProgress } from "@/components/nav/nav-progress";
import { Toaster } from "@/components/ui/toast";
import { LaunchSplash } from "@/components/launch-splash";
import { NavHistory } from "@/components/nav/nav-history";
import { NativeBridge } from "@/components/native-bridge";
import { AppUpdate } from "@/components/app-update";
import { appFromUserAgent, appUpdateFor } from "@/lib/server/app-versions";

// Interface text is Inter. Titles, subtitles, hero headlines and big
// figures use Bricolage Grotesque (SIL Open Font License), in normal case.
const sans = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});
const display = Bricolage_Grotesque({
  variable: "--font-display-face",
  subsets: ["latin"],
  display: "swap",
});

// Sinhala and Tamil letters come from Noto; Latin text keeps the brand face.
const sinhala = Noto_Sans_Sinhala({
  variable: "--font-sinhala",
  subsets: ["sinhala"],
  weight: ["400", "600", "700"],
  display: "swap",
  preload: false,
});
const tamil = Noto_Sans_Tamil({
  variable: "--font-tamil",
  subsets: ["tamil"],
  weight: ["400", "600", "700"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Sewa: Trusted Local Services in Sri Lanka",
  description:
    "Book trusted, NIC-verified local service providers across Sri Lanka. Secure payment, every job protected.",
  applicationName: "Sewa",
  appleWebApp: { capable: true, title: "Sewa", statusBarStyle: "default" },
};

/** The browser bar takes the page colour: white in light mode, black in dark. */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  // Inside the Sewa phone apps (capacitor.config.ts adds "SewaApp/<platform>/
  // <version>" to the browser identity): CSS hides what cannot work there
  // (.web-only), and an old app is asked to update.
  const ua = (await headers()).get("user-agent");
  const app = appFromUserAgent(ua)?.platform;
  const update = app ? await appUpdateFor(ua) : null;
  return (
    <html
      lang={locale}
      data-app={app}
      suppressHydrationWarning
      className={`${sans.variable} ${display.variable} ${sinhala.variable} ${tamil.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <I18nProvider locale={locale} t={DICTIONARIES[locale]}>
            {children}
            {update ? <AppUpdate update={update} /> : null}
          </I18nProvider>
          <LaunchSplash />
          <NavProgress />
          <NavHistory />
          <NativeBridge />
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
