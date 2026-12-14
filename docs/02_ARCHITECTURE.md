# Sistem Mimarisi ve Tasarım

## Sistem Mimarisi

```mermaid
graph LR
    U[Kullanıcı] --> FE[Next.js Frontend]
    FE --> API[FastAPI Backend]
    API --> TMDB[TMDB API]
    API --> TRAKT[Trakt API]
    API --> STEAM[Steam Store / Web API]
    API --> YT[YouTube Data API]
    API --> GEM[Gemini API]
    GEM --> SEARCH[Google Search grounding]
    API --> DB[(PostgreSQL)]
```

Akış:

0. Ana sayfa açılışında frontend `GET /api/catalog?category=movie&offset=0&limit=30` çağırır. Kategori switch’i yeni bir ilk sayfa isteği başlatır; aşağı kaydırma aynı kategori için `offset` artırarak 30’ar kart getirir.
1. Kullanıcı film, dizi veya oyun türünü seçip adı girer; frontend `GET /api/search?category=...` çağırır.
2. Backend film/dizi için TMDB’den, oyun için Steam Store’dan medyayı çözer ve `media_items` içine yazar.
3. `POST /api/analyses` çağrısında kategori + harici kimlik ile cache kontrol edilir.
4. Cache yoksa backend kategoriye göre kaynakları paralel toplar:
   - film: TMDB + Trakt + YouTube,
   - dizi: TMDB TV + Trakt show + YouTube,
   - oyun: Steam kullanıcı incelemeleri + YouTube,
   - opsiyonel: Gemini Google Search grounding ile web görüşleri.
5. Yorumlar temizlenir, tekrarlar atılır, kaynak URL’leri korunur. Web görüşleri yalnızca grounding citation’larında dönen URL’lerle kabul edilir.
6. Gemini’ye yalnızca temizlenmiş yorumlar, kategori bağlamı ve katı JSON talimatı gönderilir.
7. Gemini çıktısı Pydantic ile doğrulanır; kaynak URL’leri toplanan URL’lerle eşleştirilir.
8. Sonuç PostgreSQL’e yazılır ve frontend’e döner.

Bir kaynak hata verirse akış durmaz; o kaynak boş kabul edilir ve `data_quality.limitations` alanına not düşülür. Hiç yeterli yorum yoksa `overall_sentiment = "insufficient"` döner.

## Veritabanı Şeması (ERD)

```mermaid
erDiagram
    MEDIA_ITEMS ||--o{ ANALYSES : has
    ANALYSES ||--o{ ANALYSIS_SOURCES : cites
    ANALYSES ||--o{ USAGE_EVENTS : records
    ANALYSES ||--o{ ANALYSIS_FEEDBACK : receives

    MEDIA_ITEMS {
        uuid id PK
        int tmdb_id UK "nullable; only movies keep legacy TMDB ID"
        string source "tmdb | steam"
        string external_id "TMDB or Steam AppID"
        string category "movie | series | game"
        string title
        string original_title
        int release_year
        timestamp created_at
    }

    ANALYSES {
        uuid id PK
        uuid media_item_id FK
        string language
        string status
        string sentiment
        jsonb result_json
        string model
        string prompt_version
        int cost_usd_ticks
        int latency_ms
        timestamp created_at
        timestamp expires_at
    }

    ANALYSIS_SOURCES {
        uuid id PK
        uuid analysis_id FK
        string platform
        text url
        text title
        timestamp published_at
    }

    USAGE_EVENTS {
        uuid id PK
        uuid analysis_id FK
        int prompt_tokens
        int output_tokens
        int total_tokens
        int cost_usd_ticks
        timestamp created_at
    }

    ANALYSIS_FEEDBACK {
        uuid id PK
        uuid analysis_id FK
        string visitor_id
        string vote
        timestamp created_at
    }
```

Cache anahtarı: `media_item_id + language + prompt_version + model`. `status = completed` ve `expires_at > now()` olan kayıt cache hit sayılır. `media_items` üzerinde `(category, source, external_id)` unique index vardır; aynı sayısal TMDB kimliği bir filmde ve dizide, aynı sayısal ID bir Steam oyununda çakışmaz. Aynı analiz anahtarı için eşzamanlı isteklerde tek analiz çalıştırmak üzere `(media_item_id, language, prompt_version, model)` üzerinde unique index kullanılır. Eski film kayıtları migration sırasında `source = tmdb` ve `external_id = tmdb_id` ile doldurulur; `tmdb_id` yalnızca filmlerde dolu kalır.

