# Test ve Kalite Güvencesi Raporu

## Test Stratejisi

- **Birim testleri:** Metin temizleme, yorum dedupe, Pydantic analiz şeması, kategoriye duyarlı karar gerekçesi, Steam platform doğrulaması, cache anahtarı/TTL.
- **Adapter testleri:** TMDB film ve dizi arama/review/popular; Trakt film ve show yorumları; kategoriye duyarlı YouTube sorgusu; SteamSpy başlık + geliştirici/yayıncı araması, resmi StoreBrowse detay/fragman, featured katalog ve `GetAppReviews` yorumları; Gemini grounded web araştırması. Tümü `httpx.MockTransport` ile taklit edildi; testlerde gerçek ağ çağrısı yapılmaz.
- **Veritabanı testleri:** SQLite in-memory üzerinde film/dizi/oyun kimliklerinin ayrışması, cache round-trip ve TTL. Ayrıca eski PostgreSQL şemasından yeni şemaya idempotent migration ayrı bir veritabanında çalıştırıldı.
- **API entegrasyon testleri:** FastAPI uygulaması SQLite ve mock’lu dış API’lerle çalıştırıldı. Film akışı; ayrıca katalog, keşif rafları (`/api/shelves`), filtreli keşif (`/api/discover`), kişi/stüdyo önerileri (`/api/suggest`), dizi + oyun arama, oyun önizlemesi (fragman, PEGI, geliştirici/yayıncı, HLTB), analiz, oyun kaynakları, cache hit, opsiyonel JWT/Google OAuth kullanıcı hesabı (`/api/auth/*`), kişisel kütüphane/geçmiş (`/api/profile/*`), dizi yeni bölüm takibi ve kişisel öneri rafları doğrulandı.
- **Lint/typecheck:** Ruff (`E`, `F`, `I`); frontend `tsc --noEmit`.
- **Frontend E2E:** Playwright/Chromium; keşif rafları, zengin önizleme ve sıfır kaynak URL sızıntısı, oyun/tema/ülke seçici, geçici `503` hatasında otomatik yeniden deneme ve misafir gezintisinden `/auth` kayıt → `/profile` kütüphane/bölüm takibi/öneri panosuna geçiş akışı mock API ile doğrulanır.
- **Gerçek API smoke:** TMDB TV, Trakt show, Steam Store/Web API, YouTube ve Gemini gerçek anahtarlarla çalıştırıldı. CI’da ücretli dış API çağrısı yapılmaz.
- **UI smoke:** Playwright/Chromium ile kategori switch kataloğu, 30→60 sayfalama, posterli arama, karttan otomatik analiz, tek analiz oyu, kaynak metni olmaması ve kategoriye özel karar etiketleri doğrulandı. E2E testleri API’yi route mock ile çalıştırır; gerçek dış API çağrısı yapmaz.

## Çalıştırma Komutları

```bash
./.venv/Scripts/python.exe -m pytest tests/backend -q
./.venv/Scripts/python.exe -m ruff check src/backend tests scripts
cd src/frontend && npx tsc --noEmit && npm run build && npm run test:e2e
```

Gerçek API smoke (anahtarlar `.env` içinde doluysa):

```bash
./.venv/Scripts/python.exe scripts/spike_movie.py "Dune: Part Two" 2024
```

## Test Sonuçları

Son çalıştırma (2026-12-18):

