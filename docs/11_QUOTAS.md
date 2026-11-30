# Kota ve Analiz Kapasitesi

Tarih: 2026-11-30

## Sağlayıcı limitleri

| Sağlayıcı | Limit | 1 analizde kullanım | Yaklaşık kapasite |
|---|---|---|---|
| **Gemini 3.5 Flash-Lite** | AI Studio’daki proje limitine bağlı; topluluk ölçümü **15 RPM / 500 RPD** | 1 istek, ~10-16k token | Teorik ~500 analiz/gün; RPM ve TPM belirleyici |
| **Gemini Google Search grounding** | Ayrı kota/billing gerekir; mevcut anahtarda **429** | 1 arama çağrısı (opsiyonel) | Kota yoksa özellik kapalı kalır; analiz devam eder |
| **YouTube Data API** | **100 `search.list`/gün** + 10.000 diğer unit/gün | 1 arama + en fazla 5 `commentThreads` | **~100 analiz/gün** (arama bucket’ı sınırı) |
| **Trakt API** | 500 GET / 5 dk (client ID + IP) | 2 GET | ~250 analiz/5 dk; günlük sabit limit yok |
| **TMDB API** | ~40 istek/sn soft limit; günlük kota yok | 2-3 istek | Pratikte sınırlayıcı değil |
| **HowLongToBeat** | Resmi API yok; uygulama best-effort arama yapar | Oyun başına 1 arama, 12 sn timeout | Erişilemezse süre alanı boş kalır |
| **Steam Store/Web API** | Anonim review çağrıları için düşük rate limit; 429 dönebilir | 1 arama + 1 detay + 1 review sayfası | Oyun analizlerinde pratik sınır; 429 kaynak hatası olarak raporlanır |
| **Uygulama** | `DAILY_ANALYSIS_LIMIT=50`, IP başına 60/saat, 300/gün | 1 analiz | **50 analiz/gün global** |

## Bugünkü gerçek kullanım

Local PostgreSQL:

- **7 analiz**
- **61.509 token** (Gemini)
- Cache hit’ler ek API çağrısı yapmaz.

## Pratik sonuç

- Sağlayıcı tarafında en dar boğaz **YouTube araması: ~100 içerik/gün**.
- Uygulama kendi limitiyle **50 analiz/gün**’de duruyor.
- Tek bir IP **300 analiz/gün**, **60 analiz/saat** yapabilir.
- Aynı içerik + dil 24 saat cache’ten döner; ek kota harcamaz.
- Katalog yanıtı 5 dakika bellekte cache’lenir; Steam aday doğrulaması ilk yüklemede ~20 AppDetails isteği harcar.

## Maliyet

- Gemini ücretsiz tier’da: **$0**
- Ücretli tier’da: analiz başına **~$0.005–0.017**
- YouTube/TMDB/Trakt: ücretsiz kota

## Kesin limitleri görme

- Gemini: https://aistudio.google.com/rate-limit?timeRange=last-28-days
- YouTube: Google Cloud Console → IAM & Admin → Quotas
- Trakt: yanıt `X-Ratelimit` header’ı
- TMDB: `429` gelirse yavaşla; günlük kota yok

Not: Gemini ücretsiz tier limitleri Google tarafından değiştirilebilir; AI Studio ekranı esas alınmalı.