## API Özeti

| Method | Endpoint | Amaç | Başarı | Önemli hatalar |
|---|---|---|---|---|
| GET | `/health` | Servis ve DB durumu | `200 {"status":"ok","db":"ok"}` | `503` DB yok |
| GET | `/api/catalog?category=&offset=&limit=` | Sayfalı popüler katalog | `200 {category,items,next_offset,has_more}` | `400` geçersiz sayfa, `502` kaynak hatası |
| GET | `/api/shelves?category=&language=&region=` | Bölgesel/dile duyarlı ana sayfa rafları | `200 {shelves:[{id,title,subtitle,items}]}` | `502` kaynak hatası |
| GET | `/api/suggest?category=&q=` | Kişi/stüdyo arama önerileri | `200 {media,people,studios}` | `400` boş sorgu |
| GET | `/api/discover?category=&...` | Filtreli, sayfalı keşif akışı | `200 {category,items,next_offset,has_more}` | `400` geçersiz filtre, `502` kaynak hatası |
| GET | `/api/preview/{category}/{external_id}` | Analiz öncesi zengin önizleme | `200 {media,facts,cast,recommended,...}` | `404` medya/kaynak yok, `502` kaynak hatası |
| GET | `/api/search?category=movie\|series\|game&q=&year=` | TMDB film/dizi veya Steam oyun/geliştirici/yayıncı arama | `200 [{category,source,external_id,title,release_date,image_url}]` | `400` boş/geçersiz sorgu, `502` kaynak hatası |
| POST | `/api/analyses` | Seçilen medya için analiz başlat/döndür | `200 {analysis_id,cached,result}` | `400` geçersiz istek, `404` medya yok, `422` yetersiz yorum, `429` limit, `503` bütçe/API yok |
| GET | `/api/analyses/{id}` | Analiz sonucu | `200 {result}` | `404` bulunamadı |
| GET | `/api/analyses?limit=&offset=` | Son analizler | `200 [{id,title,sentiment,created_at}]` | `400` geçersiz limit |
| POST | `/api/analysis-feedback` | Analize tek anonim oy | `200 {up,down}` | `400` geçersiz oy, `404` analiz yok |
| GET | `/api/analysis-feedback/{analysis_id}` | Analiz oy sayıları | `200 {up,down}` | `404` analiz yok |
| GET | `/api/admin/usage` | Günlük maliyet/usage | `200 {date,analyses,tokens,cost_usd_ticks}` | `401` admin token yok |

`POST /api/analyses` isteği:

```json
{
  "category": "series",
  "external_id": "1396",
  "language": "tr"
}
```

`external_id` film/dizi için TMDB ID’si, oyun için Steam AppID’sidir. Oyun yanıtındaki `verdict` değerleri `watch / maybe / skip` kalır; UI bunları `Oyna / Kararsız / Oynama` olarak etiketler. `/api/catalog` yanıtındaki her öğe aynı medya şemasını kullanır; kart tıklaması doğrudan `POST /api/analyses` çağırır.

`result` şeması:

