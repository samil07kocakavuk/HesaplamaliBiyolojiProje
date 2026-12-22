# MediaPulse

Film, dizi ve oyunlar hakkındaki gerçek izleyici/oyuncu yorumlarını TMDB, Trakt, Steam ve YouTube’dan toplayıp kaynaklarıyla birlikte özetleyen web uygulaması.

## Proje Özeti

MediaPulse, bir içerik hakkında karar vermek isteyen kullanıcıya yalnızca puan değil, **insanların neyi neden sevdiğini veya eleştirdiğini** gösterir. Yorumlar resmi veya genel erişime açık API’lerden alınır; Gemini yalnızca temizlenmiş yorumları özetler. Modelin uydurduğu kaynak URL’leri kabul edilmez.

- Kategori switch’li keşif rafları, sol filtreli keşif ve büyük katalog: yayınlanmış film/dizi/oyunlar, posterli grid; sayfalamayla sunucudan 30’ar yeni kart
- Film, dizi ve kişi arama (TMDB), oyun ve geliştirici/yayıncı arama (SteamSpy + Steam StoreBrowse) — anlık öneriler ve görselli sonuç ızgarası
- Oyun fragmanları: YouTube Data API; yoksa Steam StoreBrowse fragmanı
- Karta tıkla → fragman, yapım künyesi ve kadrolu zengin önizleme paneli + AI yorum analizine geçiş
- Film/dizi için TMDB review’ları, Trakt yorumları ve YouTube yorumları
- Oyun için Steam kullanıcı incelemeleri ve YouTube yorumları
- **Opsiyonel Gemini web araştırması:** Google Search grounding ile ek kaynak/görüş havuzu (varsayılan kapalı; Google Search kotası gerekir)
- **İçerik künyesi:** tür, yaş derecelendirmesi ve nedenleri, film süresi, dizi sezon/bölüm sayısı, izleme platformları
- **Oyun bitirme süresi:** HowLongToBeat ana hikâye / yan içerik / %100 süreleri
- **Duygu metresi:** olumlu/kararsız/olumsuz yüzdeleri (model etiketlemesi)
- **İzle / Kararsız / İzleme** veya oyunlar için **Oyna / Kararsız / Oynama** kararı ve gerekçesi
- **Spoiler’sız özet** + isteğe bağlı **spoiler’lı detay**
- Kime göre izlenir/oynanır, kime göre izlenmez/oynanmaz
- **Zevk eşleşmesi:** “Bunu sevdiysen bunlara da şans ver” başlığı altında 4-5 tıklanabilir poster; karta tıklayınca o içerik analiz edilir
- **İzledikten sonra detaylar:** foreshadowing, küçük göndermeler ve fark edilmemiş detaylar; yorum kaynaklı veya AI genel bilgisi etiketiyle
- Olumlu/olumsuz temalar ve topluluk özeti
- Analiz başına tek “Faydalı / Faydalı değil” geri bildirimi
- **Kişisel profil ve kullanıcı hesabı (`/auth`, `/profile`):** misafir giriş zorunluluğu olmadan doğrudan gezinme; favoriye ekleme veya üst bardan giriş/kayıt (e-posta/şifre + Google OAuth); *Favorilerim*, *Sonra İzle/Oyna* ve *Tamamlananlar* listeleri; *Takip Edilen Dizilerde Yeni Bölümler* bildirimleri; favori ve son aramalara göre kişiselleştirilmiş öneri rafları
- Belirgin, büyük arama kutusu; AI çalışırken animasyonlu yükleme durumu
- Çok dilli arayüz ve analiz (`tr`, `en`, `zh`, `hi`, `es`, `ar`) + ülke/bölge seçici ve açık/koyu tema
- 24 saatlik PostgreSQL analiz cache’i ve keşif rafları için TTL payload cache’i (`cached_payloads`)
- `/health`, rate limit ve günlük bütçe kontrolü

Ayrıntılar: [PRD](docs/01_PRD.md), [Mimari](docs/02_ARCHITECTURE.md), [AI Çalışma Günlüğü](docs/03_AI_WORKFLOW.md), [Test Raporu](docs/04_TEST_REPORT.md).

## Teknoloji Yığını

- Frontend: Next.js, TypeScript, CSS
- Backend: Python 3.13, FastAPI, SQLAlchemy
- Veritabanı: PostgreSQL
- LLM: Google Gemini (Flash)
- Veri kaynakları: TMDB, Trakt, Steam Store/Web API, YouTube Data API
- Altyapı: Docker, Docker Compose, GitHub Actions

## Tek Komutla Çalıştırma

Docker Desktop açıkken:

```bash
sh scripts/up.sh
```

`make` kuruluysa kısayol:

```bash
make up
```

