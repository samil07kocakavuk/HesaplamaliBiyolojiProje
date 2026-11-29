# Yapay Zeka Kullanım ve Hata Günlüğü

## Kullanılan YZ Araçları

- **Kodlama asistanı (bu oturum):** proje iskeleti, FastAPI adapter’ları, testler ve dokümantasyon taslağı.
- **ChatGPT/Grok plan taslakları:** kullanıcı tarafından sağlanan ilk ürün planları; ekip tarafından elenerek resmi API’li MVP’ye daraltıldı.
- **Gemini API:** ürünün yorum özetleme katmanı (geliştirme aşamasında, gerçek anahtar bekleniyor).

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