```json
{
  "overall_sentiment": "mixed",
  "verdict": "maybe",
  "verdict_reason": "Sınıflandırılan 63 yorumun %54’ü olumlu, %24’ü olumsuz...",
  "audience_consensus": "Görsellik övülüyor; tempo tartışmalı.",
  "spoiler_free_summary": "Spoiler içermeyen 2-3 cümlelik özet.",
  "spoiler_section": {
    "summary": "Spoiler içeren özet.",
    "details": ["Spoiler detayı 1", "Spoiler detayı 2"]
  },
  "sentiment_breakdown": {
    "positive": 34,
    "neutral": 14,
    "negative": 15,
    "total": 63,
    "coverage": 1.0
  },
  "comment_sentiments": [
    {"url": "https://...", "sentiment": "positive"}
  ],
  "praised_aspects": [
    {"topic": "Sinematografi", "summary": "...", "source_urls": ["https://..."]}
  ],
  "criticized_aspects": [
    {"topic": "Tempo", "summary": "...", "source_urls": ["https://..."]}
  ],
  "who_should_watch": ["..."],
  "who_should_skip": ["..."],
  "facts": {
    "genres": ["Science Fiction", "Adventure"],
    "age_rating": "13+",
    "age_reasons": ["Violence", "Threat"],
    "runtime_minutes": 167,
    "streaming_services": ["Netflix"],
    "hltb_main_hours": null
  },
  "taste_guidance": {
    "if_you_liked": [{"title": "Benzer yapım", "reason": "..."}],
    "if_you_disliked": [{"title": "Benzer yapım", "reason": "..."}]
  },
  "similar_media": [
    {
      "category": "movie",
      "source": "tmdb",
      "external_id": "329865",
      "title": "Arrival",
      "release_date": "2016-11-11",
      "image_url": "https://image.tmdb.org/...",
      "reason": "Benzer ton"
    }
  ],
  "rewatch_details": [
    {
      "title": "Küçük detay",
      "detail": "...",
      "source_urls": ["https://..."],
      "basis": "comments"
    }
  ],
  "data_quality": {"sufficient": true, "limitations": []},
  "sources": [
    {"platform": "trakt", "url": "https://...", "title": "Trakt yorumu"}
  ]
}
```

`verdict` model tarafından değil, backend tarafından `sentiment_breakdown` üzerinden deterministik hesaplanır. Yüzdeler yalnızca etiketlenen yorumlar içindir; `coverage` ile kapsam gösterilir.

## Mimari Kararlar (ADR)

### ADR-01: X Search/scraping yerine resmi veri API’leri

- **Bağlam:** Ürün, gerçek izleyici yorumlarını kaynaklı biçimde sunmalı. X/Twitter ve Reddit için yeni public API erişimi kapalı veya kısıtlı; scraping ToS ve güvenilirlik riski taşıyor.
- **Değerlendirilen seçenekler:** X Search, X API, Reddit scraping, resmi Trakt/TMDB/YouTube/Steam API’leri.
- **Karar:** MVP’de Trakt, TMDB, YouTube Data API ve Steam Store/Web API kullanılacak; X ve Reddit kapsam dışı.
- **Gerekçe/Sonuç:** Resmi/açık API’ler yapılandırılmış yorum, attribution ve öngörülebilir kota sağlar. Karşılığında Trakt/Steam/YouTube kitlesi tüm izleyicileri/oyuncuları temsil etmez; bu sınırlama üründe açıkça belirtilir.

### ADR-02: Deterministik pipeline, agent/function-calling değil

- **Bağlam:** Gemini’nin hangi kaynağı ne zaman çağıracağına karar vermesi esneklik sağlar ama test, maliyet ve hata ayıklamayı zorlaştırır.
- **Değerlendirilen seçenekler:** Gemini function calling/agent; sabit backend pipeline’ı.
- **Karar:** Backend kaynakları sabit sırayla/paralel toplar; Gemini yalnızca temizlenmiş yorumları özetler.
- **Gerekçe/Sonuç:** Aynı girdi aynı kaynakları üretir; birim testleri mock’lanabilir, maliyet ve latency öngörülebilir. Kaynak seçimi iş kurallarıyla yönetilir.

### ADR-03: Cache için PostgreSQL

- **Bağlam:** Aynı medya + dil için tekrar analiz maliyetli; sonuçların kalıcı ve denetlenebilir olması gerekiyor.
- **Değerlendirilen seçenekler:** In-memory cache, Redis, PostgreSQL.
- **Karar:** PostgreSQL’de `analyses` tablosu + TTL; Redis MVP’de yok.
- **Gerekçe/Sonuç:** Ek servis gerektirmez, deploy maliyeti düşük, geçmiş ve maliyet kaydı aynı yerde tutulur. Yüksek trafikte Redis/queue eklenebilir.

### ADR-04: Next.js + FastAPI ayrımı

