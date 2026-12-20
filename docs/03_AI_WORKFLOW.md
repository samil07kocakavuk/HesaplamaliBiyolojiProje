# Yapay Zeka Kullanım ve Hata Günlüğü

## Kullanılan YZ Araçları

- **Kodlama asistanı (bu oturum):** proje iskeleti, FastAPI adapter’ları, testler, kategori desteği ve dokümantasyon.
- **ChatGPT/Grok plan taslakları:** kullanıcı tarafından sağlanan ilk ürün planları; ekip tarafından elenerek resmi API’li MVP’ye daraltıldı.
- **Gemini API:** ürünün yorum özetleme katmanı; gerçek anahtarla film, dizi ve oyun analizleri çalıştırıldı.

## Başarılı Prompt Örnekleri

### 2026-11-29 — Veri kaynaklarını adapter’lara ayırma

- **Amaç:** TMDB, Trakt ve YouTube çağrılarını tek dosyalık spike’tan test edilebilir modüllere taşımak.
- **Prompt özeti:** “Her kaynak için httpx.AsyncClient alan bir adapter yaz; hata durumunda anlamlı exception fırlat; httpx.MockTransport ile test et.”
- **YZ çıktısı:** `integrations/tmdb.py`, `trakt.py`, `youtube.py` ve `tests/backend/test_sources.py`.
- **İnsan incelemesi:** Trakt’ın `search/tmdb/{id}` ve `movies/{id}/comments` akışı; YouTube’da 403 (yorum kapalı) durumunun atlanması kontrol edildi.
- **Sonuç:** 3 adapter testi geçti.

### 2026-11-29 — Cache ve API akışı

- **Amaç:** Aynı film + dil için PostgreSQL cache ve mock’lu uçtan uca API testi.
- **Prompt özeti:** “SQLAlchemy async modelleri, TTL cache servisi ve FastAPI route’larını yaz; dış API’leri httpx.MockTransport ile taklit et.”
- **YZ çıktısı:** `db.py`, `services/cache.py`, `api.py`, `tests/backend/test_api.py`.
- **İnsan incelemesi:** Cache hit’te TMDB’ye bile gidilmemesi için önce `tmdb_id` ile DB kontrolü eklendi; kaynak URL doğrulaması test edildi.
- **Sonuç:** API testi ve cache testi geçti.

### 2026-11-29 — Kaynak doğrulama

- **Amaç:** Gemini’nin uydurduğu URL’leri elemek.
- **Prompt özeti:** “Pydantic şeması kur; her aspect’in source_urls alanını toplanan gerçek URL’lerle kesiştir; geçersizleri at.”
- **YZ çıktısı:** `analysis.py` ve `tests/backend/test_analysis.py`.
- **Sonuç:** Geçersiz URL’lerin elendiği test geçti.

### 2026-11-29 — Gerçek 3 kaynaklı analiz

- **Amaç:** TMDB + Trakt + YouTube yorumlarını Gemini ile uçtan uca doğrulamak.
- **Prompt özeti:** “Bu 73 yorumu kullanarak genel eğilim, övülen/eleştirilen temalar ve kaynak URL’leriyle JSON döndür; kaynak uydurma.”
- **AI çıktısı:** Oppenheimer için 20 TMDB + 26 Trakt + 30 YouTube yorumu; 6.8 saniye; 11.304 token; 3 platformdan kaynak.
- **İnsan incelemesi:** YouTube adapter’ı başta 100 yorum çekiyordu; toplam `per_source` limiti eklendi. Gemini 2.5 kapalı, 3.6/3.8 dalgalıydı; 3.5 Flash-Lite + minimal thinking seçildi.
- **Sonuç:** UI’da Türkçe özet, temalar ve TMDB/Trakt/YouTube kaynakları görüldü; maliyet ~$0.0056/film.

### 2026-11-29 — Duygu metresi, spoiler ve oylama

