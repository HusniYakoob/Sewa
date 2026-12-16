import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter, Noto_Sans_Sinhala, Noto_Sans_Tamil } from "next/font/google";
import { getLocale } from "@/i18n/server";
import { I18nProvider } from "@/i18n/client";
import { DICTIONARIES } from "@/i18n/dictionaries";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { NavProgress } from "@/components/nav/nav-progress";
import { Toaster } from "@/components/ui/toast";
import { LaunchSplash } from "@/components/launch-splash";
import { MarqueeAuto } from "@/components/marquee-auto";
import { NavHistory } from "@/components/nav/nav-history";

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
  return (
    <html
      lang={locale}
      suppressHydrationWarning
      className={`${sans.variable} ${display.variable} ${sinhala.variable} ${tamil.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <I18nProvider locale={locale} t={DICTIONARIES[locale]}>
            {children}
          </I18nProvider>
          <LaunchSplash />
          <NavProgress />
          <MarqueeAuto />
          <NavHistory />
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