- **Bağlam:** Ekip hem modern bir arayüz hem de test edilebilir bir backend istiyor; AI/veri işlemleri Python ekosisteminde daha rahat.
- **Değerlendirilen seçenekler:** Tek monolit (Next.js API routes), ayrı Next.js + FastAPI.
- **Karar:** Frontend Next.js/TypeScript, backend Python/FastAPI; ayrı container’lar.
- **Gerekçe/Sonuç:** Sorumluluklar ayrılır, backend bağımsız test edilir, Docker/CI netleşir. Bedeli iki servis ve CORS/auth yönetimidir.

### ADR-05: Anonim analiz oylama

- **Bağlam:** Kullanıcı hesabı MVP dışı; kaynak URL’leri gösterilmeden tek bir “Bu açıklama faydalı mı?” geri bildirimi toplanmak isteniyor.
- **Değerlendirilen seçenekler:** Kullanıcı hesabı + oy geçmişi; tamamen local oy; anonim ziyaretçi kimliği + PostgreSQL.
- **Karar:** Frontend `localStorage` içinde UUID üretir; backend `(analysis_id, visitor_id)` üzerinde unique oy tutar. Aynı ziyaretçi oyunu değiştirebilir.
- **Gerekçe/Sonuç:** Auth ve KVKK yükü olmadan çalışır; oylar cihaz bazlıdır, güçlü kimlik doğrulama değildir. Kaynak bazlı oy kaldırıldı; kaynak URL’leri UI’da gösterilmiyor.

### ADR-06: Yüzdelerin backend’de hesaplanması

- **Bağlam:** Gemini’nin doğrudan yüzde üretmesi denetlenemez ve tutarsız olabilir.
- **Karar:** Gemini her yorum için yalnızca `positive / neutral / negative` etiketi döndürür; `sentiment_breakdown`, `overall_sentiment` ve `verdict` backend’de etiketlerden hesaplanır.
- **Gerekçe/Sonuç:** Yüzdelerin toplamı ve kapsamı doğrulanabilir; karar eşikleri test edilebilir. Model yine de etiketleme hatası yapabilir; UI’da “model etiketlemesi” ve kapsam gösterilir.

### ADR-07: Kategoriye göre kaynak yönlendirme

- **Bağlam:** Film/dizi ve oyun yorumları aynı platformlarda yaşamıyor. TMDB film ve TV için ayrı endpoint’ler sunuyor; Trakt film ve show yorumlarını ayrı kaynaklarda tutuyor; oyun yorumları Steam’de. Tüm kategorilere aynı kaynak setini zorlamak boş veya alakasız yorumlara yol açar.
- **Değerlendirilen seçenekler:** Tek birleşik kaynak seti; kategoriye göre adapter seçimi; ayrı servisler.
- **Karar:** Film ve dizi TMDB + Trakt + YouTube; oyun Steam + YouTube kullanır. Kaynak seçimi backend’de deterministik olarak yapılır.
- **Gerekçe/Sonuç:** Her kategori kendi platformundan gerçek yorum alır; adapter’lar aynı `Comment` modeline normalize edilir. Bedeli kategori başına farklı hata/kota profilleri ve daha fazla adapter testidir. Steam anonim API rate limiti kaynak hatası olarak raporlanır.

### ADR-08: Medya kimliği ve şema migrasyonu

- **Bağlam:** İlk sürüm `tmdb_id` değerini global unique anahtar olarak kullanıyordu. TMDB film ve dizi ID’leri ayrı isim alanlarında çakışabildiği gibi Steam AppID’leri TMDB ID’si değildir. Mevcut üretim verisi kaybolmadan yeni kategoriler eklenmeli.
- **Değerlendirilen seçenekler:** `tmdb_id`’ye negatif sentinel kodlamak; yeni `media_items` tablosu; mevcut tabloya `source` + `external_id` eklemek.
- **Karar:** `media_items` üzerinde `(category, source, external_id)` unique kimliği kullanılır; `tmdb_id` yalnızca filmlerde dolu kalır ve nullable yapılır. PostgreSQL migrasyonu idempotent `ALTER TABLE`/`CREATE UNIQUE INDEX IF NOT EXISTS` adımlarıyla `init_db` içinde çalışır.
- **Gerekçe/Sonuç:** Eski film kayıtları korunur; film/dizi/oyun aynı sayısal ID’ye sahip olsa bile çakışmaz. Üretimde tek seferlik migration otomatik; eski yerel SQLite dosyası yeni kolonları taşımıyorsa açık hata verilir ve dosyanın yeniden oluşturulması gerekir.