- **Amaç:** Yorumları tek tek olumlu/kararsız/olumsuz etiketlemek, yüzdeleri hesaplamak ve izleme kararı üretmek.
- **Prompt özeti:** “Her yorum URL’si için tam bir sentiment etiketi döndür; yüzdeleri hesaplama, sadece etiketle. Spoiler’sız ve spoiler’lı özeti ayrı ver.”
- **AI çıktısı:** 73/73 yorum etiketlendi; %82 olumlu, %7 kararsız, %8 olumsuz; karar “İzle”; 4+4 tema; spoiler bölümü.
- **İnsan incelemesi:** Yüzdeler modelin verdiği sayılardan değil, backend’in etiketlerden hesapladığı sayılardan üretildi. Karar eşikleri deterministik.
- **Sonuç:** 14.4 sn, 15.841 token, ~$0.0165/film; UI’da metre, karar, spoiler toggle ve kaynak oylama çalıştı.

### 2026-11-30 — Film/dizi/oyun ortak medya katmanı

- **Araç:** omp kodlama asistanı + Gemini API.
- **Amaç:** Film odaklı ürünü dizi ve oyun desteğine genişletmek; mevcut film cache’ini kaybetmeden veri modelini ve UI’ı güncellemek.
- **Prompt özeti:** “Film/dizi/oyun için ortak `Media` modeli kur; film/dizi TMDB + Trakt, oyun Steam olsun. Steam’in güncel public review endpoint’ini doğrula; API, cache, prompt ve UI’ı kategoriye duyarlı yap. Eski `tmdb_id` unique kısıtını veri kaybı olmadan migration ile düzelt.”
- **AI çıktısı:** `Media` modeli, `(category, source, external_id)` kimliği, idempotent PostgreSQL migration, TMDB TV / Trakt show / Steam adapter’ları, `GET /api/search` ve `POST /api/analyses` kategori akışı, dizi/oyun UI’ı ve testler.
- **İnsan incelemesi:** Steam’in eski `/appreviews` yolu 302 ile mağaza ana sayfasına dönüyordu; resmi Steamworks `IUserReviewsService/GetAppReviews` dokümanına geçildi. Migration ayrı bir PostgreSQL veritabanında eski şemayla denendi. Gerçek Breaking Bad ve ELDEN RING analizleri UI’da çalıştırıldı.
- **Sonuç:** 29 backend testi geçti; gerçek dizi analizi 11.8 sn, gerçek oyun analizi 50/50 etiketle 14.4 sn sürdü; oyun kaynakları Steam + YouTube olarak göründü.

### 2026-11-30 — Görselli Netflix tarzı katalog

- **Araç:** omp kodlama asistanı.
- **Amaç:** Ana ekrana film/dizi/oyun switch’li büyük katalog eklemek; posterli arama sonuçları ve karta tıklayınca otomatik yorum analizi.
- **Prompt özeti:** “Film/dizi/oyun arasında switch ile geçiş yapılan tek büyük poster grid’i yap; TMDB popular ve Steam featured/yeni çıkanları kullan. Steam’de DLC/donanım/abonelik gelmesin; AppDetails ile doğrula. Arama sonuçları posterli olsun ve karta tıklayınca analiz başlasın.”
- **AI çıktısı:** `GET /api/catalog`, sayfalı `TMDBClient.popular_page`, `SteamClient.catalog_page` (SteamSpy popüler listeleri + CheapShark fırsat sayfaları), `MediaCard`, kategori switch’i, büyük poster grid’i, görselli arama ve otomatik analiz akışı.
- **İnsan incelemesi:** İlk Steam katalogunda Fallout 1st ve Steam Machine gibi oyun olmayan kayıtlar görüldü. `appdetails.type == "game"` filtresi eklendi; arama sonuçları da AppDetails ile zenginleştirildi. Kart tıklamasının 15-20 sn sürebileceği UI’da loading durumuyla gösterildi.
- **Sonuç:** 42 backend testi, typecheck ve build geçti; gerçek katalog yaklaşık 58 film + 57 dizi + 42 oyun döndürdü. Headless Chromium’da 157 kart ve posterler; “Dune” aramasında 10 posterli sonuç; Iron Man kartı tıklamasında 17.9 sn’lik analiz doğrulandı.

### 2026-11-30 — Gemini web araştırması

