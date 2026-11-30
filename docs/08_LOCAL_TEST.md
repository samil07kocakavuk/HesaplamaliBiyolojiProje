# Yerel Test Rehberi

## Adresler

- Frontend: http://localhost:3000
- Backend: http://localhost:8000
- Health: http://localhost:8000/health
- API Docs: http://localhost:8000/docs

## Stack'i başlat / durdur

```bash
docker compose up -d
docker compose stop
```

`docker compose down -v` kullanma; PostgreSQL cache volume’ü silinir.

## Deneme senaryosu

1. Ana sayfadaki **Film / Dizi / Oyun** switch’ini dene; tek büyük poster grid’inin değiştiğini gör.
2. Katalogdan bir postere tıkla; seçilen içerik ve otomatik analiz yüklemesi görünmeli.
3. Tür **Film** seçiliyken `Interstellar` + `2014` ara; posterli sonuçlardan birine tıkla.
4. İlk analiz ~6-18 sn sürer; temaları ve TMDB/Trakt/YouTube kaynaklarını kontrol et.
5. Aynı filmi tekrar analiz et → “Önbellekten getirildi” görünmeli.
6. Türü **Dizi** yap; `Breaking Bad` ara; TMDB TV posterli sonucuna tıkla. Kaynaklarda TMDB + Trakt + YouTube görünmeli.
7. Türü **Oyun** yap; `ELDEN RING` ara; Steam AppID’si 1245620 olan posterli sonuca tıkla. Kaynaklarda Steam + YouTube görünmeli; karar etiketi **Oyna** olmalı.

Hazır cache:

- `Dune: Part Two` / `2024`
- `Oppenheimer` / `2023`

## Beklenen davranış

- Film/dizi/oyun bulunamazsa kategoriye uygun anlaşılır hata.
- Yeterli yorum yoksa “yeterli yorum bulunamadı” mesajı.
- Gemini/API hatasında kullanıcıya 502/504 mesajı; API anahtarı ekranda görünmez.
- Aynı kategori + medya + dil için 24 saat cache.
- Duygu metresi: olumlu/kararsız/olumsuz yüzdeleri ve etiketleme kapsamı.
- Künye paneli: tür, yaş derecesi/nedenleri, süre / sezon-bölüm, platformlar; oyunlarda HLTB süreleri.
- Film/dizi için İzle / Kararsız / İzleme; oyun için Oyna / Kararsız / Oynama kararı ve gerekçesi.
- Spoiler’sız özet varsayılan; spoiler’lı detay toggle arkasında.
- Açıklamanın altında tek “Faydalı / Faydalı değil” oyu; aynı ziyaretçi oyunu değiştirebilir.
- “Bunu sevdiysen bunlara da şans ver” altında 4-5 poster; karta tıklayınca yeni analiz başlar.
- Analiz sırasında dönen yükleme animasyonu görünür.
- Katalog aşağı kaydırıldıkça sunucudan 30’ar kart yüklenir; “+ 30 … daha” butonu da çalışır.
- Günlük analiz limiti ve IP rate limit aktif.

## Sorun giderme

```bash
docker compose ps
docker compose logs backend --tail 50
docker compose logs frontend --tail 30
curl -i http://localhost:8000/health
```

- Docker Desktop kapalıysa stack kalkmaz.
- Eski yerel `dev.db` yeni `source/external_id` kolonlarını içermiyorsa backend açılmaz. Yerel dosyayı silip `scripts/init_db.py` komutunu yeniden çalıştırın. Üretim PostgreSQL şeması otomatik migrate edilir.
- Backend’i `.env` değişikliğinden sonra yeniden oluştur:
  ```bash
  docker compose up -d --force-recreate backend
  ```

## Güvenlik

- Anahtarlar yalnızca `.env` içinde; gitignore’da.
- Frontend’e API anahtarı verilmez.
- Commit/push/deploy yapılmadı; bu rehber local çalışma içindir.
