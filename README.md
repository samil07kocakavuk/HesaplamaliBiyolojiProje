# MediaPulse

Filmler hakkındaki gerçek izleyici yorumlarını Trakt, TMDB ve YouTube’dan toplayıp kaynaklarıyla birlikte özetleyen web uygulaması.

## Proje Özeti

MediaPulse, bir film hakkında karar vermek isteyen kullanıcıya yalnızca puan değil, **insanların neyi neden sevdiğini veya eleştirdiğini** gösterir. Yorumlar resmi API’lerden alınır; Gemini yalnızca temizlenmiş yorumları özetler. Modelin uydurduğu kaynak URL’leri kabul edilmez.

- Film arama (TMDB)
- Trakt yorumları, TMDB review’ları, YouTube yorumları
- **Duygu metresi:** olumlu/kararsız/olumsuz yüzdeleri (model etiketlemesi)
- **İzle / Kararsız / İzleme** kararı ve gerekçesi
- **Spoiler’sız özet** + isteğe bağlı **spoiler’lı detay**
- Kime göre izlenir / izlenmez
- Olumlu/olumsuz temalar, izleyici özeti, kaynak linkleri
- Kaynak başına anonim 👍/👎 geri bildirimi
- Türkçe/İngilizce analiz
- 24 saatlik PostgreSQL cache
- `/health`, rate limit ve günlük bütçe kontrolü

Ayrıntılar: [PRD](docs/01_PRD.md), [Mimari](docs/02_ARCHITECTURE.md), [Demo planı](docs/05_DEMO_SCRIPT.md), [Deploy planı](docs/06_DEPLOY.md), [Reddit notu](docs/09_REDDIT.md), [Kota tablosu](docs/11_QUOTAS.md), [HF Spaces deploy](docs/12_HF_SPACES.md).

## Teknoloji Yığını

- Frontend: Next.js, TypeScript, CSS
- Backend: Python 3.13, FastAPI, SQLAlchemy
- Veritabanı: PostgreSQL
- LLM: Google Gemini (Flash)
- Veri kaynakları: TMDB, Trakt, YouTube Data API
- Altyapı: Docker, Docker Compose, GitHub Actions

## Kurulum

Ön koşullar: Python 3.13, Node.js 22+, Docker (opsiyonel).

```bash
cp .env.example .env
```

`.env` içine şu anahtarları gir:

| Değişken | Kaynak |
|---|---|
| `TMDB_READ_TOKEN` veya `TMDB_API_KEY` | themoviedb.org → Settings → API |
| `TRAKT_CLIENT_ID` | developer.trakt.tv → Create App |
| `YOUTUBE_API_KEY` | Google Cloud → YouTube Data API v3 |
| `GEMINI_API_KEY` | aistudio.google.com/apikey |

### Yerel backend

PostgreSQL yoksa hızlı deneme için `.env` içinde:

```bash
DATABASE_URL=sqlite+aiosqlite:///./dev.db
```

```bash
python -m venv .venv
./.venv/Scripts/python.exe -m pip install -r src/backend/requirements-dev.txt
./.venv/Scripts/python.exe scripts/init_db.py
./.venv/Scripts/python.exe -m uvicorn src.backend.app.main:app --reload --port 8000
```

`http://localhost:8000/health` ve `http://localhost:8000/docs` açılmalı.

### Yerel frontend

```bash
cd src/frontend
npm install
npm run dev
```

`http://localhost:3000`.

### Docker

```bash
docker compose up --build
```

Frontend `http://localhost:3000`, backend `http://localhost:8000`.

## Test ve Lint

```bash
./.venv/Scripts/python.exe -m pytest tests/backend -q
./.venv/Scripts/python.exe -m ruff check src/backend tests scripts
cd src/frontend && npm run build
```

## API

| Method | Endpoint | Amaç |
|---|---|---|
| GET | `/health` | Servis durumu |
| GET | `/api/movies/search?q=&year=` | Film arama |
| POST | `/api/analyses` | Film analizi |
| GET | `/api/analyses/{id}` | Analiz sonucu |
| GET | `/api/analyses?limit=20` | Son analizler |
| POST | `/api/feedback` | Kaynağa anonim oy |
| GET | `/api/feedback/{analysis_id}` | Kaynak oy sayıları |

## Veri ve Sınırlamalar

- Yorumlar yalnızca erişilebilen kamusal kaynaklardan gelir.
- Trakt/TMDB/YouTube kitleleri tüm izleyicileri temsil etmez.
- Kaynakların silinmesi/yenilenmesi durumunda özet eskiyebilir; cache 24 saatle sınırlıdır.
- X/Twitter, Reddit veya IMDb scraping yapılmaz.
- Trakt verisi kullanılırken attribution gösterilir: “MediaPulse uses Trakt but is not endorsed or certified by Trakt.”

## Canlı Erişim

Deploy sonrası doldurulacak:

- Canlı uygulama: `[DEPLOY SONRASI]`
- Health: `[DEPLOY SONRASI]/health`

## Ekip

Ekip üyeleri ve sorumlulukları final teslimde `SUBMISSION.json` içinde güncellenecek.
