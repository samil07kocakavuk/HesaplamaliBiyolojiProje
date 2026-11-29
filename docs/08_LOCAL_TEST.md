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

1. `Interstellar` + `2014` ara.
2. Sonuçlardan **Interstellar**’ı seç.
3. “Analiz et” → ilk analiz ~6-10 sn.
4. Temaları ve TMDB/Trakt/YouTube kaynaklarını kontrol et.
5. Aynı filmi tekrar analiz et → “Önbellekten getirildi” görünmeli.

Hazır cache:

- `Dune: Part Two` / `2024`
- `Oppenheimer` / `2023`

## Beklenen davranış

- Film bulunamazsa anlaşılır hata.
- Yeterli yorum yoksa “yeterli yorum bulunamadı” mesajı.
- Gemini/API hatasında kullanıcıya 502/504 mesajı; API anahtarı ekranda görünmez.
- Aynı film + dil için 24 saat cache.
- Duygu metresi: olumlu/kararsız/olumsuz yüzdeleri ve etiketleme kapsamı.
- İzle / Kararsız / İzleme kararı; gerekçesi.
- Spoiler’sız özet varsayılan; spoiler’lı detay toggle arkasında.
- Kaynak kartlarında 👍/👎; aynı ziyaretçi oyunu değiştirebilir.
- Günlük analiz limiti ve IP rate limit aktif.

## Sorun giderme

```bash
docker compose ps
docker compose logs backend --tail 50
docker compose logs frontend --tail 30
curl -i http://localhost:8000/health
```

- Docker Desktop kapalıysa stack kalkmaz.
- Backend’i `.env` değişikliğinden sonra yeniden oluştur:
  ```bash
  docker compose up -d --force-recreate backend
  ```

## Güvenlik

- Anahtarlar yalnızca `.env` içinde; gitignore’da.
- Frontend’e API anahtarı verilmez.
- Commit/push/deploy yapılmadı; bu rehber local çalışma içindir.