- **Araç:** Gemini API dokümanları + gerçek API çağrısı.
- **Amaç:** API kaynaklarına ek olarak Gemini’nin Google Search grounding ile web’den ek görüşler bulması.
- **Prompt özeti:** “Google Search grounding ile film/dizi/oyun hakkında güncel izleyici/oyuncu görüşleri bul; yalnızca gerçekten bulduğun URL’lerle JSON döndür. Citation dışındaki URL’leri kabul etmeyeceğim.”
- **AI çıktısı:** `research_web` adapter’ı; `google_search` aracı, `groundingMetadata.groundingChunks` doğrulaması, `Comment(source="web")`, `web` kaynak etiketi ve opsiyonel `GEMINI_WEB_SEARCH_ENABLED` ayarı.
- **İnsan incelemesi:** Hem `generateContent` hem `interactions` endpoint’i gerçek anahtarla denendi; ikisi de **429 quota** döndürdü. Bu yüzden özellik varsayılan kapalı; kota açılırsa aynı kod çalışacak. Citation olmayan URL’ler testte eleniyor.
- **Sonuç:** 42 backend testi geçti; web araştırması analiz akışını bloklamıyor. Mevcut anahtar için ek görüş gelmedi; bu dürüst sınırlama olarak UI/test raporuna yazıldı.

## YZ Hataları ve İnsan Müdahalesi

### 1. “Reddit API yok” iddiası

- **YZ hatası:** Reddit’in resmi API’sinin yeni projeler için tamamen kapalı olduğu söylendi.
- **İnsan müdahalesi:** Kullanıcı `reddit.com/prefs/apps` formunun hâlâ client ID/secret verdiğini gösterdi.
- **Düzeltme:** Ayrım netleştirildi: legacy OAuth client formu durabilir; ancak yeni public Data API başvuruları 31 Ekim 2026’da kapandı ve kalan erişim Mart 2027’de kapanıyor. Ürün bu API’ye bağımlı yapılmadı.
- **Doğrulama:** Reddit changelog ve r/redditdev migration duyurusu okundu.

### 2. X Search’ün post sayısını kontrol ettiği varsayımı

- **YZ hatası:** “20-30 post” için X Search’te `max_results` benzeri bir sınır olduğu varsayıldı.
- **İnsan müdahalesi:** Resmi doküman kontrol edildi; `max_turns` yalnızca tur sayısını sınırlıyor, post sayısını garanti etmiyor.
- **Düzeltme:** X Search ana veri kaynağı olmaktan çıkarıldı; resmi Trakt/TMDB/YouTube API’leri + Gemini pipeline’ı seçildi.
- **Doğrulama:** xAI X Search ve tool-usage dokümanları okundu.

### 3. Aynı kodun iki dosyaya yazılması

- **YZ hatası:** `services/__init__.py` ve `services/aggregate.py` içine aynı dedupe fonksiyonu yazıldı.
- **İnsan incelemesi:** Dosya ağacı kontrol edildi.
- **Düzeltme:** `__init__.py` yalnızca docstring’e indirildi; kod tek yerde tutuldu.
- **Doğrulama:** `ruff check` ve testler geçti.

### 4. Eksik `greenlet` bağımlılığı

- **YZ hatası:** SQLAlchemy async için `sqlalchemy[asyncio]` yerine düz `sqlalchemy` yazıldı.
- **İnsan incelemesi:** Cache testi `ModuleNotFoundError: greenlet` ile düştü.
- **Düzeltme:** Bağımlılık `sqlalchemy[asyncio]` olarak değiştirildi; `greenlet` kuruldu.
- **Doğrulama:** Cache testi ve tüm backend testleri geçti.

### 5. Next.js Turbopack Windows hatası

- **YZ hatası:** Frontend ilk kurulumda `next build` (Turbopack) Windows’ta native SWC binding yüklenemediği için düştü.
- **İnsan incelemesi:** Hata mesajı Turbopack’in bu platformda native binding gerektirdiğini söyledi.
- **Düzeltme:** `package.json` script’leri `next dev --webpack` ve `next build --webpack` olarak değiştirildi.
- **Doğrulama:** `npm run build` başarılı; `/` statik sayfa üretildi. Linux CI’da native binary bekleniyor.

### 6. Gemini model erişim hatası

