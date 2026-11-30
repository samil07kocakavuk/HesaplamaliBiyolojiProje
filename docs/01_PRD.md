# Ürün Gereksinim Dokümanı (PRD)

## Problem

Bir film, dizi veya oyunu denemeye karar vermek isteyen kullanıcı, farklı platformlardaki izleyici ve oyuncu yorumlarını tek tek okumak zorunda kalıyor. Puanlar tek bir sayı veriyor; insanların içeriği **neden** sevdiğini veya eleştirdiğini açıklamıyor. TMDB, Trakt, Steam ve YouTube’daki yorumlar dağınık, tekrarlı ve farklı uzunluklarda; oyunlarda performans, optimizasyon ve monetization gibi konular film/dizi yorumlarından tamamen farklı.

MediaPulse, seçilen film, dizi veya oyun için erişilebilir kamusal yorumları toplar, temizler ve kaynaklarıyla birlikte kısa bir topluluk özeti üretir.

## Hedef Kitle

- İzleyeceği filmi/diziyi veya oynayacağı oyunu seçmeden önce gerçek topluluk tepkisini öğrenmek isteyen kullanıcılar.
- Türkçe veya İngilizce özet okuyarak hızlı karar vermek isteyen izleyiciler ve oyuncular.
- Film, dizi ve oyunlar hakkındaki kamusal tartışmayı kaynaklarıyla incelemek isteyen içerik araştırmacıları.

## Kullanıcı Hikayeleri

- Bir kullanıcı olarak, film/dizi/oyun türünü seçmek istiyorum; böylece arama sonuçları doğru katalogdan gelsin.
- Bir kullanıcı olarak, ana ekranda film/dizi/oyun arasında switch ile geçiş yapıp büyük poster grid’inde katalog görmek istiyorum; böylece arama yapmadan keşfedebileyim.
- Bir kullanıcı olarak, katalog veya arama sonucundaki postere tıkladığımda yorum analizinin açılmasını istiyorum; böylece ekstra adım olmadan karar verebileyim.
- Bir izleyici olarak, film adı ve yılıyla arama yapmak istiyorum; böylece doğru filmi seçebileyim.
- Bir izleyici olarak, dizi adı ve yılıyla arama yapmak istiyorum; böylece doğru diziyi seçebileyim.
- Bir oyuncu olarak, oyun adıyla Steam’de arama yapmak istiyorum; böylece doğru oyunu seçebileyim.
- Bir izleyici/oyuncu olarak, seçtiğim içerik hakkında gerçek yorumlardan özet görmek istiyorum; böylece neden sevildiğini veya eleştirildiğini anlayayım.
- Bir kullanıcı olarak, yorumların yüzde kaçının olumlu, kararsız ve olumsuz olduğunu görmek istiyorum; böylece genel eğilimi hızlıca anlayayım.
- Bir kullanıcı olarak, film/dizi için “İzle / Kararsız / İzleme”, oyun için “Oyna / Kararsız / Oynama” önerisi görmek istiyorum; böylece karar vermem kolaylaşsın.
- Bir kullanıcı olarak, spoiler görmeden özet okuyabilmek ve istersem spoiler’lı bölümü açabilmek istiyorum.
- Bir kullanıcı olarak, bir kaynağın faydalı olup olmadığını oylayabilmek istiyorum; böylece kaynak kalitesine katkı vereyim.
- Bir kullanıcı olarak, en çok övülen ve eleştirilen özellikleri ayrı ayrı görmek istiyorum; böylece kendi zevkime göre karar verebileyim.
- Bir kullanıcı olarak, sevdiğim/sevmediğim benzer yapımlara göre “bunu seversin/sevmezsin” eşleşmesi görmek istiyorum; böylece kararımı kendi zevkime bağlayabileyim.
- Bir izleyici/oyuncu olarak, içeriği tükettikten sonra fark etmediğim foreshadowing ve küçük detayları okuyabilmek istiyorum; böylece yeniden izleme/oynama değeri göreyim.
- Bir kullanıcı olarak, özetin hangi kaynaklara dayandığını görmek istiyorum; böylece sonuca güvenebileyim.
- Türkçe konuşan bir kullanıcı olarak, analizi Türkçe okuyabilmek istiyorum; böylece dili engel olmasın.
- Aynı içeriği tekrar inceleyen kullanıcı olarak, sonucun hızlı gelmesini istiyorum; böylece beklemeden devam edeyim.
- Yönetici olarak, günlük API kullanımını ve maliyeti görmek istiyorum; böylece bütçe kontrolünü kaybetmeyeyim.

