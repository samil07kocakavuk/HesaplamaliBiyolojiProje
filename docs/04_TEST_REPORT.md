# Test ve Kalite Güvencesi Raporu

## Test Stratejisi

- **Birim testleri:** Metin temizleme, yorum dedupe, Pydantic analiz şeması, kaynak URL doğrulama, cache anahtarı/TTL.
- **Adapter testleri:** TMDB, Trakt ve YouTube yanıtları `httpx.MockTransport` ile taklit edildi; gerçek ağ çağrısı yapılmadı.
- **API entegrasyon testi:** FastAPI uygulaması SQLite in-memory DB ve mock’lu dış API’lerle uçtan uca çalıştırıldı; ilk istek analiz üretti, ikinci istek cache’ten döndü ve dış çağrı sayısı artmadı.
- **Lint:** Ruff (`E`, `F`, `I`).
- **Gerçek API smoke:** Anahtarlar geldiğinde `scripts/spike_movie.py` ile tek film üzerinde manuel doğrulama yapılacak; CI’da ücretli dış API çağrısı yok.

## Çalıştırma Komutları

```bash
./.venv/Scripts/python.exe -m pytest tests/backend -q
./.venv/Scripts/python.exe -m ruff check src/backend tests scripts
cd src/frontend && npm run build
```

Gerçek API smoke (anahtarlar `.env` içinde doluysa):

```bash
./.venv/Scripts/python.exe scripts/spike_movie.py "Dune: Part Two" 2024
```

## Test Sonuçları

Son çalıştırma (2026-11-29):

- `pytest tests/backend -q` → **22 passed**
- `ruff check src/backend tests scripts` → **All checks passed**
- `py_compile` (backend + spike) → başarılı
- Frontend `npm run build` → **başarılı** (Next.js 16.4.6, webpack; `/` statik olarak üretildi)
- UI smoke (headless Chromium): ana sayfa, gerçek arama, sonuç ekranı ve hata durumu görsel olarak doğrulandı
- Gerçek TMDB/Trakt smoke → **başarılı**: “Dune: Part Two” için TMDB 18 review, Trakt 26 yorum; UI’da gerçek film araması görüldü
- Gerçek analiz hata yolu → TMDB + Trakt toplandı; Gemini anahtarı olmadığı için UI’da “GEMINI_API_KEY doldurulmalı” hatası doğru gösterildi
- Gerçek prompt ölçümü → 42 temiz yorum, **25.200 karakter / ~6.300 token**; Gemini çağrısı için makul boyut
- Gerçek Gemini analizi → **başarılı**: Türkçe, **4.4 saniye**, 8.275 token, 10 kaynak; sentiment positive, 3 övülen + 2 eleştirilen tema
- 3 kaynaklı gerçek analiz (Oppenheimer) → **73 yorum** (20 TMDB + 26 Trakt + 30 YouTube), **6.8 saniye**, 11.304 token, 3 platform
- YouTube toplam yorum limiti → 30 ile sınırlandı; adapter testi geçti
- UI gerçek sonuç ekranı → Türkçe özet, temalar ve kaynak linkleriyle görüldü
- UI 3 kaynak doğrulaması → Oppenheimer sonucunda **TMDB + Trakt + YouTube** kaynakları görüldü; süre 6.5 sn
- V3 UI (Dune) → **9 kaynak**, 71/71 etiket, %61/%23/%17, karar **İzle**, 14.6 sn; sınırlamalar ve aktif oy görüldü
- UI boş arama hatası → “Film bulunamadı” mesajı doğru gösterildi
- İngilizce analiz → spike’ta İngilizce özet/temalar üretildi; Türkçe UI ayrıca doğrulandı
- Cache hit → aynı film ikinci istekte **“Önbellekten getirildi”** olarak döndü
- V2 gerçek analiz (Oppenheimer) → **73/73 yorum etiketlendi**, %82 olumlu / %7 kararsız / %8 olumsuz, karar **İzle**, 14.4 sn, 15.841 token
- V2 UI (Dune) → 63/63 etiket, %54/%22/%24, karar **Kararsız**, 12.4 sn; spoiler toggle ve kime göre bölümleri görüldü
- Kaynak oylama → aynı ziyaretçi 👍 1 → 👎 1 olarak güncelledi; sayaçlar doğru
- Neon production branch → tablolar oluşturuldu; `/health` **200**, gerçek analiz **13.4 sn**, DB’de 1 analiz + 3 kaynak + 1 usage kaydı
- Maliyet (Gemini 3.5 Flash-Lite, ücretli tier) → **~$0.005-0.017/film**; ücretsiz tier’da **$0**
- YouTube kaynağı → 30 yorum/analiz ile sınırlandı; 3 kaynaklı UI doğrulandı
- Docker Compose config → geçerli
- `docker compose up --build -d` → **Postgres + backend + frontend çalıştı**
- Container `/health` → **200** (`db: ok`), frontend `http://localhost:3000` → **200**
- Frontend container görsel smoke → ana sayfa headless Chromium ile doğrulandı
- GitHub Actions → workflow hazır; push sonrası ilk yeşil koşu beklenecek
- Zorunlu dosya ve doküman başlıkları kontrolü → **OK**
- Gerçek TMDB/Trakt/YouTube/Gemini çağrısı → **doğrulandı**: 73 yorum, 3 platform, v2 analiz, oylama ve cache

