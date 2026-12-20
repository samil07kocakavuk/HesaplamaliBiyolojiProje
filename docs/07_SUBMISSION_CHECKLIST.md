# Teslim Kontrol Listesi

Son güncelleme: 2026-12-20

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
- [x] `docs/02_ARCHITECTURE.md` Mermaid + ERD + API + 12 ADR
- [x] `docs/03_AI_WORKFLOW.md` gerçek AI kullanımı ve hataları
- [x] `docs/04_TEST_REPORT.md` gerçek test sonuçları
- [x] `src/` ve `tests/` yapısı mevcut
- [x] Zorunlu dosya/başlık doğrulayıcısı: `scripts/validate_submission.py`

## Test ve kalite

- [x] `pytest tests/backend -q` → 64 test senaryosu
- [x] `ruff check src/backend tests scripts` → temiz
- [x] Frontend `npm run build` ve Playwright E2E (`4 test`) → başarılı
- [x] Docker Compose stack ve tek-image `Dockerfile` → çalışıyor
- [x] Gerçek TMDB + Trakt + Steam + YouTube + Gemini analizi → başarılı
- [x] Cache hit → doğrulandı
- [ ] `testing-and-reorganization` → `main` birleştirmesi sonrası son GitHub Actions koşusu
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

- [x] İlk iskelet commit’i ve aşamalı geliştirme commit geçmişi mevcut
- [ ] `testing-and-reorganization` dalındaki son geliştirmelerin `main` dalına birleştirilmesi
- [ ] Final commit’lerden sonra `submission/git_history.txt` dosyasının `sh scripts/package_submission.sh` ile yenilenmesi

`.env` gitignore’da olduğu için commit’lere girmez.

## Mevcut blocker’lar

- Deploy için platform hesapları ve push izni.
- Gerçek canlı URL olmadan demo videosu ve `SUBMISSION.json` tamamlanamaz.
- Ekip öğrenci numaraları/rolleri kullanıcı tarafından girilecek.
