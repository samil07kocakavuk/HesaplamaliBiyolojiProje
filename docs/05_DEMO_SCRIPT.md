# Demo Video Planı (3–5 dakika)

Video Unlisted veya Public olacak. Kamera zorunlu değil; ekran kaydı + sesli anlatım yeterli.

## 00:00–00:20 — Canlı ürün

- Tarayıcı adres çubuğunda canlı URL görünsün.
- Ana sayfada MediaPulse başlığı ve arama alanı görünsün.

## 00:20–01:30 — Ana akış

1. “Dune: Part Two” ara, 2024 seç.
2. “Analiz et”e bas.
3. Yükleniyor durumunu göster.
4. Sonuç ekranında:
   - Genel eğilim ve **İzle / Kararsız / İzleme** kararı
   - **Duygu metresi**: olumlu / kararsız / olumsuz yüzdeleri
   - En çok övülen 2 tema
   - En çok eleştirilen 2 tema
   - **Spoiler’sız özet**, sonra spoiler butonunu açıp **spoiler’lı detay**
   - “Kime göre izlenir / izlenmez”
   - Kaynak linklerinden birine tıkla
   - Bir kaynakta 👍/👎 oy ver; sayacın değiştiğini göster
5. Aynı filmi tekrar analiz et; cache’ten hızlı döndüğünü göster.

## 01:30–02:10 — Hata/veri yetersizliği

Şunlardan birini göster:

- Var olmayan/çok niş bir film araması → “yeterli yorum bulunamadı” mesajı.
- Boş arama veya geçersiz yıl → doğrulama hatası.
- API limiti/anahtar hatası → kullanıcıya anlaşılır hata.

## 02:10–03:10 — CI/CD ve test

- GitHub Actions sekmesinde yeşil CI koşusunu göster.
- Kısa süre test çıktısını göster:
  `pytest tests/backend -q` ve `ruff check`.
- `/health` endpoint’inin 200 döndüğünü göster.

## 03:10–03:50 — Proje dizini ve AI aracı

- `src/backend`, `src/frontend`, `tests`, `docs` yapısını göster.
- Kullanılan AI kodlama aracının ekranını/oturumunu kısaca göster.
- `docs/03_AI_WORKFLOW.md` içinden gerçek bir AI hatası + düzeltmeyi göster.

## 03:50–04:10 — Kapanış

- Ürünün sınırlaması: “Kamusal yorumlara dayalı özet; tüm izleyicileri temsil etmez.”
- Repo ve canlı URL tekrar görünsün.

## Kayıt öncesi kontrol

- [ ] Canlı URL localhost değil.
- [ ] `/health` 200.
- [ ] En az bir gerçek analiz ve bir hata senaryosu çalışıyor.
- [ ] Kaynak linklerinden en az biri gerçekten açılıyor.
- [ ] CI yeşil.
- [ ] API anahtarı ekranda görünmüyor.
- [ ] Video Unlisted/Public.
- [ ] `SUBMISSION.json` içindeki zaman damgaları gerçek videoyla eşleşiyor.