- `pytest tests/backend -q` → **64 passed**, 1 Starlette deprecation warning
- `ruff check src/backend tests scripts` → **All checks passed**
- `npx tsc --noEmit` → **başarılı**
- `npm run build` → **başarılı** (Next.js 16.4.6, webpack; `/`, `/auth`, `/profile` statik üretildi; Windows SWC native binding uyarısı WASM fallback ile geçildi)
- `npm run test:e2e` → **4 passed** (Playwright/Chromium; keşif rafları/önizleme, oyun/tema/ülke seçici, 503 otomatik retry ve misafir → `/auth` → `/profile` tam kullanıcı yolculuğu)
- SonarCloud Quality Gate → **OK**; reliability/security/maintainability **1**, duplication **%0.6**, yeni bug/vulnerability **0**
- PostgreSQL migration testi → eski `media_items` şemasındaki film kaydı korundu; `source`, `external_id`, nullable `tmdb_id` ve `(category, source, external_id)` unique index oluştu; aynı sayısal ID ile dizi kaydı eklendi
- Gerçek kaynak smoke → TMDB TV “Breaking Bad” 8 review, Trakt show 30 yorum, Steam “ELDEN RING” 30 yorum; Steam detay yılı 2022
- Gemini Google Search grounding → mevcut API anahtarında **429 kota**; özellik varsayılan kapalı ve analiz akışını bloklamıyor
- Gerçek Gemini taste/detail smoke (Dune: Part Two) → 4 zevk eşleşmesi, yorum kaynaklı + genel bilgi detayları; **21.4 sn**, 17.131 token; kaynak uydurma elendi
- Benzer medya resolver → film önerileri TMDB araması + recommendations ile, oyun önerileri SteamSpy araması + StoreBrowse batch ile gerçek `external_id`/poster kayıtlarına çözüldü; 5 film ve 3 oyun testi geçti
- TMDB künye testi → tür, yaş 13+, içerik nedenleri, 167 dk süre ve TR platformları
- Steam künye testi → tür, PEGI 16, içerik nedenleri ve Steam platformu
- Gerçek Dune künyesi → 13+, Violence/Threat/Stressful Scenes/Fear, 167 dk, TV+/HBO Max; 18.7 sn
- Gerçek RDR2 künyesi → Action/Adventure, PEGI 18, Strong Language/Violence/Gambling, Steam; HLTB ana 50s 45dk, yan 84s 36dk, %100 196s 18dk
- Oyun önizleme regresyonu → Steam fragman URL'si, PEGI 16, FromSoftware geliştirici/yayıncı ve HLTB 60.1/101.4/136.3 saatleri tek yanıtta döndü
- Steam geliştirici araması → `FromSoftware` için yalnızca doğrulanmış FromSoftware oyunları döndü; `Unrelated Studio` elendi
- Dizi kişi filtresi → oyuncu/yaratıcı seçiminde tür, yıl, puan ve sıralama filtreleri uygulandı; `66633` için eski/yeni drama ayrımı doğrulandı
- Otomatik retry → ilk yanıt 503 olduğunda rafların ikinci denemede yüklendiği Playwright ile doğrulandı; Steam StoreBrowse 503 retry testi de geçti
- Haftalık raf → gelecek çıkışlı filmler 30 günlük pencere + `primary_release_date.lte` ile elendi; puan/vote eşiği ve klasik film kesimi uygulandı
- Sağlayıcı bağlantısı → BluTV artık Max’e değil BluTV’ye gidiyor; bilinmeyen sağlayıcılarda Google yerine TMDB bölge bağlantısı kullanılıyor
- Watchmode → TMDB ID eşlemesi ve TR/US kaynak ayrımı mock API testiyle doğrulandı
- Bölgesel künye ve yaş yerelleştirmesi → seçili ülke (`region`) analiz/künye isteklerine taşındı; TMDB watch provider’ları seçili bölgeye göre filtrelendi ve yaş derecesi fallback açıklamaları seçili dile yerelleştirildi
- Gemini bozuk JSON kurtarma → ilk yanıtta bozuk JSON döndüğünde otomatik retry ile geçerli analiz şemasına kurtarma doğrulandı
- Opsiyonel kullanıcı hesabı ve kişisel profil → kayıt, giriş, Google OAuth hesap bağlama, profil/şifre yenileme (`token_version`), auth rate limit, favori/izleme-oynama/tamamlanan listeleri, gizlilik kontrollü geçmiş, dizi bölüm takibi ve kişisel öneri rafları hem API hem Playwright E2E testleriyle doğrulandı
- Profil kütüphanesi → oyun kapakları 2:3 ortak kart çerçevesinde `object-contain` ile hizalandı
- Yayın filtresi → TMDB 2999 tarihli film ve Steam `coming_soon` oyunu katalog/arama sonucundan çıkarıldı
- Gerçek dizi analizi (Breaking Bad) → **58/58 yorum etiketlendi**, 9 kaynak (3 TMDB + 3 Trakt + 3 YouTube), **11.8 sn**, olumlu karar
- Gerçek oyun analizi (ELDEN RING) → **50/50 yorum etiketlendi**, 7 kaynak (4 Steam + 3 YouTube), **14.4 sn**, “Oyna” kararı; Steam + YouTube kaynakları UI’da görüldü
- UI kategori araması → “Dizi” ve “Oyun” seçimleri doğru endpoint’e gitti; Steam sonuçları listelendi
- Gerçek katalog → 58 film + 57 dizi + 42 Steam oyunu; 157 kart, posterler yüklendi; kategori switch’i tek grid’i değiştirdi
- Katalog kartına tıklama → Iron Man analizi otomatik başladı; sonuç ekranına kaydırıldı, **17.9 sn**, kaynaklar TMDB + Trakt + YouTube
- Görselli arama → “Dune” için 10 posterli sonuç; tüm görseller yüklendi
- Steam katalog filtresi → Fallout 1st (DLC), Steam Machine/Deck (donanım) ve geçersiz ürünler elendi; Cyberpunk 2077 / RDR2 / Baldur’s Gate 3 gibi gerçek oyunlar kaldı
- UI karar metni → “Topluluğun büyük kısmı bu filmi izlemeye/oyunu oynamaya değer buluyor” cümlesi; doğrudan “İzle/Oyna” etiketi yok
- UI tek geri bildirim → açıklamanın altında tek “Faydalı / Faydalı değil” oyu; kaynak URL’leri görünmüyor
- UI sonsuz katalog → ilk 30 kart, aşağı kaydırınca sunucudan 30 yeni kart geldi; “+ 30 … daha” ve otomatik yükleme çalıştı
- UI AI yükleme → analiz sırasında dönen orbit animasyonu ve durum metni göründü
- Gerçek RDR2 → “Bunu sevdiysen bunlara da şans ver” altında 4 poster (Witcher 3, GTA V, God of War, Ghost of Tsushima); karta tıklayınca Witcher 3 analizi ve loader çalıştı
- Oyun popülerlik sırası → ilk sayfa Apex Legends, Cyberpunk 2077, Red Dead Redemption 2, NARAKA, Baldur’s Gate 3…; Crosshair X ve Steam Deck/Machine elendi
- Oyun kapak oranı → 30/30 header görseli 460×215 kutuda yüklendi; boş yıl etiketi gösterilmiyor
- UI hata durumu → backend 502 döndüğünde kullanıcıya anlaşılır hata gösterildi; API anahtarı ekranda görünmedi
- Eski SQLite dev dosyası → yeni kolonlar yoksa `init_db.py` açık hata veriyor; üretim PostgreSQL otomatik migrate ediliyor