Betik `.env` yoksa `.env.example`’dan oluşturur, üç servisi build edip başlatır ve health kontrolünü bekler. İlk build 5–10 dakika sürebilir; sonraki başlatmalar hızlıdır.

Adresler:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:8000`
- Health: `http://localhost:8000/health`

Tam uygulama **Docker Compose** ile üç servis (PostgreSQL + backend + frontend) olarak da çalışır. Compose, kök Dockerfile’daki `backend` hedefini kullanır; varsayılan `docker build .` ise tek-image frontend+backend paketini üretir.

### Tek image ile çalıştırma

Frontend’i statik export edip backend’den servis eden, SQLite kullanan tek image:

```bash
docker build -t mediapulse .
docker run --rm -p 8000:8000 \
  --env-file .env \
  -v mediapulse-data:/data \
  mediapulse
```

Bu image bu makinede **~72 saniyede** build edildi; Compose’un çift image build’inden belirgin biçimde hızlıdır.

`--env-file .env` yalnızca API anahtarları içindir; standalone image veritabanı olarak `/data/mediapulse.db` SQLite kullanır. Uygulama:

- `http://localhost:8000`
- `http://localhost:8000/health`

`SUBMISSION`/demo ve gerçek deploy için üç servisli Compose akışı kullanılabilir.

## Kurulum

Ön koşullar: Python 3.13, Node.js 22+, Docker (opsiyonel).

`.env` dosyası zorunlu değildir; Docker Compose onsuz da açılır. Tam veri için:

```bash
cp .env.example .env
```

| Değişken | Kaynak |
|---|---|
| `TMDB_READ_TOKEN` veya `TMDB_API_KEY` | themoviedb.org → Settings → API |
| `TRAKT_CLIENT_ID` | developer.trakt.tv → Create App |
| `YOUTUBE_API_KEY` | Google Cloud → YouTube Data API v3 |
| `GEMINI_API_KEY` | aistudio.google.com/apikey |
| `GEMINI_WEB_SEARCH_ENABLED` | Google Search grounding kotası varsa `true` |
| `HLTB_ENABLED` | HowLongToBeat oyun süreleri için `true` |
| `AUTH_SECRET_KEY` | JWT oturum imzalama anahtarı (üretimde rastgele güçlü değer) |
| `GOOGLE_CLIENT_ID` | Google Cloud Console → OAuth 2.0 Client ID (yapıştırıldığında Google ile giriş otomatik aktifleşir) |

Steam arama, detay ve yorum uç noktaları için ayrı anahtar gerekmez; Steam anonim isteklerde daha düşük rate limit uygular.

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

