# YAPILACAKLAR

Son güncelleme: 2026-12-20

## Mevcut Durum

- Aktif geliştirme dalı: `testing-and-reorganization` (son commit: `2384957 feat(ui): pass active region to analysis requests and close preview with Escape`); canlıya alma öncesi `main` ile birleştirilecek.
- Backend: **64 test** (`tests/backend`), Ruff temiz.
- Frontend: TypeScript + Next.js build + **4 Playwright E2E** testi (keşif rafları/önizleme, tema/ülke seçici, otomatik 503 retry, misafir → `/auth` → `/profile` kullanıcı yolculuğu).
- Tamamlanan son kapsam: keşif rafları (`/api/shelves`), filtreli keşif (`/api/discover`), zengin önizleme (`/api/preview`), `cached_payloads` TTL önbelleği, yasal bölgesel Watchmode + TMDB sağlayıcıları, opsiyonel kullanıcı hesabı (e-posta/şifre + Google OAuth), kişisel kütüphane/geçmiş/yeni bölüm takibi/kişisel öneri rafları, bozuk Gemini JSON yanıtlarında otomatik retry, çok dilli yaş derecesi fallback yerelleştirmesi ve KVKK/gizlilik metni uyumu.
- SonarCloud Quality Gate: OK.
- Canlı deploy henüz yok.
- Detaylı arka plan: `docs/13_ROADMAP.md`

## 1. Şimdi Sıradaki — Canlıya Alma

- [ ] `testing-and-reorganization` dalını `main` ile birleştirip CI koşusunu doğrula.
- [ ] Deploy hedefini kesinleştir:
  - [ ] Backend: Render (`backend` Docker hedefi) veya Hugging Face Spaces
  - [ ] Frontend: Vercel (`src/frontend`)
  - [ ] PostgreSQL: Neon
- [ ] Backend ortam değişkenlerini gir:
  - [ ] `DATABASE_URL`
  - [ ] `TMDB_READ_TOKEN` veya `TMDB_API_KEY`
  - [ ] `TRAKT_CLIENT_ID`
  - [ ] `YOUTUBE_API_KEY`
  - [ ] `GEMINI_API_KEY`
  - [ ] `ADMIN_TOKEN`
  - [ ] `AUTH_SECRET_KEY` (üretim için güçlü rastgele değer)
  - [ ] `CORS_ORIGINS`
  - [ ] `GEMINI_WEB_SEARCH_ENABLED=false`
  - [ ] `HLTB_ENABLED=true`
  - [ ] Opsiyonel: `GOOGLE_CLIENT_ID`, `WATCHMODE_API_KEY`
- [ ] Frontend ortam değişkenini gir: `NEXT_PUBLIC_API_URL` (Google OAuth açıksa `NEXT_PUBLIC_GOOGLE_CLIENT_ID`)
- [ ] Üretim veritabanı şema başlangıcını/migration’ını doğrula.
- [ ] `/health` canlıda 200 dönüyor mu doğrula.
- [ ] Canlı smoke testi:
  - [ ] Film, dizi ve oyun rafları / filtreli keşif / önizleme paneli
  - [ ] Film, dizi ve oyun AI yorum analizi + oyunlarda HLTB süresi
  - [ ] Katalog / keşif “daha fazla yükle”
  - [ ] Tek geri bildirim oyu
  - [ ] Cache hit
  - [ ] Kaynak URL’lerinin analiz ekranında görünmediğini kontrol et
  - [ ] Misafir gezintisi + opsiyonel kayıt/giriş ve kütüphane/favori ekleme
  - [ ] Yetersiz yorum / hata senaryosu

## 2. Canlı Sonrası Teslim

- [ ] `SUBMISSION.json` güncelle:
  - [ ] `live_url`
  - [ ] `health_endpoint`
  - [ ] `ci_run_url` → son yeşil run
  - [ ] `demo_video_url`
  - [ ] ekip `student_id` ve `role`
- [ ] 3–5 dakikalık demo videosu çek:
  - [ ] İlk 20 saniyede canlı URL
  - [ ] Ana kullanıcı akışı
  - [ ] Hata/çakışma senaryosu
  - [ ] Yeşil GitHub Actions ekranı
  - [ ] Proje dizini + AI çalışma ortamı
