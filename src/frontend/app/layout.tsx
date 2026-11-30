import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MediaPulse — Film, dizi ve oyun yorumlarını anla",
  description:
    "Gerçek izleyici ve oyuncu yorumlarından, kaynaklarıyla birlikte film, dizi ve oyun analizi.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
