# MediaPulse — Kalan İşler ve Devam Planı

Son güncelleme: 2026-12-12

## Mevcut Durum

- Son commit: `3ecd9fd fix: bound catalog and discovery page loops`
- `main` = `origin/main`; çalışma ağacı temiz.
- Son CI: ✅ `https://github.com/samil07kocakavuk/HesaplamaliBiyolojiProje/actions/runs/48959666880`
- Backend: **43 test geçiyor**, Ruff temiz.
- Frontend: TypeScript/Next build başarılı; **2 Playwright E2E** geçiyor.
- SonarCloud Quality Gate: **OK**.
- Yerel Docker stack çalışıyor: `http://localhost:3000`, `http://localhost:8000/health`.
- Özellikler: yeni sidebar/raflar/bento UI, film/dizi/oyun keşfi, katalog, önizleme, analiz, tek geri bildirim, künye/HLTB.
- Kaynak URL’leri UI’da gösterilmiyor.
- Web araştırması mevcut anahtarda 429 nedeniyle kapalı; Reddit erişimi yok.
- **Eksik P0:** canlı deploy, gerçek `SUBMISSION.json` URL’leri, demo videosu ve teslim paketi.

## P0 — Teslimden Önce

- [ ] Canlı deployment tamamla ve `/health` doğrula.
- [ ] Film/dizi/oyun, katalog, önizleme, HLTB ve tek oy smoke testlerini canlıda çalıştır.
- [ ] `SUBMISSION.json` içindeki deploy/demo/öğrenci/rol alanlarını gerçek bilgilerle doldur.
- [ ] Demo videosunu yükle.
- [ ] `repo_bundle.txt`, `git_history.txt` ve teslim zip’ini üret.

## P1 — Teknik Dayanıklılık

### Kalıcı cache ve fallback

- [ ] Katalog state’ini process belleğinden PostgreSQL/Redis TTL cache’e taşı.
- [ ] HLTB sonuçlarını ayrı TTL cache’e al; aynı oyun tekrar analiz edilince 4–8 saniye beklenmesin.
- [ ] TMDB künyesi ve watch providers yanıtlarını cache’le.
- [ ] Harici kaynak kesintisinde son bilinen cache’i “stale” olarak kullan.
- [ ] Katalog kaynağı hata verirse kullanıcıya sessiz boş liste yerine cache/fallback göster.

Kabul: Aynı katalog sayfası/aynı oyun ikinci kez istendiğinde harici çağrı yapılmıyor; kaynak kesintisinde son veri gösterilebiliyor.

### Harici kaynak dayanıklılığı

- [ ] SteamSpy/CheapShark/Steam search/HLTB için retry + backoff + circuit breaker.
- [ ] Rate-limit (429/403) durumunda kaynak bazlı devre dışı bırakma ve otomatik toparlanma.
- [ ] Popüler oyun listelerinde boş kalan çıkış yılını cache’li AppDetails ile doldur.
- [ ] HLTB eşleşmesini Steam AppID/alternatif başlıkla doğrula; yanlış oyun eşleşmesini engelle.

### Maliyet ve bütçe

- [ ] `DAILY_BUDGET_USD` ayarını gerçekten uygula.
- [ ] Gemini token kullanımından `cost_usd_ticks` hesapla; şu an her yerde `0`.
- [ ] Admin usage ekranındaki maliyet/token değerlerini gerçek verilerle doldur.
- [ ] Bütçe aşımında analizleri durdur ve anlaşılır HTTP hatası dön.

### Gözlemlenebilirlik

- [ ] Kaynak bazlı latency/error sayaçları ekle.
- [ ] `/health` yanına opsiyonel `deep` kontrol: TMDB/Steam/HLTB erişimi.
- [ ] Katalog/HLTB art arda fail ederse log alarmı üret.
- [ ] Structured log alanlarını deploy ortamında doğrula.

### Test ve kalite

