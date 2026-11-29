import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MediaPulse — Film izleyici yorumlarını anla",
  description:
    "Gerçek izleyici yorumlarından, kaynaklarıyla birlikte film analizi.",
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