Kapsanan davranışlar:

1. `/health` 200 ve beklenen gövde.
2. TMDB film arama + review temizleme.
3. TMDB dizi arama + TV review.
4. Trakt film eşleşmesi + yorum alanları.
5. Trakt show eşleşmesi + show yorumları.
6. SteamSpy arama, StoreBrowse detay/fragman ve `GetAppReviews` yorumları.
7. Steam 429’unun kaynak hatası olarak raporlanması.
8. YouTube video arama + yorum alanları.
9. YouTube sorgusunun kategori etiketi içermesi.
10. Yorum dedupe (kısa/URL’siz/tekrar).
11. Kategoriye duyarlı analiz promptu (film/dizi/oyun).
12. Geçersiz kaynak URL’lerinin elenmesi.
13. Steam kaynak URL’sinin kabul edilmesi.
14. Gemini JSON parse ve kullanım metadata’sı.
15. Geçersiz JSON’da `AnalysisError`.
16. SQLite cache round-trip ve TTL.
17. Film/dizi/oyun kimliklerinin aynı sayısal ID ile çakışmaması.
18. Mock’lu uçtan uca film `POST /api/analyses` + cache hit.
19. Mock’lu uçtan uca dizi + oyun analizi ve oyun Steam kaynağı.
20. `/health` DB başarılı/başarısız senaryoları.
21. Rate limit saatlik/günlük pencere testleri.
22. Admin usage endpoint yetkili/yetkisiz erişim.
23. Gemini 503 durumunda yedek modele geçiş.
24. YouTube toplam yorum sayısının 30 ile sınırlanması.
25. Analiz oyunun eklenmesi/güncellenmesi ve sayaçlar; kaynak oyu UI’dan kaldırıldı.
26. Karar eşikleri: watch / skip / maybe.
27. Oyun karar gerekçesinde “oyuncu” dilinin kullanılması.
28. Neon/Render `postgresql://` URL’sinin asyncpg URL’ye normalize edilmesi.
29. TMDB arama sonuçlarının vote_count’a göre sıralanması.
30. Katalog adapter’ları: TMDB popular film/dizi görselleri, SteamSpy popüler oyunlar ve CheapShark yedek sayfaları.
31. `/api/catalog` entegrasyonu: kategori, offset/limit, görsel URL’leri, next_offset ve has_more.
32. Katalog kartından analiz başlatma ve sonuç ekranına kaydırma (UI smoke).
33. Grounded web yanıtından yalnızca citation’da bulunan URL’lerin kabul edilmesi.
34. Web araştırması 429 kotasında `WebResearchError` ve analiz devamlılığı.
35. Web kaynak platformunun Pydantic analiz şemasında kabul edilmesi.
36. Taste guidance ve rewatch detail şeması; kaynağı olmayan “comments” detayının elenmesi.
37. Benzer medya çözümleme: film/dizi TMDB araması + recommendations, oyun SteamSpy araması + StoreBrowse; poster ve external_id.
38. Benzer medya kartlarının tıklanabilir analiz akışına bağlanması (UI smoke).
39. Gelecek tarihli TMDB ve `coming_soon` Steam içeriklerinin filtrelenmesi.
40. Sayfalı katalog: offset/limit, next_offset ve has_more davranışı.
41. CheapShark katalog filtresi: gelecek tarih, Steam Deck/Machine ve soundtrack kayıtlarının elenmesi.
42. Gemini’nin alternatif `description/url` alanlarının rewatch detaylarına normalize edilmesi; şema hatasının analizi düşürmemesi.
43. TMDB künyesi: tür, yaş derecesi/nedenleri, süre, sezon/bölüm, izleme platformları.
44. Steam künyesi: tür, PEGI/ESRB yaş derecesi, içerik nedenleri ve platform.
45. Keşif rafları, kişi/stüdyo önerileri, ödül filtreleri, anahtar kelime çeviri önbelleği (`cached_payloads`) ve zengin önizleme (`/api/shelves`, `/api/suggest`, `/api/discover`, `/api/preview`).
46. Watchmode yasal bölgesel izleme sağlayıcıları ve API anahtarı yokken güvenli fallback.
47. Opsiyonel kullanıcı kimlik doğrulaması: e-posta/şifre kayıt-giriş, Google OAuth hesap oluşturma/eşleme, profil güncelleme, şifre değişiminde `token_version` rotasyonu ve auth rate limit.
48. Kişisel kütüphane ve geçmiş: misafir erişimini bozmadan `/api/profile/library`, `/api/profile/favorites` ve kapatılabilir/silinebilir `/api/profile/history` yönetimi.
49. Kişiselleştirme: favori dizilerde yeni/yaklaşan bölüm bildirimleri (`/api/profile/episodes`) ve kütüphane/geçmiş tabanlı öneri rafları (`/api/profile/recommendations`).
50. Bozuk Gemini JSON çıktısında otomatik yeniden denemeyle kurtarma.
51. Seçili bölgeye (`region`) duyarlı TMDB izleme sağlayıcıları ve seçili dile göre yerelleştirilmiş yaş derecesi fallback metinleri.
52. Misafir gezintisi → favori tıklamasında `/auth` yönlendirmesi → kayıt sonrası bekleyen favorinin otomatik kaydı ve `/profile` panosu E2E akışı.

