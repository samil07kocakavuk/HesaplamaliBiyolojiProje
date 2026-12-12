# YAPILACAKLAR

Son güncelleme: 2026-12-12

## Mevcut Durum

- `main` / `origin/main` eşit.
- Son commit: `3ecd9fd fix: bound catalog and discovery page loops`
- Son CI: ✅ https://github.com/samil07kocakavuk/HesaplamaliBiyolojiProje/actions/runs/48959666880
- Backend: 43 test geçiyor.
- Frontend: build + 2 Playwright E2E geçiyor.
- SonarCloud Quality Gate: OK.
- Yerel stack çalışıyor: http://localhost:3000
- Canlı deploy henüz yok.
- Detaylı arka plan: `docs/13_ROADMAP.md`

## 1. Şimdi Sıradaki — Canlıya Alma

- [ ] Deploy hedefini kesinleştir:
  - [ ] Backend: Render
  - [ ] Frontend: Vercel
  - [ ] PostgreSQL: Neon
- [ ] Backend ortam değişkenlerini gir:
  - [ ] `DATABASE_URL`
  - [ ] `TMDB_READ_TOKEN` veya `TMDB_API_KEY`
  - [ ] `TRAKT_CLIENT_ID`
  - [ ] `YOUTUBE_API_KEY`
  - [ ] `GEMINI_API_KEY`
  - [ ] `ADMIN_TOKEN`
  - [ ] `CORS_ORIGINS`
  - [ ] `GEMINI_WEB_SEARCH_ENABLED=false`
  - [ ] `HLTB_ENABLED=true`
- [ ] Frontend ortam değişkenini gir: `NEXT_PUBLIC_API_URL`
- [ ] Üretim veritabanı migration’ını çalıştır.
- [ ] `/health` canlıda 200 dönüyor mu doğrula.
- [ ] Canlı smoke testi:
  - [ ] Film kataloğu ve film analizi
  - [ ] Dizi kataloğu ve dizi analizi
  - [ ] Oyun kataloğu, oyun analizi ve HLTB süresi
  - [ ] Katalog “daha fazla yükle”
  - [ ] Tek geri bildirim
  - [ ] Cache hit
  - [ ] Kaynak metinlerinin görünmediğini kontrol et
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
- [ ] Fallback yaş açıklamasını “genel” olarak işaretle.
- [ ] İngilizce analizde Türkçe kalan yaş fallback’ini düzelt.
- [ ] TR’de platform yoksa US fallback kullanıldığını belirt.

## 5. Veri / Ürün İyileştirmeleri

- [ ] Katalogun “ilk 180 popüler + indirimler” sınırını kullanıcıya açıkla veya kapsamı genişlet.
- [ ] Film/dizi arama sonuçlarında analiz öncesi temel künye gösterilsin mi değerlendir.
- [ ] HLTB sürelerinin dil/yuvarlama biçimini netleştir.
- [ ] Eski `source_feedback` tablosunu üretim DB’sinden temizle.
- [ ] Daha güvenilir yaş nedeni kaynağı araştır.
- [ ] Web search kotası açılırsa `GEMINI_WEB_SEARCH_ENABLED=true` yap.
- [ ] Reddit için lisanslı sağlayıcı olmadan entegrasyon yapma.

## 6. Bilinçli Ertelenen

- [ ] Kullanıcı hesabı / kişiselleştirilmiş öneriler.
- [ ] Konsol mağazaları (PlayStation, Xbox, Nintendo).
- [ ] Epic Games Store.
- [ ] Sosyal özellikler.

## Yarın / Sıradaki Komut

```bash
cd HesaplamaliBiyolojiProje
git status --short --branch
docker compose ps
curl -s http://localhost:8000/health
```

Öncelik sırası: **deploy → canlı smoke → SUBMISSION/demo → kalıcı cache → bütçe/monitoring → test derinleştirme.**