## MVP Kapsamı

- **Kategori bazlı arama:** Film/dizi için TMDB, oyun için Steam Store arama; yıl filtresi film/dizide kullanılır.
- **Görselli katalog:** Film/dizi/oyun switch’i tek bir büyük poster grid’ini değiştirir; yalnızca yayınlanmış TMDB popüler film/dizileri ve Steam oyunları; poster, başlık ve yıl.
- **Karttan analize:** Katalog veya arama kartına tıklanınca medya seçilir ve yorum analizi otomatik başlar; sonuç ekranına kaydırılır.
- **Görselli arama:** Arama sonuçları poster/kapak görselleriyle ızgara halinde gösterilir; Steam DLC/donanım/abonelik kayıtları elenir.
- **Kaynak toplama:**
  - Film: TMDB review’ları, Trakt yorumları, YouTube yorumları.
  - Dizi: TMDB TV review’ları, Trakt show yorumları, YouTube yorumları.
  - Oyun: Steam kullanıcı incelemeleri, YouTube yorumları.
- **Opsiyonel web araştırması:** Gemini Google Search grounding ile ek web kaynakları; yalnızca grounding citation’larında dönen URL’ler kabul edilir. Kota yoksa özellik kapalıdır.
- **Temizleme:** HTML temizliği, kısa/boş yorumların atılması, tekrar eden yorumların birleştirilmesi, kaynak URL’si olmayanların elenmesi.
- **Kategoriye duyarlı analiz:** Gemini’ye film/dizi/oyun bağlamı ve ilgili değerlendirme boyutları verilir; genel eğilim, övülen/eleştirilen temalar ve kısa topluluk özeti üretilir.
- **Yapım künyesi:** Tür, yaş derecelendirmesi ve varsa içerik nedenleri, film süresi, dizi sezon/bölüm sayısı, izleme platformları.
- **Oyun süresi:** HowLongToBeat ana hikâye, ana+yan içerik ve %100 tamamlama süreleri; kaynak erişilemezse alan boş kalır.
- **Duygu metresi:** Her yorum Gemini tarafından olumlu/kararsız/olumsuz etiketlenir; yüzdeler bu gerçek etiketlerden hesaplanır. Etiketleme kapsamı gösterilir.
- **Karar:** Yeterli veri varsa yüzdelerden deterministik olarak film/dizi için `İzle / Kararsız / İzleme`, oyun için `Oyna / Kararsız / Oynama` üretilir; gerekçe ve “kişisel zevk farklı olabilir” uyarısı gösterilir.
- **Spoiler kontrolü:** Spoiler’sız özet varsayılan görünür; spoiler’lı detay ayrı bir toggle arkasında tutulur.
- **Kime göre:** İzlemesi/oynaması önerilen ve önerilmeyen kullanıcı profilleri listelenir.
- **Zevk eşleşmesi:** “Bunu sevdiysen bunlara da şans ver” başlığı altında 4-5 gerçek TMDB/Steam kaydına çözülmüş tıklanabilir poster; karta tıklayınca o içerik için yeni analiz başlar. Sevilmeyen benzerler kısa metin olarak gösterilir.
- **İzledikten sonra detaylar:** Spoiler bölümünde 3-5 foreshadowing/küçük detay; yorumda desteklenenler arka planda URL ile doğrulanır (URL gösterilmez), genel bilgi olanlar açık etiketlenir.
- **Tek geri bildirim:** Analiz açıklamasının altında tek “Faydalı / Faydalı değil” oyu; aynı ziyaretçi oyunu değiştirebilir. Kullanıcı hesabı gerekmez.
- **Kaynak doğrulama (arka planda):** Her temanın gerçek bir toplanmış yorum URL’siyle eşleşmesi; modelin uydurduğu URL’ler elenir, URL’ler kullanıcıya gösterilmez.
- **Dil:** Türkçe ve İngilizce analiz çıktısı.
- **Cache:** Aynı medya + kategori + dil + prompt sürümü için 24 saatlik PostgreSQL cache.
- **Dayanıklılık:** Bir kaynak hata verirse diğerleriyle devam etme; anlaşılır hata ve “yetersiz veri” durumu.
- **Operasyon:** `/health`, günlük bütçe kontrolü, IP başına rate limit, yapılandırılmış log.
- **Arayüz:** Masaüstü ve mobil tarayıcıda çalışan responsive Next.js arayüzü; kategori seçimi ve kategoriye uygun karar etiketleri.