## Bilinen Kısıtlar

- Steam anonim review endpoint’i anahtarsız daha düşük rate limit uygular; 429 durumunda analiz kaynak hatası gösterir.
- Steam arama sonuçları SteamSpy indeksi + StoreBrowse batch ile doğrulanır. Oyun kataloğunun ilk 6 sayfası SteamSpy popüler listelerinden, sonrası CheapShark Steam fırsatlarından gelir. Başlık filtresi, Steam AppID ve çıkış tarihi kullanılır. Popüler listelerde yıl boş kalabilir; CheapShark resmi Steam API’si değildir ve yalnızca indirimdeki oyunları kapsar.
- Oyun analizi Steam + YouTube ile sınırlıdır; konsol mağazaları (PlayStation/Xbox/Nintendo) ve Epic Store kapsam dışıdır.
- Dizi analizi TMDB TV + Trakt show + YouTube ile sınırlıdır; sezon bölümü bazlı ayrım yapılmaz.
- Eski yerel SQLite dosyası yeni şemaya otomatik taşınmaz; dosyanın silinip `scripts/init_db.py` ile yeniden oluşturulması gerekir. Üretim PostgreSQL migration’ı otomatiktir.
- Yüzdeler model etiketlemesine dayanır; `coverage` gösterilir ve tüm izleyicileri/oyuncuları temsil ettiği iddia edilmez.
- Gemini doğal dil çıktısı için şema ve kaynak kesişimi doğrulanır; anlam/uygunluk hatası riski devam eder. Prompt neutral wording istese de model çıktısı otomatik olarak sansürlenmez.
- Gemini Google Search grounding mevcut anahtarda 429 döndürdü; web araştırması varsayılan kapalı. Uygun kota/billing açıldığında `GEMINI_WEB_SEARCH_ENABLED=true` ile devreye girer. Web görüşleri model özeti olduğu için ham kullanıcı yorumu değildir.
- Taste eşleşmeleri ve `basis="general"` rewatch detayları modelin genel bilgisine dayanır; yorum kaynağı değildir ve UI’da ayrıca etiketlenir. Model yanlış benzerlik/detay üretebilir.
- Çıkış tarihi bilinmeyen veya gelecekte olan içerikler gösterilmez; bu özellikle yeni duyurulmuş yapımları katalogdan çıkarır.
- YouTube Data API günlük kotası 10.000 unit; 1 analiz ~500-600 unit. Ağır kullanımda cache ve günlük limit devreye girer.
- Gemini model erişimi dalgalı; 3.5 Flash-Lite minimal thinking kullanılıyor.
- Trakt/TMDB/Steam/YouTube yorum hacmi içeriğe göre değişir; bazı niş içeriklerde 20 yorum bulunamayabilir.
- Windows’ta Next.js native SWC binary’si yüklenemiyor; build WASM fallback ile başarılı. CI (Linux) native binary kullanacak.
- Canlı deploy ve gerçek ekip bilgileri bu çalışma kapsamında güncellenmedi; `SUBMISSION.json` placeholder alanları kullanıcı onayı/deploy sonrası doldurulacak.