### ADR-09: Katalog için popüler/öne çıkan listeler

- **Bağlam:** Kullanıcı Netflix benzeri bir keşif ekranı istiyor; tüm TMDB/Steam arşivini önceden çekmek maliyetli ve gereksiz. Kart görselleri de metin listesinden daha kullanışlı.
- **Değerlendirilen seçenekler:** Tüm kataloğu indeksleme; her açılışta arama; TMDB popüler + Steam öne çıkan listelerini kullanma.
- **Karar:** Film/dizi için TMDB `movie/popular`/`tv/popular` sayfaları; oyunlar için ilk 6 sayfa SteamSpy popüler listeleri, sonrası CheapShark `deals?storeID=1` sayfaları kullanılır. Oyun kapakları Steam header görseli olarak 460×215 oranında gösterilir; donanım/DLC başlıkları ve gelecek tarihli kayıtlar elenir. Arama kutusu tüm katalog için fallback’tir.
- **Gerekçe/Sonuç:** Hızlı, görselli ve düşük maliyetli keşif sağlar; katalog sınırlı bir seçkidir, gerçek arama hâlâ TMDB/Steam üzerinden yapılır. Katalog kategori durumu 5 dakika bellekte cache’lenir; her istekte 30 kart döner. SteamSpy/CheapShark resmi Steam API’si değildir; Steam AppID ve görsel alanları kullanılır, arama/analiz resmi Steam kaynaklarıyla yapılır. İlk popüler sayfalarda yıl bilgisi boş kalabilir.


### ADR-10: Gemini web araştırmasını opsiyonel ve cite-grounded yapmak

- **Bağlam:** API kaynakları belirli platformlarla sınırlı; kullanıcı daha fazla ve farklı kaynaktan görüş istiyor. Gemini Google Search grounding web sonuçlarını özetleyebilir, ancak modelin URL uydurma riski var.
- **Değerlendirilen seçenekler:** Yalnızca mevcut API kaynakları; Gemini’ye serbest web taraması; grounding citation’larına bağlı web araştırması; harici arama API’si.
- **Karar:** `GEMINI_WEB_SEARCH_ENABLED` açıksa Gemini `google_search` aracıyla çağrılır; dönen `opinions` yalnızca `groundingMetadata.groundingChunks` içindeki URL’lerle eşleşirse `Comment(source="web")` olarak eklenir. Varsayılan kapalıdır.
- **Gerekçe/Sonuç:** Kaynak havuzu genişler ve farklı sitelere dağılır; uydurma URL’ler elenir. Mevcut anahtarda Google Search grounding 429 döndüğü için özellik devre dışı bırakıldı; uygun kota/billing ile açılabilir. Web görüşleri model özeti olduğundan API yorumlarıyla aynı “ham yorum” statüsünde değildir; UI’da Web kaynağı olarak etiketlenir.


### ADR-11: Zevk önerilerini gerçek medya kayıtlarına çözmek

- **Bağlam:** Gemini’nin önerdiği başlıklar metin olarak kalırsa kullanıcı postere tıklayıp aynı ürün akışına devam edemiyor.
- **Değerlendirilen seçenekler:** Yalnızca metin öneri; önerileri TMDB/Steam aramasıyla çözme; yalnızca TMDB recommendations kullanma.
- **Karar:** Film/dizi önerileri önce TMDB aramasıyla, eksikse TMDB recommendations ile; oyun önerileri Steam araması + AppDetails doğrulamasıyla `similar_media` kayıtlarına çözülür. Sonuç `analyses.result_json` içinde cache’lenir.
- **Gerekçe/Sonuç:** Kullanıcı öneri kartına tıklayıp aynı analiz akışını başlatabilir. Ek arama istekleri analiz süresini 1-3 sn artırır; çözülemeyen başlıklar sessizce atlanır. Öneriler modelin genel bilgisine dayanır ve tıklanabilir kart olması kaynak iddiası taşımaz.
