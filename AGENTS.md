# MediaPulse — Agent Çalışma Kuralları

1. Ürün kapsamı: film, dizi ve oyun arama; TMDB/Trakt/Steam/YouTube yorumlarını Gemini ile özetleme; katalog ve tek analiz geri bildirimi; opsiyonel kullanıcı hesabı (e-posta/şifre + Google OAuth), kişisel profil, favori/izleme-oynama listeleri, arama/inceleme geçmişi, kişiye özel öneriler ve favori dizilerde yeni bölüm takibi. Misafir ziyaretçiler giriş zorunluluğu olmadan siteyi doğrudan kullanabilir. Ödeme sistemi kapsam dışıdır.
2. Kaynaklar: TMDB, Trakt, Steam Store/AppDetails, YouTube Data API. Oyun katalog popülerliği için SteamSpy, süreklilik için CheapShark kullanılır. X/Twitter, Reddit, IMDb veya Letterboxd scraping yapılmaz.
3. Gemini yalnızca temizlenmiş yorumları özetler. Modelin ürettiği kaynak URL’leri toplanan gerçek URL’lerle eşleşmiyorsa atılır. Kaynak URL’leri analiz UI’ında gösterilmez; doğrulama backend’de kalır.
4. Google Search grounding opsiyoneldir ve `GEMINI_WEB_SEARCH_ENABLED` ile açılır. Grounding citation’ı olmayan web URL’si kabul edilmez. Mevcut anahtarda kota yoksa özellik kapalı kalır.
5. API anahtarları yalnızca `.env` / deploy secret olarak tutulur; koda, frontend’e veya Git’e yazılmaz. Commit öncesi `git diff` ve secret taraması yapılır.
6. Tüm backend kodu `src/backend/`, frontend kodu `src/frontend/`, testler `tests/` ve `src/frontend/tests/` altında kalır.
7. Her yeni adapter veya iş kuralı için `httpx.MockTransport`/SQLite kullanan test yazılır; CI’da ücretli dış API çağrısı yapılmaz. Frontend kritik akışı Playwright E2E ile korunur.
8. Değişiklikten sonra şu komutlar çalıştırılır:
   - `./.venv/Scripts/python.exe -m pytest tests/backend -q`
   - `./.venv/Scripts/python.exe -m ruff check src/backend tests scripts`
   - `cd src/frontend && npx tsc --noEmit && npm run build && npm run test:e2e`
9. Katalog kuralları: yalnızca yayınlanmış içerik; gelecek çıkışlı/`coming_soon`, DLC, donanım ve abonelik kayıtları elenir. Katalog `offset/limit` ile 30’ar kart sayfalanır; oyunlar popülerlik sırasıyla başlar.
10. UI kuralları: kategori switch’i tek grid’i değiştirir; kaynak URL’leri gösterilmez; analiz başına tek “Faydalı / Faydalı değil” oyu bulunur; AI çalışırken spinner görünür.
11. Kaynak sınırlamaları üründe açıkça gösterilir: Trakt/TMDB/Steam/YouTube kitleleri tüm izleyicileri temsil etmez; yüzdeler istatistiksel temsil olarak sunulmaz.
12. Maliyet kontrolü: cache, günlük bütçe, IP rate limit (varsayılan 60/saat, 300/gün) ve maksimum yorum sayısı olmadan public deploy yapılmaz.
13. Kullanıcı açıkça istemedikçe deploy/demo/submission işlemi yapılmaz. Commit/push yalnızca kullanıcı talimatıyla ve secret taramasından sonra yapılır.
