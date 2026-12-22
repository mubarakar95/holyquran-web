import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import ServiceWorkerRegistration from "@/components/ServiceWorkerRegistration";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

// The app's icons. Hidden rather than swapped while it loads: no other font has them.
const qalam = localFont({
  src: "./fonts/Qalam.ttf",
  variable: "--font-qalam",
  display: "block",
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "Quran Easy Malayalam",
  description:
    "Read and listen to the Holy Quran. മലയാളം വിവർത്തനത്തോടെ ഖുർആൻ പാരായണം",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Quran Easy",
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
    <html lang="ml" dir="ltr" className={qalam.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link rel="preconnect" href="https://api.alquran.cloud" />
        <link rel="preconnect" href="https://cdn.islamic.network" />
        <link rel="preconnect" href="https://api.quran.com" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Amiri+Quran&family=Amiri:ital,wght@0,400;0,700;1,400&family=Noto+Naskh+Arabic:wght@400;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="min-h-screen flex flex-col overflow-hidden">
        <ServiceWorkerRegistration />
        {children}
      </body>
    </html>
  );
}