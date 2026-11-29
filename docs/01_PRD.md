# Ürün Gereksinim Dokümanı (PRD)

## Problem

Bir filmi izlemeye karar vermek isteyen kullanıcı, farklı platformlardaki izleyici yorumlarını tek tek okumak zorunda kalıyor. Puanlar film hakkında tek bir sayı veriyor; insanların filmi **neden** sevdiğini veya eleştirdiğini açıklamıyor. Trakt, TMDB ve YouTube’daki yorumlar dağınık, tekrarlı ve farklı uzunluklarda.

MediaPulse, seçilen film için erişilebilir kamusal izleyici yorumlarını toplar, temizler ve kaynaklarıyla birlikte kısa bir görüş özeti üretir.

## Hedef Kitle

- İzleyeceği filmi seçmeden önce gerçek izleyici tepkisini öğrenmek isteyen sinema izleyicileri.
- Türkçe veya İngilizce özet okuyarak hızlı karar vermek isteyen kullanıcılar.
- Filmler hakkındaki kamusal tartışmayı kaynaklarıyla incelemek isteyen içerik araştırmacıları.

## Kullanıcı Hikayeleri

- Bir film izlemek isteyen kullanıcı olarak, film adıyla arama yapmak istiyorum; böylece doğru filmi seçebileyim.
- Bir izleyici olarak, seçtiğim film hakkında gerçek izleyici yorumlarından özet görmek istiyorum; böylece filmin neden sevildiğini veya eleştirildiğini anlayayım.
- Bir kullanıcı olarak, yorumların yüzde kaçının olumlu, kararsız ve olumsuz olduğunu görmek istiyorum; böylece genel eğilimi hızlıca anlayayım.
- Bir kullanıcı olarak, “izle / kararsız / izleme” şeklinde net bir öneri görmek istiyorum; böylece karar vermem kolaylaşsın.
- Bir kullanıcı olarak, spoiler görmeden özet okuyabilmek ve istersem spoiler’lı bölümü açabilmek istiyorum.
- Bir kullanıcı olarak, bir kaynağın faydalı olup olmadığını oylayabilmek istiyorum; böylece kaynak kalitesine katkı vereyim.
- Bir kullanıcı olarak, en çok övülen ve eleştirilen özellikleri ayrı ayrı görmek istiyorum; böylece kendi zevkime göre karar verebileyim.
- Bir kullanıcı olarak, özetin hangi kaynaklara dayandığını görmek istiyorum; böylece sonuca güvenebileyim.
- Türkçe konuşan bir kullanıcı olarak, analizi Türkçe okuyabilmek istiyorum; böylece dili engel olmasın.
- Aynı filmi tekrar inceleyen kullanıcı olarak, sonucun hızlı gelmesini istiyorum; böylece beklemeden devam edeyim.
- Yönetici olarak, günlük API kullanımını ve maliyeti görmek istiyorum; böylece bütçe kontrolünü kaybetmeyeyim.

## MVP Kapsamı

- **Film arama:** TMDB üzerinden film adı ve yıl ile arama; doğru filmi seçme.
- **Kaynak toplama:** Trakt yorumları, TMDB kullanıcı review’ları ve YouTube film inceleme videolarının yorumları.
- **Temizleme:** HTML temizliği, kısa/boş yorumların atılması, tekrar eden yorumların birleştirilmesi, kaynak URL’si olmayanların elenmesi.
- **Analiz:** Gemini ile genel eğilim (olumlu/karışık/olumsuz/yetersiz), en çok övülen ve eleştirilen temalar, kısa izleyici özeti.
- **Duygu metresi:** Her yorum Gemini tarafından olumlu/kararsız/olumsuz etiketlenir; yüzdeler bu gerçek etiketlerden hesaplanır. Etiketleme kapsamı gösterilir.
- **İzleme kararı:** Yeterli veri varsa yüzdelerden deterministik olarak `İzle / Kararsız / İzleme` üretilir; gerekçe ve “kişisel zevk farklı olabilir” uyarısı gösterilir.
- **Spoiler kontrolü:** Spoiler’sız özet varsayılan görünür; spoiler’lı detay ayrı bir toggle arkasında tutulur.
- **Kime göre:** İzlemesi/izlememesi önerilen izleyici profilleri listelenir.
- **Kaynak oylama:** Kaynak başına anonim 👍/👎; aynı ziyaretçi oyunu değiştirebilir. Kullanıcı hesabı gerekmez.
- **Kaynak gösterimi:** Her temanın en az bir gerçek kaynak URL’si; modelin uydurduğu URL’lerin elenmesi.
- **Dil:** Türkçe ve İngilizce analiz çıktısı.
- **Cache:** Aynı film + dil + prompt sürümü için 24 saatlik PostgreSQL cache.
- **Dayanıklılık:** Bir kaynak hata verirse diğerleriyle devam etme; anlaşılır hata ve “yetersiz veri” durumu.
- **Operasyon:** `/health`, günlük bütçe kontrolü, IP başına rate limit, yapılandırılmış log.
- **Arayüz:** Masaüstü ve mobil tarayıcıda çalışan responsive Next.js arayüzü.

### Başarı Ölçütleri

- Tek film için en az **20** temiz yorum; en az **2** kaynak platformu.
- Analiz çıktısının **%100** şema doğrulamasından geçmesi.
- Gösterilen her kaynak URL’sinin toplanan yorumlarda gerçekten bulunması.
- Cache isabetinde harici API çağrısı yapılmaması.
- İlk analiz p95 süresi **≤ 20 saniye**; cache isabeti **≤ 1 saniye**.
- **Duygu metresi kapsamı:** En az 5 yorum etiketlenmişse; kapsam %100'e yakın olmalı, değilse açıkça gösterilmeli.
- **İzleme kararı:** Yüzdelerle tutarlı ve deterministik olmalı; veri yetersizse “Kararsız”.
- **Spoiler toggle:** Varsayılan kapalı; açıldığında spoiler özeti ve detayları görünmeli.
- **Kaynak oylama:** Aynı ziyaretçi ikinci oyunda önceki oyu güncellemeli; sayaçlar tutarlı olmalı.
- Film başına ortalama LLM maliyeti **≤ $0.02** (API’ler ücretsiz kota içinde).
- CI’da lint + testlerin yeşil olması; canlı `/health` 200 dönmesi.

## Kapsam Dışı

- Dizi ve oyun analizi (sonraki sürüm).
- Kullanıcı kaydı, giriş, profil ve sosyal özellikler.
- Kullanıcıların kendi yorumlarını yazması veya puanlama sistemi.
- Kişiselleştirilmiş film önerileri ve AI chatbot.
- Native Android/iOS uygulaması.
- X/Twitter ve Reddit entegrasyonu: resmi/yeniden erişilebilir veri kaynağı olmadan eklenmez; ayrıntı `docs/09_REDDIT.md`.
- Kullanıcı hesabı ve kalıcı oy profili; oylar anonim ziyaretçi kimliğiyle tutulur.
- Yüzdelerin tüm izleyicileri temsil ettiği iddiası; yüzdeler yalnızca sınıflandırılan yorumlar için gösterilir.
- Ödeme, abonelik ve reklam altyapısı.
- Film afişleri/dış görseller için lisanslı varlık yönetimi (MVP metin odaklı).
