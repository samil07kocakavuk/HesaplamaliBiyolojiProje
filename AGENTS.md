# MediaPulse — Agent Çalışma Kuralları

1. Ürün kapsamı: film arama + Trakt/TMDB/YouTube yorumlarını Gemini ile kaynaklı özetleme. Dizi, oyun, kullanıcı hesabı ve öneri sistemi MVP dışıdır.
2. Kaynaklar yalnızca resmi API’lerden alınır: TMDB, Trakt, YouTube Data API. X/Twitter, Reddit, IMDb veya Letterboxd scraping yapılmaz.
3. Gemini yalnızca temizlenmiş yorumları özetler. Modelin ürettiği kaynak URL’leri, toplanan gerçek URL’lerle eşleşmiyorsa atılır.
4. API anahtarları yalnızca `.env` / deploy secret olarak tutulur; koda, frontend’e veya Git’e yazılmaz.
5. Tüm backend kodu `src/backend/`, frontend kodu `src/frontend/`, testler `tests/` altında kalır.
6. Her yeni adapter veya iş kuralı için `httpx.MockTransport`/SQLite kullanan test yazılır; CI’da ücretli dış API çağrısı yapılmaz.
7. Değişiklikten sonra şu komutlar çalıştırılır:
   - `./.venv/Scripts/python.exe -m pytest tests/backend -q`
   - `./.venv/Scripts/python.exe -m ruff check src/backend tests scripts`
   - `cd src/frontend && npm run build`
8. Kullanıcı açıkça istemedikçe commit/push/deploy yapılmaz.
9. Kaynak sınırlamaları üründe açıkça gösterilir: Trakt/TMDB/YouTube kitleleri tüm izleyicileri temsil etmez; yüzdeler istatistiksel temsil olarak sunulmaz.
10. Maliyet kontrolü: cache, günlük bütçe, IP rate limit ve maksimum yorum sayısı olmadan public deploy yapılmaz.
