# Hugging Face Spaces ile Backend (kart gerekmez)

Render kart doğrulaması istemiyorsan backend'i Hugging Face Spaces'te Docker
olarak çalıştırabilirsin. Vercel frontend ve Neon PostgreSQL de kart istemez.

## 1. HF hesabı ve Space

1. https://huggingface.co/join → ücretsiz hesap.
2. https://huggingface.co/new-space:
   - Space name: `mediapulse-api`
   - SDK: **Docker**
   - Hardware: **CPU basic (free)**
   - Visibility: **Public** (private Space'e frontend token olmadan erişemez)
3. Create Space.

## 2. Space dosyaları

Space reposunda iki dosya olmalı:

- `README.md` → `deploy/hf-space/README.md` içeriği
- `Dockerfile` → `deploy/hf-space/Dockerfile` içeriği

En kolay yol: Space sayfasında **Files → Add file** ile bu iki dosyayı
kopyala/yapıştır. Alternatif olarak Space reposunu klonlayıp dosyaları kopyala:

```bash
git clone https://huggingface.co/spaces/<kullanici>/mediapulse-api
cp deploy/hf-space/README.md deploy/hf-space/Dockerfile mediapulse-api/
cd mediapulse-api
git add README.md Dockerfile
git commit -m "feat: add MediaPulse API container"
git push
```

Push sırasında HF kullanıcı adı + **access token** ister. Token:
https://huggingface.co/settings/tokens (write yetkisi).

Space her commit'te Docker image'ı yeniden build eder.

## 3. Secret ve variable'lar

Space → **Settings → Variables and secrets**.

Secrets:

| Ad | Değer |
|---|---|
| `DATABASE_URL` | Neon pooled connection string |
| `TMDB_READ_TOKEN` | TMDB v4 token |
| `TRAKT_CLIENT_ID` | Trakt Client ID |
| `YOUTUBE_API_KEY` | YouTube API key |
| `GEMINI_API_KEY` | Gemini API key |
| `ADMIN_TOKEN` | rastgele uzun string |
| `AUTH_SECRET_KEY` | üretim JWT oturumları için rastgele uzun güçlü string |
| `CORS_ORIGINS` | `http://localhost:3000` (Vercel URL'si sonra eklenir) |
| `GOOGLE_CLIENT_ID` | *(opsiyonel)* Google OAuth 2.0 Client ID |
| `WATCHMODE_API_KEY` | *(opsiyonel)* Watchmode API key |

Variables:

| Ad | Değer |
|---|---|
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
| `GEMINI_FALLBACK_MODELS` | `gemini-3.1-flash-lite` |
| `GEMINI_WEB_SEARCH_ENABLED` | `false` |
| `HLTB_ENABLED` | `true` |

## 4. Space URL ve health

Space hazır olunca URL:

```text
https://<kullanici>-mediapulse-api.hf.space
```

Test:

```bash
curl -i https://<kullanici>-mediapulse-api.hf.space/health
```

`{"status":"ok","db":"ok"}` dönmeli.

## 5. Vercel frontend

Vercel → root `src/frontend` → `NEXT_PUBLIC_API_URL=https://<kullanici>-mediapulse-api.hf.space` (ve Google ile giriş açılacaksa opsiyonel `NEXT_PUBLIC_GOOGLE_CLIENT_ID`) → deploy.

Sonra HF Space `CORS_ORIGINS` değerine Vercel URL'sini ekle:

```text
https://<vercel-app>.vercel.app,http://localhost:3000
```

Space restart edilince ayar devreye girer.

## Notlar

- HF Space container'ı user 1000 olarak çalışır; Dockerfile buna göre yazıldı.
- Space diski kalıcı değildir; veri Neon'da tutulur.
- Space her commit'te public GitHub repo'yu yeniden clone eder.
- Ücretsiz CPU basic; analiz harici API'lerde olduğu için yeterli.
