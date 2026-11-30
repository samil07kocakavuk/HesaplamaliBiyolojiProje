# Demo Video Planı (3–5 dakika)

Video Unlisted veya Public olacak. Kamera zorunlu değil; ekran kaydı + sesli anlatım yeterli.

## 00:00–00:20 — Canlı ürün

- Tarayıcı adres çubuğunda canlı URL görünsün.
- Ana sayfada MediaPulse başlığı ve arama alanı görünsün.

## 00:20–02:00 — Ana akış

1. Ana sayfadaki **Film / Dizi / Oyun** switch’ini göster; tek büyük poster grid’ini değiştir.
2. Filmlerden bir postere tıkla; seçilen içerik ve otomatik analiz yüklemesi görünsün.
3. Büyük arama kutusuna “Dune: Part Two” yaz; posterli arama sonuçlarından birine tıkla; otomatik analiz başlasın.
4. Dönen AI yükleme animasyonunu ve “Topluluk okuması hazırlanıyor” durumunu göster.
5. Sonuç ekranında:
   - “Topluluğun büyük kısmı bu filmi izlemeye değer buluyor” karar cümlesi
   - **Duygu metresi**: olumlu / kararsız / olumsuz yüzdeleri
   - Tür, yaş derecesi ve nedenleri, süre / sezon-bölüm, izleme platformu
   - En çok övülen 2 tema
   - En çok eleştirilen 2 tema
   - **Spoiler’sız özet**, sonra spoiler butonunu açıp **spoiler’lı detay**
   - **Zevk eşleşmesi:** “Bunu sevdiysen bunlara da şans ver” altında 4-5 poster; bir öneri kartına tıkla
   - **İzledikten sonra detaylar:** foreshadowing ve küçük göndermeler
   - “Kime göre izlenir / izlenmez”
   - En altta tek **“Bu açıklama faydalı mı?”** oyu ver; sayacın değiştiğini göster.
   - Katalogu aşağı kaydır; her seferinde **30 yeni kart** geldiğini ve **+ 30 … daha** butonunu göster.
6. Aynı filmi tekrar analiz et; cache’ten hızlı döndüğünü göster.
7. Türü **Oyun** yap; “ELDEN RING” ara, posterli sonuca tıkla ve otomatik analizi başlat.
8. Sonuçta “Topluluğun büyük kısmı bu oyunu oynamaya değer buluyor” cümlesini ve oyuncu odaklı “Kime göre oynanır / oynanmaz” bölümünü göster.
9. İstersen türü **Dizi** yapıp “Breaking Bad” aramasının TMDB TV posterli sonuçlarını göster.

## 02:00–02:40 — Hata/veri yetersizliği

Şunlardan birini göster:

- Var olmayan/çok niş bir film, dizi veya oyun araması → “yeterli yorum bulunamadı” mesajı.
- Boş arama veya geçersiz yıl → doğrulama hatası.
- API limiti/anahtar hatası → kullanıcıya anlaşılır hata.

## 02:40–03:30 — CI/CD ve test

- GitHub Actions sekmesinde yeşil CI koşusunu göster.
- Kısa süre test çıktısını göster:
  `pytest tests/backend -q` ve `ruff check`.
- `/health` endpoint’inin 200 döndüğünü göster.

## 03:30–04:10 — Proje dizini ve AI aracı

- `src/backend`, `src/frontend`, `tests`, `docs` yapısını göster.
- Kullanılan AI kodlama aracının ekranını/oturumunu kısaca göster.
- `docs/03_AI_WORKFLOW.md` içinden gerçek bir AI hatası + düzeltmeyi göster (Steam endpoint veya `tmdb_id` kimliği).

## 04:10–04:30 — Kapanış

- Ürünün sınırlaması: “Kamusal yorumlara dayalı özet; tüm izleyicileri/oyuncuları temsil etmez.”
- Repo ve canlı URL tekrar görünsün.

## Kayıt öncesi kontrol

- [ ] Canlı URL localhost değil.
- [ ] `/health` 200.
- [ ] En az bir gerçek analiz ve bir hata senaryosu çalışıyor.
- [ ] Tek “Faydalı / Faydalı değil” oyu çalışıyor; kaynak linkleri görünmüyor.
- [ ] CI yeşil.
- [ ] API anahtarı ekranda görünmüyor.
- [ ] Video Unlisted/Public.
- [ ] `SUBMISSION.json` içindeki zaman damgaları gerçek videoyla eşleşiyor.