### Başarı Ölçütleri

- Seçilen film/dizi/oyun için kaynakların sunduğu ölçüde en az **20** temiz yorum; mümkünse en az **2** kaynak platformu (oyunlarda Steam + YouTube).
- Katalog ilk yüklemede kategori switch’iyle yalnızca yayınlanmış film/dizi/oyun grid’ini posterlerle göstermeli; aşağı kaydırdıkça her istekte 30 yeni kart gelmeli. Kart tıklaması analizi başlatmalı; gelecek çıkışlı veya “coming soon” içerik görünmemeli.
- Steam katalogunda DLC/donanım/abonelik kayıtları görünmemeli.
- Analiz çıktısının **%100** şema doğrulamasından geçmesi.
- Her kaynak referansının toplanan yorumlarda gerçekten bulunması; kaynak URL’leri kullanıcıya gösterilmez.
- Cache isabetinde harici API çağrısı yapılmaması.
- İlk analiz p95 süresi **≤ 20 saniye**; cache isabeti **≤ 1 saniye**.
- **Duygu metresi kapsamı:** En az 5 yorum etiketlenmişse; kapsam %100’e yakın olmalı, değilse açıkça gösterilmeli.
- **Karar:** Yüzdelerle tutarlı ve deterministik olmalı; veri yetersizse “Kararsız”.
- **Spoiler toggle:** Varsayılan kapalı; açıldığında spoiler özeti ve detayları görünmeli.
- **Tek geri bildirim:** Aynı ziyaretçi ikinci oyunda önceki oyu güncellemeli; sayaçlar tutarlı olmalı. Kaynak URL’leri analiz ekranında gösterilmez.
- İçerik başına ortalama LLM maliyeti **≤ $0.02** (API’ler ücretsiz kota içinde).
- CI’da lint + testlerin yeşil olması; canlı `/health` 200 dönmesi.

## Kapsam Dışı

- Konsol mağazaları (PlayStation Store, Xbox Store, Nintendo eShop) ve Epic Games Store entegrasyonu.
- Kullanıcı kaydı, giriş, profil ve sosyal özellikler.
- Kullanıcıların kendi yorumlarını yazması veya puanlama sistemi.
- Kişiselleştirilmiş film/dizi/oyun önerileri ve AI chatbot.
- Native Android/iOS uygulaması.
- X/Twitter ve Reddit entegrasyonu: resmi/yeniden erişilebilir veri kaynağı olmadan eklenmez; ayrıntı `docs/09_REDDIT.md`.
- Kullanıcı hesabı ve kalıcı oy profili; oylar anonim ziyaretçi kimliğiyle tutulur.
- Yüzdelerin tüm izleyicileri/oyuncuları temsil ettiği iddiası; yüzdeler yalnızca sınıflandırılan yorumlar için gösterilir.
- Ödeme, abonelik ve reklam altyapısı.
- Film/dizi/oyun afişleri ve dış görsellerin lisanslı varlık yönetimi (MVP metin odaklı).
