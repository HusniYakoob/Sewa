import type { Metadata } from "next";
import { Noto_Sans_Sinhala, Noto_Sans_Tamil, Schibsted_Grotesk } from "next/font/google";
import { getLocale } from "@/i18n/server";
import { I18nProvider } from "@/i18n/client";
import { DICTIONARIES } from "@/i18n/dictionaries";
import "material-symbols/rounded.css";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";

// Brand typeface from the Claude Design handoff.
const sans = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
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
  title: "Sewa — Trusted local services in Sri Lanka",
  description:
    "Book trusted, NIC-verified local service providers across Sri Lanka. Secure payment, every job protected.",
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
      className={`${sans.variable} ${sinhala.variable} ${tamil.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <I18nProvider locale={locale} t={DICTIONARIES[locale]}>
            {children}
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
