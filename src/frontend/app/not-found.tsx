import Link from "next/link";
import { ArrowLeft, Film } from "lucide-react";

import { MediaPulseLogo } from "@/components/mediapulse/logo";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col justify-between bg-background p-6 text-foreground sm:p-10">
      <header className="flex items-center justify-between">
        <Link href="/" aria-label="MediaPulse ana sayfası">
          <MediaPulseLogo />
        </Link>
        <span className="rounded-full border border-border bg-card px-3 py-1 font-mono text-xs text-muted-foreground">
          HTTP 404
        </span>
      </header>

      <main className="mx-auto my-12 w-full max-w-lg">
        <div className="rounded-2xl border border-border bg-card p-8 text-center shadow-2xl sm:p-10">
          <div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl border border-border bg-secondary text-foreground">
            <Film className="size-6" aria-hidden="true" />
          </div>

          <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
            Kayıp Kare · 404
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Aradığınız sayfa vizyonda değil
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Ulaşmaya çalıştığınız bağlantı kaldırılmış, taşınmış veya hatalı
            yazılmış olabilir. Ana vitrine dönerek film, dizi ve oyun
            raflarına göz atmaya devam edebilirsiniz.
          </p>

          <div className="mt-7 flex justify-center">
            <Link
              href="/"
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>Ana vitrine dön</span>
            </Link>
          </div>
        </div>
      </main>

      <footer className="text-center font-mono text-[11px] text-muted-foreground">
        © {new Date().getFullYear()} MediaPulse · Bağımsız İzleyici ve Oyuncu
        Yorum Analiz Platformu
      </footer>
    </div>
  );
}
