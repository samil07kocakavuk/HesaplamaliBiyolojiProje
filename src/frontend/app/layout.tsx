import type { Metadata, Viewport } from "next";
import { AuthProvider } from "@/components/mediapulse/auth-provider";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://mediapulse.samilk.dev"),
  applicationName: "MediaPulse",
  title: "MediaPulse — Film, Dizi ve Oyun Yorum Analizi",
  description:
    "Film, dizi ve oyunlar hakkındaki gerçek izleyici ve oyuncu yorumlarından özet karar ve topluluk analizi.",
  keywords: [
    "MediaPulse",
    "film yorum analizi",
    "dizi yorum analizi",
    "oyun yorum analizi",
    "izleyici yorumları",
    "TMDB",
    "Steam",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "MediaPulse — Film, Dizi ve Oyun Yorum Analizi",
    description:
      "Film, dizi ve oyunlar hakkındaki gerçek izleyici ve oyuncu yorumlarından özet karar ve topluluk analizi.",
    url: "https://mediapulse.samilk.dev",
    siteName: "MediaPulse",
    locale: "tr_TR",
    type: "website",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr" className="dark">
      <head>
        <link
          rel="preload"
          href="/fonts/plus-jakarta-sans-latin-400.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/plus-jakarta-sans-latin-ext-400.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/plus-jakarta-sans-latin-600.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/bricolage-grotesque-latin.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/bricolage-grotesque-latin-ext.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased selection:bg-primary selection:text-primary-foreground">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "MediaPulse",
              alternateName: ["MediaPulse TR", "mediapulse.samilk.dev"],
              url: "https://mediapulse.samilk.dev/",
            }),
          }}
        />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-primary-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        >
          Ana içeriğe geç
        </a>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
