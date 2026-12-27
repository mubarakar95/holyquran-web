import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import ServiceWorkerRegistration from "@/components/ServiceWorkerRegistration";
import { PlayerProvider } from "@/components/site/Player";
import Recite from "@/components/site/ReciteBar";
import { PREFS_SCRIPT } from "@/lib/prefs";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";
import "./mushaf.css";

// The app's icons. Hidden rather than swapped while it loads: no other font has them.
const qalam = localFont({
  src: "./fonts/Qalam.ttf",
  variable: "--font-qalam",
  display: "block",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  openGraph: { type: "website", siteName: SITE_NAME },
  twitter: { card: "summary_large_image" },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: SITE_NAME,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#dfe7f5",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" dir="ltr" className={qalam.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + ";" + PREFS_SCRIPT }} />
        <link rel="preconnect" href="https://api.alquran.cloud" />
        <link rel="preconnect" href="https://cdn.islamic.network" />
        <link rel="preconnect" href="https://api.quran.com" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Amiri+Quran&family=Amiri:ital,wght@0,400;0,700;1,400&family=El+Messiri:wght@500..700&family=Noto+Naskh+Arabic:wght@400;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="flex min-h-dvh flex-col">
        <ServiceWorkerRegistration />
        <PlayerProvider>
          {children}
          <Recite />
        </PlayerProvider>
      </body>
    </html>
  );
}