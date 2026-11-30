# Teslim Kontrol Listesi

Son güncelleme: 2026-11-29

## Depo ve yapı

- [x] `SUBMISSION.json` mevcut ve geçerli JSON
- [x] `README.md` mevcut
- [x] `AGENTS.md` mevcut
- [x] `Dockerfile` mevcut ve backend image’ı build edildi
- [x] `docker-compose.yml` mevcut; Postgres + backend + frontend çalıştı
- [x] `.env.example` mevcut
- [x] `.gitignore` mevcut; `.env`, `.venv`, `node_modules`, `.next`, `*.db` hariç
- [x] `.github/workflows/ci.yml` mevcut; lint + test + build + Docker
- [x] `docs/01_PRD.md` zorunlu başlıklarla mevcut
- [x] `docs/02_ARCHITECTURE.md` Mermaid + ERD + API + 4 ADR
- [x] `docs/03_AI_WORKFLOW.md` gerçek AI kullanımı ve hataları
- [x] `docs/04_TEST_REPORT.md` gerçek test sonuçları
- [x] `src/` ve `tests/` yapısı mevcut
- [x] Zorunlu dosya/başlık doğrulayıcısı: `scripts/validate_submission.py`

## Test ve kalite

- [x] `pytest tests/backend -q` → 16 passed
- [x] `ruff check src/backend tests scripts` → temiz
- [x] Frontend `npm run build` → başarılı
- [x] Docker Compose stack → çalışıyor
- [x] Gerçek TMDB + Trakt + YouTube + Gemini analizi → başarılı
- [x] Cache hit → doğrulandı
- [ ] Uzak GitHub Actions koşusu → push sonrası
- [ ] Canlı ortamda ana akış testi → deploy sonrası

## SUBMISSION.json

- [x] `project_name`
- [x] `repo_url`
- [x] `tech_stack`
- [x] `ai_tools_used`
- [x] `team_members` isim/GitHub alanları
- [ ] `live_url` → deploy sonrası
- [ ] `health_endpoint` → deploy sonrası
- [ ] `ci_run_url` → gerçek yeşil run sonrası
- [ ] `demo_video_url` → video sonrası
- [ ] `demo_timestamps` → gerçek video ile
- [ ] `student_id` ve `role` alanları → ekip tarafından doldurulacak

## Deploy

- [ ] Backend için Render/Railway servisi
- [ ] Frontend için Vercel projesi
- [ ] PostgreSQL için Neon/Supabase
- [ ] Ortam değişkenleri (`.env` değerleri) hosting paneline girildi
- [ ] `CORS_ORIGINS` frontend domainine ayarlandı
- [ ] `/health` canlıda 200
- [ ] Canlı kategori switch kataloğu + posterli arama + karta tıklayınca analiz
- [ ] Film/dizi/oyun analizi; kaynak URL’leri gizli, tek analiz oyu
- [ ] Cache hit canlıda

## Demo videosu

- [ ] 3-5 dakika, Unlisted/Public
- [ ] İlk 20 sn canlı URL
- [ ] Ana akış: ara → analiz → temalar → kaynak
- [ ] Hata/veri yetersizliği senaryosu
- [ ] GitHub Actions yeşil ekranı
- [ ] Proje dizini + AI aracı
- [ ] `docs/05_DEMO_SCRIPT.md` zaman planına uygun

## Teslim paketi

- [ ] `repo_bundle.txt` güncel (gitingest/repomix)
- [ ] `git_history.txt` güncel
- [ ] Üç dosya `EkipAdi_Teslim.zip` içinde
- [ ] `SUBMISSION.json` içinde placeholder kalmadı
- [ ] `python scripts/validate_submission.py --strict` → 0 hata/uyarı

Paketleme yardımcısı:

```bash
sh scripts/package_submission.sh
```

Bu komut `submission/` altında üç dosyayı üretir; `.env`, `.venv`, `node_modules`, `.next` paket dışında kalır.

## Git geçmişi

- [x] İlk iskelet commit’i mevcut
- [ ] Gerçek geliştirme commit’leri → şu an working tree’de, commit edilmedi
- [ ] `git_history.txt` commit’lerden sonra yeniden üretilecek

Önerilen local commit sırası (push yok):

1. `chore: scaffold backend and configuration`
2. `feat: add TMDB, Trakt and YouTube adapters`
3. `feat: add Gemini analysis and source validation`
4. `feat: add analysis cache, API and limits`
5. `feat: add Next.js search and analysis UI`
6. `test: cover adapters, analysis, cache and API`
7. `chore: add Docker and CI pipeline`
8. `docs: add PRD, architecture, AI log and test report`

`.env` gitignore’da olduğu için commit’lere girmez. `submission/git_history.txt` bu commit’lerden sonra `sh scripts/package_submission.sh` ile yenilenmeli.

## Mevcut blocker’lar

- Deploy için platform hesapları ve push izni.
- Gerçek canlı URL olmadan demo videosu ve `SUBMISSION.json` tamamlanamaz.
- Ekip öğrenci numaraları/rolleri kullanıcı tarafından girilecek.
