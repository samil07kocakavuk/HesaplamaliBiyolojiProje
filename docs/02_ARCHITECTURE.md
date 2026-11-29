# Sistem Mimarisi ve Tasarım

## Sistem Mimarisi

```mermaid
graph LR
    U[Kullanıcı] --> FE[Next.js Frontend]
    FE --> API[FastAPI Backend]
    API --> TMDB[TMDB API]
    API --> TRAKT[Trakt API]
    API --> YT[YouTube Data API]
    API --> GEM[Gemini API]
    API --> DB[(PostgreSQL)]
```

Akış:

1. Kullanıcı film adını girer; frontend `GET /api/movies/search` çağırır.
2. Backend TMDB’den filmi çözer ve `media_items` içine yazar.
3. `POST /api/analyses` çağrısında cache kontrol edilir.
4. Cache yoksa backend Trakt, TMDB ve YouTube kaynaklarını paralel toplar.
5. Yorumlar temizlenir, tekrarlar atılır, kaynak URL’leri korunur.
6. Gemini’ye yalnızca temizlenmiş yorumlar ve katı JSON talimatı gönderilir.
7. Gemini çıktısı Pydantic ile doğrulanır; kaynak URL’leri toplanan URL’lerle eşleştirilir.
8. Sonuç PostgreSQL’e yazılır ve frontend’e döner.

Bir kaynak hata verirse akış durmaz; o kaynak boş kabul edilir ve `data_quality.limitations` alanına not düşülür. Hiç yeterli yorum yoksa `overall_sentiment = "insufficient"` döner.

## Veritabanı Şeması (ERD)

```mermaid
erDiagram
    MEDIA_ITEMS ||--o{ ANALYSES : has
    ANALYSES ||--o{ ANALYSIS_SOURCES : cites
    ANALYSES ||--o{ USAGE_EVENTS : records
    ANALYSES ||--o{ SOURCE_FEEDBACK : receives

    MEDIA_ITEMS {
        uuid id PK
        int tmdb_id UK
        string category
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

    SOURCE_FEEDBACK {
        uuid id PK
        uuid analysis_id FK
        text source_url
        string visitor_id
        string vote
        timestamp created_at
    }
```

Cache anahtarı: `media_item_id + language + prompt_version + model`. `status = completed` ve `expires_at > now()` olan kayıt cache hit sayılır. Aynı anahtar için eşzamanlı isteklerde tek analiz çalıştırmak üzere `(media_item_id, language, prompt_version, model)` üzerinde unique index kullanılır.

## API Özeti

| Method | Endpoint | Amaç | Başarı | Önemli hatalar |
|---|---|---|---|---|
| GET | `/health` | Servis ve DB durumu | `200 {"status":"ok","db":"ok"}` | `503` DB yok |
| GET | `/api/movies/search?q=&year=` | TMDB film arama | `200 [{tmdb_id,title,year,poster_path}]` | `400` boş sorgu, `502` TMDB hatası |
| POST | `/api/analyses` | Film analizi başlat/döndür | `200 {analysis_id,cached,result}` | `400` geçersiz istek, `404` film yok, `429` limit, `503` bütçe/API yok |
| GET | `/api/analyses/{id}` | Analiz sonucu | `200 {result}` | `404` bulunamadı |
| GET | `/api/analyses?limit=&offset=` | Son analizler | `200 [{id,title,sentiment,created_at}]` | `400` geçersiz limit |
| POST | `/api/feedback` | Kaynağa anonim oy | `200 {source_url,up,down}` | `400` kaynak analize ait değil, `404` analiz yok |
| GET | `/api/feedback/{analysis_id}` | Kaynak oy sayıları | `200 [{source_url,up,down}]` | `404` analiz yok |
| GET | `/api/admin/usage` | Günlük maliyet/usage | `200 {date,analyses,tokens,cost_usd_ticks}` | `401` admin token yok |

`POST /api/analyses` isteği:

```json
{
  "tmdb_id": 693134,
  "language": "tr"
}
```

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
- **Değerlendirilen seçenekler:** X Search, X API, Reddit scraping, resmi Trakt/TMDB/YouTube API’leri.
- **Karar:** MVP’de Trakt, TMDB ve YouTube Data API kullanılacak; X ve Reddit kapsam dışı.
- **Gerekçe/Sonuç:** Resmi API’ler yapılandırılmış yorum, attribution ve öngörülebilir kota sağlar. Karşılığında Trakt/YouTube kitlesi tüm izleyicileri temsil etmez; bu sınırlama üründe açıkça belirtilir.

### ADR-02: Deterministik pipeline, agent/function-calling değil

- **Bağlam:** Gemini’nin hangi kaynağı ne zaman çağıracağına karar vermesi esneklik sağlar ama test, maliyet ve hata ayıklamayı zorlaştırır.
- **Değerlendirilen seçenekler:** Gemini function calling/agent; sabit backend pipeline’ı.
- **Karar:** Backend kaynakları sabit sırayla/paralel toplar; Gemini yalnızca temizlenmiş yorumları özetler.
- **Gerekçe/Sonuç:** Aynı girdi aynı kaynakları üretir; birim testleri mock’lanabilir, maliyet ve latency öngörülebilir. Kaynak seçimi iş kurallarıyla yönetilir.

### ADR-03: Cache için PostgreSQL

- **Bağlam:** Aynı film + dil için tekrar analiz maliyetli; sonuçların kalıcı ve denetlenebilir olması gerekiyor.
- **Değerlendirilen seçenekler:** In-memory cache, Redis, PostgreSQL.
- **Karar:** PostgreSQL’de `analyses` tablosu + TTL; Redis MVP’de yok.
- **Gerekçe/Sonuç:** Ek servis gerektirmez, deploy maliyeti düşük, geçmiş ve maliyet kaydı aynı yerde tutulur. Yüksek trafikte Redis/queue eklenebilir.

### ADR-04: Next.js + FastAPI ayrımı

- **Bağlam:** Ekip hem modern bir arayüz hem de test edilebilir bir backend istiyor; AI/veri işlemleri Python ekosisteminde daha rahat.
- **Değerlendirilen seçenekler:** Tek monolit (Next.js API routes), ayrı Next.js + FastAPI.
- **Karar:** Frontend Next.js/TypeScript, backend Python/FastAPI; ayrı container’lar.
- **Gerekçe/Sonuç:** Sorumluluklar ayrılır, backend bağımsız test edilir, Docker/CI netleşir. Bedeli iki servis ve CORS/auth yönetimidir.

### ADR-05: Anonim kaynak oylama

- **Bağlam:** Kullanıcı hesabı MVP dışı; yine de kaynakların işe yarayıp yaramadığına dair geri bildirim toplanmak isteniyor.
- **Değerlendirilen seçenekler:** Kullanıcı hesabı + oy geçmişi; tamamen local oy; anonim ziyaretçi kimliği + PostgreSQL.
- **Karar:** Frontend `localStorage` içinde UUID üretir; backend `(analysis_id, source_url, visitor_id)` üzerinde unique oy tutar. Aynı ziyaretçi oyunu değiştirebilir.
- **Gerekçe/Sonuç:** Auth ve KVKK yükü olmadan çalışır; oylar cihaz bazlıdır, güçlü kimlik doğrulama değildir. İleride hesap sistemi eklenirse `visitor_id` kullanıcı kimliğine taşınabilir.

### ADR-06: Yüzdelerin backend’de hesaplanması

- **Bağlam:** Gemini’nin doğrudan yüzde üretmesi denetlenemez ve tutarsız olabilir.
- **Karar:** Gemini her yorum için yalnızca `positive / neutral / negative` etiketi döndürür; `sentiment_breakdown`, `overall_sentiment` ve `verdict` backend’de etiketlerden hesaplanır.
- **Gerekçe/Sonuç:** Yüzdelerin toplamı ve kapsamı doğrulanabilir; karar eşikleri test edilebilir. Model yine de etiketleme hatası yapabilir; UI’da “model etiketlemesi” ve kapsam gösterilir.
