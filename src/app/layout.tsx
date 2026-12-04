import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic, Inter, Source_Code_Pro } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const ibmArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-arabic",
  display: "swap",
});

const sourceMono = Source_Code_Pro({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const preferredRegion = "fra1";

export const metadata: Metadata = {
  title: {
    default: "el system hub — Sell More. Handle Less.",
    template: "%s | el system hub",
  },
  description:
    "Unified custom e-commerce storefronts, official WhatsApp Business automation, CRM intelligence, inventory control, and managed cloud operations.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  const messages = await getMessages();
  const dir = locale === "ar" ? "rtl" : "ltr";

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${inter.variable} ${ibmArabic.variable} ${sourceMono.variable}`}
    >
      <body className="min-h-screen bg-surface text-ink font-sans antialiased selection:bg-primary-container selection:text-primary-on-container">
        <NextIntlClientProvider locale={locale} messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