- **YZ hatası:** İlk denemede `gemini-2.5-flash` kullanıldı; API “no longer available to new users” (404) döndü. `gemini-3.6-flash` ve `gemini-3.8-flash` ise yüksek talep nedeniyle 503 verdi.
- **İnsan müdahalesi:** Model listesi ve model sayfaları kontrol edildi; `gemini-3.5-flash-lite` minimal thinking ile 200 döndü.
- **Düzeltme:** `GEMINI_MODEL=gemini-3.5-flash-lite` yapıldı; analiz 4.4 saniyede tamamlandı.
- **Doğrulama:** Gerçek Türkçe analiz + UI sonuç ekranı + cache hit.

### 7. Yanlış `thinkingLevel` alanı ve backend timeout

- **YZ hatası:** `thinkingLevel` doğrudan `generationConfig` altına konuldu; API 400 “Unknown field” döndü. Ayrıca backend HTTP timeout’u 60 sn olduğu için 72 sn süren analiz UI’da 502 göründü.
- **İnsan müdahalesi:** REST örneği okundu; doğru alan `generationConfig.thinkingConfig.thinkingLevel` olarak düzeltildi. Timeout 180 sn’ye çıkarıldı.
- **Düzeltme:** Flash-Lite + minimal thinking ile süre 4.4 sn’ye indi; timeout hatası için 504 mesajı eklendi.
- **Doğrulama:** UI’da gerçek sonuç ve ikinci istekte cache hit görüldü.

### 8. Steam review endpoint’inin hâlâ JSON döndürdüğü varsayımı

- **YZ hatası:** `store.steampowered.com/appreviews/{appid}?json=1` çağrısının JSON döndüreceği varsayıldı; gerçek istek 302 ile mağaza ana sayfasına yönlendi ve HTML geldi.
- **İnsan incelemesi:** Steamworks “Changes to Steam User Reviews API” duyurusu ve `IUserReviewsService` dokümanı okundu; yeni endpoint’in `input_json` parametresi ve `response.reviews` gövdesi doğrulandı.
- **Düzeltme:** `GetAppReviews/v1` endpoint’ine geçildi; 429 ayrı `SteamError` olarak raporlandı. İlk parser yanlışlıkla üst seviyedeki `reviews` alanına baktı, `response.reviews` olarak düzeltildi.
- **Doğrulama:** Gerçek ELDEN RING için 30 Steam yorumu alındı; API testi ve UI oyun analizi geçti.

### 9. `tmdb_id`’yi tüm kategoriler için anahtar sanmak

- **YZ hatası:** İlk taslakta dizi ve oyunu da `tmdb_id` alanına sıkıştırma fikri vardı; TMDB film/TV ID’lerinin ayrı isim alanlarında çakışabildiği ve Steam AppID’lerinin TMDB ID’si olmadığı gözden kaçıyordu.
- **İnsan incelemesi:** Mevcut `media_items` şeması ve üretimdeki tek film kaydı incelendi; veri kaybı olmadan migration planı istendi.
- **Düzeltme:** `(category, source, external_id)` kimliği ve nullable `tmdb_id` eklendi; eski film satırları `source=tmdb`, `external_id=tmdb_id` olarak dolduruldu.
- **Doğrulama:** Eski şemalı ayrı PostgreSQL veritabanında migration çalıştırıldı; film/dizi/oyun aynı sayısal ID ile ayrı satır olarak eklendi.

### 10. Google Search grounding kotası

- **YZ hatası:** Gemini’nin Google Search grounding’i mevcut API anahtarıyla hemen çalışacağı varsayıldı.
- **İnsan incelemesi:** `generateContent` ve yeni `interactions` endpoint’leri gerçek anahtarla denendi; ikisi de `429 You exceeded your current quota` döndürdü. Resmi doküman ve önceki `docs/09_REDDIT.md` notu da aynı sonucu doğruladı.
- **Düzeltme:** Web araştırması `GEMINI_WEB_SEARCH_ENABLED` arkasına alındı; varsayılan kapalı. Grounding citation’ları dışındaki URL’ler kabul edilmiyor; 429 analizi durdurmuyor, yalnızca veri kalitesi sınırlamasına ekleniyor.
- **Doğrulama:** 34 test geçti; gerçek API çağrısı 429 verdi, analiz akışı mevcut kaynaklarla devam etti.

### 11. Sabit Türkçe yaş fallback’i ve kesilen Gemini JSON yanıtları