Kapsanan davranışlar:

1. `/health` 200 ve beklenen gövde.
2. TMDB arama + review temizleme.
3. Trakt TMDB eşleşmesi + yorum alanları.
4. YouTube video arama + yorum alanları.
5. Yorum dedupe (kısa/URL’siz/tekrar).
6. Analiz promptunda film ve kaynak URL’leri.
7. Geçersiz kaynak URL’lerinin elenmesi.
8. Gemini JSON parse ve kullanım metadata’sı.
9. Geçersiz JSON’da `AnalysisError`.
10. SQLite cache round-trip ve TTL.
11. Mock’lu uçtan uca `POST /api/analyses` + cache hit.
12. `/health` DB başarılı/başarısız senaryoları.
13. Rate limit saatlik/günlük pencere testleri.
14. Admin usage endpoint yetkili/yetkisiz erişim.
15. Gemini 503 durumunda yedek modele geçiş.
16. YouTube toplam yorum sayısının 30 ile sınırlanması.
17. Kaynak oylarının eklenmesi/güncellenmesi ve sayaçlar.
18. İzleme kararı eşikleri: watch / skip / maybe.
19. Neon/Render `postgresql://` URL’sinin asyncpg URL’ye normalize edilmesi.
20. SQLite URL’sinin değişmeden kalması.
21. TMDB arama sonuçlarının vote_count’a göre sıralanması.

## Bilinen Kısıtlar

- Reddit resmi/public erişimi 403, archive API’leri rate-limitli; bu yüzden Reddit kaynağı yok, ayrıntı `docs/09_REDDIT.md`.
- Yüzdeler model etiketlemesine dayanır; `coverage` gösterilir ve tüm izleyicileri temsil ettiği iddia edilmez.
- YouTube Data API günlük kotası 10.000 unit; 1 film ~500-600 unit, demo için yeterli. Ağır kullanımda cache ve günlük limit devreye girer.
- Gemini model erişimi dalgalı: 2.5 yeni kullanıcıya kapalı, 3.6/3.8 zaman zaman 503; 3.5 Flash-Lite minimal thinking ile hızlı ve stabil çalıştı.
- Trakt/TMDB/YouTube yorum hacmi filme göre değişir; bazı filmlerde 20 yorum bulunamayabilir.
- Kaynak platformlar tüm izleyicileri temsil etmez; sonuçlar “kamusal yorumlara dayalı özet” olarak sunulur.
- Gemini çıktısı doğal dil olduğu için şema doğrulaması ve kaynak kesişimi zorunludur; yine de anlam hatası riski vardır.
- GitHub Actions henüz push edilmediği için uzak CI koşusu yok; workflow yerelde lint/test/build adımlarıyla uyumlu.
- Windows’ta Next.js native SWC binary’si yüklenemedi; build WASM fallback ile başarılı oldu. CI (Linux) native binary kullanacak.
- Rate limit ve günlük analiz limiti API’ye bağlandı; gerçek maliyet **~$0.005-0.017/film** (ücretli tier), ücretsiz tier’da **$0**.
