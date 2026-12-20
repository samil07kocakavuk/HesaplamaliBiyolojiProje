# Deploy Planı

## 1. PostgreSQL — Neon

1. Neon’da proje oluştur.
2. Connection string’i **olduğu gibi** kopyala (`postgresql://...?...sslmode=require`).
3. `DATABASE_URL` olarak Render/HF Space’e gir. Uygulama bunu otomatik olarak `postgresql+asyncpg://...?ssl=require` biçimine normalize eder.

Alternatif olarak repo kökünde Neon CLI ile proje bağlanabilir:

```bash
npx --yes neon@latest init -y --org-id <org-id> --project-id <project-id> --branch production --services postgres
npx --yes neon@latest deploy
```

Bu komut `neon.ts` oluşturur ve `DATABASE_URL`’i `.env`’e çeker; `.neon` gitignore’dadır.

## 2. Backend — Render

- New → Web Service → repo bağla.
- Runtime: Docker.
- Dockerfile: `Dockerfile` (repo kökü).
- Health check path: `/health`.
- Alternatif olarak repo kökündeki `render.yaml` Blueprint’i kullanılabilir; secret alanları `sync: false` olduğu için Render panelinden doldurulur.
- Ortam değişkenleri:
  - `DATABASE_URL` (Neon connection string; harici PostgreSQL URL’si verildiğinde container otomatik olarak onu kullanır)
  - `TMDB_READ_TOKEN` veya `TMDB_API_KEY`
  - `TRAKT_CLIENT_ID`
  - `YOUTUBE_API_KEY`
  - `GEMINI_API_KEY`
  - `GEMINI_MODEL` (`gemini-3.5-flash-lite`) ve `GEMINI_FALLBACK_MODELS` (`gemini-3.1-flash-lite`)
  - `GEMINI_WEB_SEARCH_ENABLED=false` ve `HLTB_ENABLED=true`
  - `ADMIN_TOKEN` (rastgele güçlü değer)
  - `AUTH_SECRET_KEY` (üretim JWT imzası için rastgele güçlü değer; `render.yaml` ile otomatik üretilir)
  - `CORS_ORIGINS=https://<vercel-domain>`
  - `RATE_LIMIT_PER_HOUR`, `RATE_LIMIT_PER_DAY`, `DAILY_ANALYSIS_LIMIT`
  - Opsiyonel: `GOOGLE_CLIENT_ID` (Google ile giriş için), `WATCHMODE_API_KEY` (bölgesel izleme platformları için)
- Container başlarken başlangıç betiği tabloları oluşturur/günceller ve uvicorn’u `$PORT` ile başlatır.
- Free plan uyku moduna girebilir; ilk istek 30–60 sn sürebilir.

## 3. Frontend — Vercel

- Add New Project → aynı repo.
- Root Directory: `src/frontend`.
- Framework: Next.js.
- Environment:
  - `NEXT_PUBLIC_API_URL=https://<render-backend-domain>`
  - Opsiyonel: `NEXT_PUBLIC_GOOGLE_CLIENT_ID=<google-oauth-client-id>` (Google ile giriş açılacaksa)
- Deploy.
- Vercel domainini backend `CORS_ORIGINS` değerine ekle; backend’i yeniden deploy et.

## 4. Deploy sonrası kontrol

```bash
curl -i https://<backend>/health
curl -i "https://<backend>/api/search?category=movie&q=Dune"
curl -i "https://<backend>/api/search?category=series&q=Breaking%20Bad"
curl -i "https://<backend>/api/search?category=game&q=Elden%20Ring"
```

- [ ] `/health` 200 ve `db: ok`
- [ ] Frontend canlı URL açılıyor
- [ ] Film, dizi ve oyun arama çalışıyor
- [ ] Analiz gerçek yorumlarla dönüyor
- [ ] Film/dizi “İzle”, oyun “Oyna” kararı doğru etiketleniyor
- [ ] Tek analiz geri bildirimi çalışıyor; kaynak URL’leri görünmüyor
- [ ] Aynı içerik ikinci kez cache’ten dönüyor
- [ ] Rate limit/ bütçe limiti çalışıyor
- [ ] GitHub Actions yeşil
- [ ] `SUBMISSION.json` gerçek URL’lerle güncellendi

## 5. Secret hijyeni

- `.env` commit edilmez.
- Render/Vercel env değişkenleri kullanılır.
- API anahtarı frontend’e verilmez.
- Key sızarsa xAI/Google/TMDB/Trakt konsolundan iptal edilir.
