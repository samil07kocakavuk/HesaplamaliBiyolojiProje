"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="tr" className="dark">
      <body className="flex min-h-dvh items-center justify-center bg-[#121212] p-6 text-[#ededeb] antialiased">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl border border-[#ededeb]/10 bg-[#18181b] p-8 text-center shadow-2xl"
        >
          <p className="font-mono text-xs tracking-widest text-[#9b9ba3] uppercase">
            Kritik Sistem Hatası
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">
            MediaPulse geçici olarak yanıt veremiyor
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#9b9ba3]">
            Uygulama başlatılırken beklenmeyen bir sorun oluştu. Lütfen sayfayı
            yenileyerek tekrar deneyin.
          </p>
          {error.digest && (
            <p className="mt-2 font-mono text-[11px] text-[#71717a]">
              Ref: {error.digest}
            </p>
          )}
          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => reset()}
              className="rounded-lg bg-[#ededeb] px-5 py-2.5 text-xs font-semibold text-[#141416] cursor-pointer"
            >
              Yeniden Yükle
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