> Eski bir `dev.db` dosyası yeni medya kimliği kolonlarını içermiyorsa `init_db.py` açık bir hata verir. Yerel SQLite dosyasını silip `init_db.py` komutunu yeniden çalıştırın; üretim PostgreSQL şeması otomatik güncellenir.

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
cd src/frontend && npx tsc --noEmit && npm run build && npm run test:e2e
```

## API

| Method | Endpoint | Amaç |
|---|---|---|
| GET | `/health` | Servis ve veritabanı durumu |
| GET | `/api/catalog?category=movie\|series\|game&offset=0&limit=30` | Sayfalı popüler katalog |
| GET | `/api/shelves?category=movie\|series\|game&language=tr&region=TR` | Bölgesel ve dile duyarlı ana sayfa rafları |
| GET | `/api/suggest?category=movie\|series\|game&q=` | Anlık medya, kişi ve stüdyo arama önerileri |
| GET | `/api/discover?category=movie\|series\|game&...` | Tür, yıl, puan, ödül ve platform filtreli sayfalı keşif |
| GET | `/api/preview/{category}/{external_id}` | Analiz öncesi zengin önizleme (fragman, künye, kadro, hazır cache) |
| GET | `/api/search?category=movie\|series\|game&q=&year=` | Görselli kategoriye göre arama |
| POST | `/api/analyses` | Seçilen film/dizi/oyun analizi |
| GET | `/api/analyses/{id}` | Analiz sonucu |
| GET | `/api/analyses?limit=20` | Son analizler |
| POST | `/api/analysis-feedback` | Analize tek anonim oy |
| GET | `/api/analysis-feedback/{analysis_id}` | Analiz oy sayıları |
| GET | `/api/auth/config` | Google OAuth yapılandırma durumu |
| POST | `/api/auth/register` | E-posta ve şifre ile yeni kullanıcı kaydı |
| POST | `/api/auth/login` | E-posta ve şifre ile oturum açma |
| POST | `/api/auth/google` | Google OAuth (`id_token` / `access_token`) ile giriş |
| GET / PATCH | `/api/auth/me` | Aktif kullanıcı profili görüntüleme ve güncelleme |
| POST | `/api/auth/change-password` | Şifre güncelleme ve oturum yenileme |
| GET / PUT / DELETE | `/api/profile/library` | Favori, *Sonra İzle/Oyna* ve *Tamamlandı* listesi yönetimi (`/{category}/{external_id}` ile silme) |
| GET / POST / DELETE | `/api/profile/favorites` | Hızlı favori ekleme, çıkarma (`/{category}/{external_id}`) ve listeleme |
| GET / POST / DELETE | `/api/profile/history` | Arama ve analiz geçmişi listeleme, kaydetme ve silme (`/{entry_id}` ile tekil silme) |
| GET | `/api/profile/episodes` | Favori dizilerde son çıkan ve yaklaşan yeni bölümler + bildirim sayacı |
| GET | `/api/profile/recommendations` | Favori ve son aramalara göre kişiselleştirilmiş öneri rafları |
| GET | `/api/admin/usage` | Günlük analiz, token ve maliyet özeti (admin token ile) |

Analiz isteği:

```json
{
  "category": "game",
  "external_id": "1245620",
  "language": "tr",
  "region": "TR"
}
```

`external_id` film/dizi için TMDB kimliği, oyun için Steam AppID’dir. Arama ve katalog yanıtları `category`, `source`, `external_id`, `title`, `release_date` ve `image_url` alanlarını döner. Oyun araması SteamSpy indeksi üzerinden yerelde yapılır; seçilen AppID’lerin künyesi ve fragmanı resmi `IStoreBrowseService` ile tek batch istekte alınır. Böylece Steam mağaza HTML/arama uçlarına istek atılmaz. Oyun fragmanı öncelikle YouTube Data API’den, yoksa Steam StoreBrowse’dan gelir. Film/dizi izleme sağlayıcıları için `WATCHMODE_API_KEY` varsa Watchmode, yoksa TMDB/JustWatch bölge verisi kullanılır; oyun kataloğu önce SteamSpy popüler listelerinden (2 hafta / tüm zamanlar; ccu/positive sırası), sonra CheapShark Steam fırsat sayfalarından alınır; oyun kapakları 460×215 Steam header görseliyle gösterilir; donanım/DLC başlıkları ve gelecek çıkışlı oyunlar elenir.

## Veri ve Sınırlamalar

- Yorumlar yalnızca erişilebilen kamusal kaynaklardan gelir; kaynak URL’leri analiz ekranında gösterilmez.
- Film/dizi için TMDB + Trakt + YouTube; oyun için Steam + YouTube kullanılır.
- Steam anonim yorum API’si rate limit uygulayabilir; uygulama 429’u kaynak hatası olarak raporlar.
- Steam arama ve künye akışı SteamSpy indeksi + resmi `IStoreBrowseService` batch çağrısıyla çalışır; mağaza HTML/arama uçlarına ve AppDetails’a bağımlı değildir. Popüler SteamSpy indeksi ilk 1000 oyunu kapsar. Oyun fragmanı YouTube Data API’den, yoksa StoreBrowse’dan gelir.
- Katalog tüm arşiv değil, TMDB popüler film/dizileri, SteamSpy popüler oyunları ve CheapShark Steam fırsatlarından oluşan bir seçkidir. Çıkış tarihi gelecekte olan veya Steam’de “coming soon” olan içerikler katalog, arama ve benzer önerilerden çıkarılır; Steam oyun araması SteamSpy’nin popüler ilk 1000 kaydıyla sınırlıdır.
- Google Search grounding bu projede mevcut anahtarda **429 kota** döndüğü için varsayılan olarak kapalıdır; `GEMINI_WEB_SEARCH_ENABLED=true` ve uygun kota ile ek web kaynakları toplanır.
- Steam/TMDB/Trakt/YouTube kitleleri tüm izleyicileri veya oyuncuları temsil etmez.
- Kaynakların silinmesi/yenilenmesi durumunda özet eskiyebilir; cache 24 saatle sınırlıdır.
- X/Twitter, Reddit veya IMDb scraping yapılmaz.
- Trakt verisi kullanılırken attribution gösterilir: “MediaPulse uses Trakt but is not endorsed or certified by Trakt.”

## Canlı Erişim

- Canlı uygulama: https://mediapulse.samilk.dev
- Health: https://mediapulse.samilk.dev/health

## Ekip

| Ad Soyad | GitHub | Rol |
|---|---|---|
| İsmail Şamil Kocakavuk | `@samil07kocakavuk` | Backend, DevOps & Deployment |
| Engin Kılıç | `@EnginKilic16` | PRD, Architecture, QA & Docs |
| Mehmet Emir Ersoy | `@emirersoyy` | Frontend & i18n |
| Ahmet Can Yıldız | `@AhmetCanYildiz` | Auth, Profile & Personalization |
| Emre Durmuş | `@yaniych` | Frontend Architecture & Discovery |
