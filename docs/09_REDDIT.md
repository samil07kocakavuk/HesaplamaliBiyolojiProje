# Reddit Araştırması

Tarih: 2026-11-29

## Amaç

Film yorumlarını Trakt + TMDB + YouTube’a ek olarak Reddit thread’lerinden de toplamak.

## Test edilen yollar

| Yol | Sonuç |
|---|---|
| Reddit resmi API (yeni uygulama) | 31 Ekim 2026’dan beri yeni public API başvurusu alınmıyor; kalan erişim Mart 2027’de kapanıyor |
| `www.reddit.com/...json` | **403 Forbidden** |
| `old.reddit.com` HTML | **403 Blocked** |
| PullPush API | **429** — otomatik sorgular için ücretli servis |
| Arctic Shift API | **422 Timeout** / rate-limit |
| Jina Reader üzerinden Reddit | Reddit tarafından **403** |
| Gemini Google Search grounding | **429 quota** (mevcut anahtarda kullanılamadı) |

## Sonuç

Reddit, şu an bu proje için **güvenilir ve resmi bir kaynak olarak eklenemiyor**. Ürün bu nedenle TMDB + Trakt + YouTube ile çalışıyor; Reddit’i sahte veriyle veya kırılgan scraping ile doldurmuyoruz.

## Eklenirse hangi yol gerekir?

1. **Lisanslı Reddit veri sağlayıcısı** (Apify, Reddit Data API sözleşmesi vb.) — en güvenilir, ücretli.
2. **Brave Search / Serper / Tavily gibi arama API’si** — Reddit thread URL’lerini ve snippet’lerini bulur; tam yorum ağacı için ayrıca sayfa erişimi gerekir.
3. **Reddit ile anlaşmalı araştırma erişimi** — kurumsal/akademik başvuru gerektirir.

Bu seçeneklerden biri sağlanırsa `RedditClient` adapter’ı eklenebilir; mevcut `Comment` modeli ve kaynak doğrulama akışı değişmeden kullanılabilir.
