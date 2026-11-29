# Secret ve `.env` Paylaşımı

## Temel kural

- `.env` **asla** commit’lenmez, push’lanmaz, chat/WhatsApp/e-posta ile gönderilmez.
- Repoda yalnızca `.env.example` (boş/örnek değerler) bulunur.
- Her geliştirici kendi `.env` dosyasını `.env.example`’dan oluşturur.

## Yeni geliştirici ne yapmalı?

```bash
cp .env.example .env
```

Sonra değerleri **güvenli kanaldan** alıp kendi `.env` dosyasına girer.

## Değerleri paylaşma yöntemleri

1. **Önerilen:** 1Password / Bitwarden gibi bir parola yöneticisinin paylaşımlı kasası veya “tek kullanımlık secret link” özelliği.
2. **Alternatif:** `age` veya GPG ile şifrelenmiş dosya; şifre/anahtar ayrı kanaldan iletilir. Dosya açıldıktan sonra silinir.
3. **Geçici:** Platformun kendi secret store’u (Render Environment, Vercel Environment Variables, GitHub Actions Secrets).
4. **Kullanma:** Git, Slack/Discord, WhatsApp, e-posta, ekran görüntüsü, public gist.

## Deploy ortamı

- Render/Vercel paneline `.env` dosyası yüklenmez; değişkenler tek tek Environment/Secrets alanına girilir.
- Frontend’e yalnızca `NEXT_PUBLIC_API_URL` gibi public değerler verilir; API anahtarları asla frontend’e konmaz.

## Kontrol komutları

```bash
git check-ignore -v .env
git ls-files .env        # çıktı boş olmalı
git grep -n -E 'AQ\.|AIza|eyJhbGci' || echo CLEAN
```

## Anahtar sızarsa

1. İlgili konsoldan anahtarı **hemen iptal et / rotate et**.
2. Yeni anahtarı güvenli kanaldan dağıt.
3. Git geçmişine girdiyse `git filter-repo`/BFG ile temizle; sadece dosyayı silmek yetmez.
4. GitHub secret scanning uyarısını kontrol et.

## Bu proje için not

Anahtarlar geliştirme sırasında sohbet üzerinden paylaşıldı. Public demo/deploy öncesinde TMDB, Trakt, YouTube ve Gemini anahtarlarının **rotate edilmesi** önerilir. `.env` gitignore’da ve mevcut commit’lerde anahtar yok; yine de eski sohbet logları erişilebilirse anahtarlar risk altındadır.