- [ ] Gerçek backend + frontend + test DB ile mock’suz entegrasyon smoke testi ekle.
- [ ] Playwright testlerine künye paneli, benzer kart tıklaması ve mobil viewport ekle.
- [ ] CI’da frontend Docker image build’ini de çalıştır (şu an yalnızca backend image build var).
- [ ] `/api/catalog` offset/has_more için otomatik API testi ekle.
- [ ] Mobil klavye/erişilebilirlik ve `prefers-reduced-motion` kontrolü yap.

## P2 — Veri ve Ürün Kalitesi

- [ ] Yaş derecesinin hangi ülkeden geldiğini göster (`TR`, `US`, `DE` vb.).
- [ ] Yaş nedeni descriptor’ı yoksa üretilen fallback açıklamayı “genel” olarak işaretle.
- [ ] İngilizce analizde Türkçe kalan yaş fallback metnini yerelleştir.
- [ ] İzleme platformu sonucu TR’de yoksa US fallback kullanıldığını belirt.
- [ ] Popüler oyun listelerinde çıkış yılı boşsa gösterimini düzelt.
- [ ] Katalog ilk 180 oyun sonrası CheapShark indirim listesine düşüyor; kapsamı kullanıcıya açıkça söyle veya alternatif popüler kaynak ekle.
- [ ] Film/dizi arama sonuçlarında analiz öncesi temel künye gösterilsin mi değerlendir.
- [ ] HLTB ana/yan/%100 sürelerinin dil ve yuvarlama biçimini netleştir.
- [ ] Eski `source_feedback` tablosu artık kodda yok; üretim DB’sinde orphan tablo temizliği planla.
- [ ] Film/dizi yaş nedenleri için daha güvenilir bir kaynak (ör. lisanslı/region descriptor API) araştır.

## P3 — Opsiyonel / Bilinçli Ertelenen

- [ ] Google Search grounding kotası/billing açılırsa `GEMINI_WEB_SEARCH_ENABLED=true` ile web görüşlerini etkinleştir.
- [ ] Reddit için lisanslı veri sağlayıcısı veya resmi anlaşma olmadan entegrasyon yapma.
- [ ] Konsol mağazaları (PlayStation/Xbox/Nintendo), Epic Games Store.
- [ ] Kullanıcı hesabı, kişiselleştirilmiş öneriler, sosyal özellikler.

## Bilinen Riskler

- SteamSpy/CheapShark/HLTB resmi API değildir; rate-limit ve ToS değişebilir.
- HLTB sorgusu yavaş olabilir; timeout’ta süre alanı boş kalır.
- TMDB yaş descriptor’ları her yapımda yok; fallback açıklama genel niteliktedir.
- LLM’in benzer yapım/detay önerileri genel bilgiye dayanır; doğrulanmış kaynak değildir.
- Katalog state’i in-memory olduğu için çoklu worker’da tutarsız olabilir.
- Web araması mevcut anahtarda 429; Reddit erişimi kapalı.
- Yeni commit push edilmeden CI sonucu kesin değildir.

## Yarın Başlangıç Sırası

1. `git status` + `git log -1` → son commit’i doğrula.
2. `git push origin main` → CI’yı izle.
3. CI yeşilse deploy hedefini seç ve canlı smoke yap.
4. Sonra P1’den **kalıcı cache** ve **maliyet/bütçe** işlerine geç.
5. En son P2 veri kalitesi ve teslim paketi.

## Hızlı Komutlar

```bash
cd HesaplamaliBiyolojiProje
git status --short --branch
./.venv/Scripts/python.exe -m pytest tests/backend -q
./.venv/Scripts/python.exe -m ruff check src/backend tests scripts
cd src/frontend && npx tsc --noEmit && npm run build && npm run test:e2e
cd ../.. && docker compose ps
curl -s http://localhost:8000/health
```

Not: `.env`, `dev.db` ve `submission/` Git dışındadır. Commit/push öncesi secret taraması yapılmalıdır.