- [ ] `repo_bundle.txt` üret.
- [ ] `git_history.txt` üret.
- [ ] `EkipAdi_Teslim.zip` içine üç dosyayı koy:
  - [ ] `SUBMISSION.json`
  - [ ] `repo_bundle.txt`
  - [ ] `git_history.txt`

## 3. Teknik Dayanıklılık

- [ ] Katalog state’ini kalıcı cache’e taşı (PostgreSQL/Redis, TTL).
- [ ] HLTB sonuçlarını cache’le; aynı oyun tekrarında bekleme olmasın.
- [ ] TMDB künyesi ve platform sonuçlarını cache’le.
- [ ] Harici kaynak kesintisinde son cache’i fallback olarak göster.
- [ ] SteamSpy/CheapShark/Steam/HLTB için retry + backoff + circuit breaker.
- [ ] Popüler oyunlarda boş çıkış yılını cache’li AppDetails ile doldur.
- [ ] HLTB eşleşmesini doğrula; yanlış oyun eşleşmesini engelle.
- [ ] `DAILY_BUDGET_USD` ayarını gerçekten uygula.
- [ ] Gemini token kullanımından gerçek `cost_usd_ticks` hesapla.
- [ ] Admin usage ekranındaki maliyet/token değerlerini gerçekleştir.
- [ ] Kaynak bazlı latency/error metrikleri ekle.
- [ ] Derin health kontrolü ekle (DB + TMDB + Steam + HLTB).
- [ ] Katalog/HLTB sürekli fail ederse alarm üret.

## 4. Test ve Kalite

- [ ] Mock’suz backend + frontend + test DB entegrasyon smoke testi.
- [ ] Playwright’a künye paneli ve benzer kart tıklaması ekle.
- [ ] Playwright’a mobil viewport ekle.
- [ ] CI’da frontend Docker image build’ini de çalıştır.
- [ ] `/api/catalog` offset / `has_more` API testi ekle.
- [ ] Klavye erişilebilirliği ve `prefers-reduced-motion` kontrolü.
- [ ] Yaş derecesinin ülkesini göster.
- [x] Fallback yaş açıklamasını seçili dile yerelleştir ve seçili TMDB izleme bölgesini uygula.
- [ ] TR’de platform yoksa US fallback kullanıldığını belirt.

## 5. Veri / Ürün İyileştirmeleri

- [ ] Katalogun “ilk 180 popüler + indirimler” sınırını kullanıcıya açıkla veya kapsamı genişlet.
- [ ] Film/dizi arama sonuçlarında analiz öncesi temel künye gösterilsin mi değerlendir.
- [ ] HLTB sürelerinin dil/yuvarlama biçimini netleştir.
- [ ] Eski `source_feedback` tablosunu üretim DB’sinden temizle.
- [ ] Daha güvenilir yaş nedeni kaynağı araştır.
- [ ] Web search kotası açılırsa `GEMINI_WEB_SEARCH_ENABLED=true` yap.
- [ ] Reddit için lisanslı sağlayıcı olmadan entegrasyon yapma.

## 6. Bilinçli Kapsam Dışı (PRD ile Uyumlu)

- Konsol mağazaları (PlayStation, Xbox, Nintendo).
- Epic Games Store.
- Kullanıcılar arası sosyal ağ özellikleri (takipleşme, mesajlaşma, herkese açık akış) ve ödeme/abonelik sistemi.
  *(Not: Opsiyonel bireysel kullanıcı hesabı, kişisel kütüphane, yeni bölüm takibi ve kişiselleştirilmiş öneri rafları MVP kapsamında tamamlandı.)*

## Yarın / Sıradaki Komut

```bash
cd HesaplamaliBiyolojiProje
git status --short --branch
docker compose ps
curl -s http://localhost:8000/health
```

Öncelik sırası: **deploy → canlı smoke → SUBMISSION/demo → kalıcı cache → bütçe/monitoring → test derinleştirme.**
