"use client";

import { useEffect } from "react";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";

import { MediaPulseLogo } from "@/components/mediapulse/logo";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-dvh flex-col justify-between bg-background p-6 text-foreground sm:p-10">
      <header className="flex items-center justify-between">
        <MediaPulseLogo
          onClick={() => {
            window.location.href = "/";
          }}
        />
        <span className="rounded-full border border-negative/40 bg-negative/10 px-3 py-1 font-mono text-xs text-negative">
          Uygulama Kesintisi
        </span>
      </header>

      <main className="mx-auto my-12 w-full max-w-lg">
        <div
          role="alert"
          className="rounded-2xl border border-border bg-card p-8 text-center shadow-2xl sm:p-10"
        >
          <div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl border border-negative/35 bg-negative/12 text-negative">
            <AlertTriangle className="size-6" aria-hidden="true" />
          </div>

          <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
            Sahne Yüklenemedi
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Beklenmeyen bir sorun oluştu
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Sayfa işlenirken geçici bir hata meydana geldi. İşlemi yeniden
            deneyebilir veya ana vitrine dönebilirsiniz.
          </p>
          {error.digest && (
            <p className="mt-2 font-mono text-[11px] text-muted-foreground">
              Hata Kodu: {error.digest}
            </p>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button type="button" onClick={() => reset()} className="h-10 px-5">
              <RefreshCw className="size-4" aria-hidden="true" />
              <span>Tekrar dene</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                window.location.href = "/";
              }}
              className="h-10 px-5"
            >
              <Home className="size-4" aria-hidden="true" />
              <span>Ana vitrine dön</span>
            </Button>
          </div>
        </div>
      </main>

      <footer className="text-center font-mono text-[11px] text-muted-foreground">
        © {new Date().getFullYear()} MediaPulse
      </footer>
    </div>
  );
}