- **YZ hatası:** TMDB yaş descriptor’ı bulunmayan yapımlarda üretilen ihtiyatlı yaş açıklaması tüm dillerde Türkçe sabit metin döndürüyordu ve analiz uç noktası seçili ülkeyi (`region`) sabit `TR` varsayıyordu. Ayrıca uzun yorum havuzlarında Gemini zaman zaman kesilmiş/bozuk JSON döndürdüğünde analiz ilk denemede hata veriyordu.
- **İnsan incelemesi:** Çok dilli arayüz ve ülke seçiciyle yapılan denemelerde İngilizce analizde Türkçe yaş açıklaması ve bölge uyumsuzluğu fark edildi; ayrıca bozuk JSON durumunun tek seferlik yeniden denemeyle kurtarılabileceği belirlendi.
- **Düzeltme:** Yaş fallback açıklamaları desteklenen dillere yerelleştirildi, aktif bölge (`region`) frontend’den `POST /api/analyses` ve TMDB künye sorgularına geçirildi; `analysis.summarize` katmanına bozuk JSON için otomatik retry eklendi. Ayrıca alt bilgi KVKK/gizlilik metinleri opsiyonel kullanıcı hesabıyla uyumlu hale getirildi.
- **Doğrulama:** Yeni birim/adapter testleri (`test_summarize_retries_and_recovers_from_invalid_json`, `test_tmdb_facts_respects_selected_region_and_localized_age_fallback`) eklendi; toplam backend test sayısı 64’e çıktı.


### 2026-11-30 — Zevk eşleşmesi ve izleme sonrası detaylar

- **Araç:** omp kodlama asistanı + Gemini API.
- **Amaç:** “Bunları sevdiysen izle / bunları sevmediysen izleme” önerileri ve izleme sonrası foreshadowing/küçük detay bölümü eklemek.
- **Prompt özeti:** “Yorumlardan genel eğilimi çıkar; ayrıca genel bilgiyle benzer yapım eşleşmeleri ve 3-5 küçük detay/foreshadowing üret. Yorumla desteklenen detaylara URL ver, genel bilgiyi ayrı etiketle; URL uydurma.”
- **AI çıktısı:** `TasteGuidance` ve `RewatchDetail` Pydantic modelleri, prompt v7, kaynak URL doğrulaması ve UI bölümleri.
- **İnsan incelemesi:** Gerçek Dune: Part Two analizinde 4 zevk eşleşmesi ve birden fazla detay üretildi; yorum kaynaklı detaylar URL ile, genel bilgi detayları `basis="general"` ile ayrıldı. Kaynağı olmayan “comments” detayları elendi.
- **Sonuç:** Gerçek analiz 21.4 sn / 17.131 token; taste ve rewatch alanları şemadan geçti. Bu bölümler modelin genel bilgisine dayanabileceği için UI’da açıkça etiketlendi.


### 2026-11-30 — Benzerleri tıklanabilir kartlara çevirme

- **Araç:** omp kodlama asistanı.
- **Amaç:** “Bunu sevdiysen bunlara da şans ver” metnini gerçek posterli, tıklanabilir 4-5 karta dönüştürmek.
- **Prompt özeti:** Gemini’nin 4-5 benzer başlığını TMDB/Steam üzerinden gerçek kimliğe çöz; eksikse TMDB recommendations kullan; kart tıklaması yeni analiz başlatsın.
- **AI çıktısı:** `SimilarMedia` şeması, `_resolve_similar`, `TMDBClient.recommendations`, Steam arama candidate limiti ve `similar-row` UI.
- **İnsan incelemesi:** Film/dizi için model başlığı bulunamazsa TMDB recommendations fallback’i eklendi. Oyunlarda Steam araması AppDetails ile doğrulanıyor; kendisiyle aynı `external_id` eleniyor. Sonuç cache’e yazılıyor.
- **Sonuç:** 37 test geçti; film için 5, oyun için 3 benzer kayıt resolver testinde doğrulandı. UI’da 4-5 kartlık yatay öneri şeridi var; karta tıklama mevcut `chooseMedia` akışını kullanıyor.


### 2026-11-30 — Gerçek sayfalı katalog

- **Araç:** omp kodlama asistanı.
- **Amaç:** Katalog sonunun erken gelmesini bitirmek; her kaydırmada 30 yeni kart yüklemek.
- **Prompt özeti:** “Katalog endpoint’ini offset/limit ile sayfala; film/dizi TMDB sayfaları, oyunlar önce SteamSpy popüler listeleri sonra CheapShark Steam sayfaları; frontend sonsuz kaydırmada yeni sayfa istesin.”
- **AI çıktısı:** `CatalogPage`, `_CatalogState` TTL cache, TMDB `popular_page`, SteamSpy/CheapShark `catalog_page`, 30’luk frontend fetch ve `+ 30 … daha`.
- **İnsan incelemesi:** SteamSpy tüm liste endpoint’i ve Steam arama endpoint’i rate-limit verdi; popüler listeler + CheapShark fırsat sayfalarına geçildi. Oyun kapakları 460×215 Steam header görseliyle hizalandı. Donanım/DLC başlıkları ve gelecek tarihli kayıtlar filtreleniyor.
- **Sonuç:** 42 backend testi geçti; film/dizi sayfaları TMDB’den, oyun sayfaları SteamSpy popüler listeleri + CheapShark fırsat sayfalarından 30’ar kart döndürüyor. Oyun kartları 460×215 header görselleriyle hizalandı.


### 2026-11-30 — İçerik künyesi ve HowLongToBeat

- **Araç:** omp kodlama asistanı + TMDB/Steam/HLTB çağrıları.
- **Amaç:** Tür, yaş derecesi ve nedenleri, film süresi, dizi sezon/bölüm sayısı, izleme platformları ve oyun bitirme sürelerini analiz sonucuna eklemek.
- **AI çıktısı:** `MediaFacts` modeli, TMDB release_dates/content_ratings/watch providers entegrasyonu, Steam PEGI/ESRB ve içerik descriptor’ları, HowLongToBeat ana/yan/%100 süreleri, sonuç üstünde künye paneli.
- **İnsan incelemesi:** Yaş nedenleri TMDB descriptor’larından; yoksa yaş derecesine göre ihtiyatlı bir açıklama üretiliyor. HLTB resmi API değildir ve bazı sorgularda yavaş/erişilemez; timeout ve boş alan fallback’i var.
- **Sonuç:** 42 backend testi; Dune için 13+, Violence/Threat, 167 dk, TR platformları; Breaking Bad için 18+, 5 sezon/62 bölüm, Netflix; oyunlarda HLTB süreleri.


### 2026-12-14 / 2026-12-18 — Keşif rafları, zengin önizleme ve opsiyonel kullanıcı profili

- **Araç:** Kodlama asistanı.
- **Amaç:** Misafir erişimini hiç kısıtlamadan bölgesel keşif rafları (`/api/shelves`), filtreli keşif (`/api/discover`), fragman/kadro/künye içeren zengin önizleme (`/api/preview`) ve opsiyonel kullanıcı hesabı (`/auth`, `/profile`) eklemek.
- **Prompt özeti:** “Misafir kullanıcılar giriş zorunluluğu olmadan tüm keşif ve analizleri kullanabilsin; kayıt/giriş (e-posta/şifre + `GOOGLE_CLIENT_ID` varsa Google OAuth) yapan kullanıcılar favori, sonra izle/oyna, tamamlananlar listelerini, kapatılabilir geçmişi, favori dizilerde yeni bölüm bildirimlerini ve kişisel öneri raflarını yönetebilsin.”
- **AI çıktısı:** `users`, `user_media_entries`, `user_history` ve `cached_payloads` tabloları; `token_version` destekli HMAC-SHA256 JWT + PBKDF2 kimlik doğrulaması; `/api/auth/*`, `/api/profile/*` ve bölgesel Watchmode/TMDB keşif uçları; `/auth` ve `/profile` Next.js sayfaları; misafir → kayıt → bekleyen favoriyi otomatik kaydetme akışı ve Playwright E2E testi.
- **İnsan incelemesi:** Şifre değişiminde eski oturumların düşmesi için `token_version` kontrolü, auth uçlarına ayrı rate limit ve KVKK/gizlilik bildirimlerinin opsiyonel hesap verileriyle uyumu doğrulandı.
- **Sonuç:** 64 backend testi ve 4 Playwright E2E testiyle tüm misafir ve kayıtlı kullanıcı akışları koruma altına alındı.
