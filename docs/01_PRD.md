# Ürün Gereksinim Dokümanı (PRD)

## Problem

Bir film, dizi veya oyunu denemeye karar vermek isteyen kullanıcı, farklı platformlardaki izleyici ve oyuncu yorumlarını tek tek okumak zorunda kalıyor. Puanlar tek bir sayı veriyor; insanların içeriği **neden** sevdiğini veya eleştirdiğini açıklamıyor. TMDB, Trakt, Steam ve YouTube’daki yorumlar dağınık, tekrarlı ve farklı uzunluklarda; oyunlarda performans, optimizasyon ve monetization gibi konular film/dizi yorumlarından tamamen farklı.

MediaPulse, seçilen film, dizi veya oyun için erişilebilir kamusal yorumları toplar, temizler ve kaynaklarıyla birlikte kısa bir topluluk özeti üretir.

## Hedef Kitle

- İzleyeceği filmi/diziyi veya oynayacağı oyunu seçmeden önce gerçek topluluk tepkisini öğrenmek isteyen kullanıcılar.
- Türkçe, İngilizce ve desteklenen diğer arayüz dillerinde özet okuyarak hızlı karar vermek isteyen izleyiciler ve oyuncular.
- Giriş zorunluluğu olmadan hızlıca keşif yapmak isteyen misafir ziyaretçiler ile favori listelerini, geçmişini ve takip ettiği dizilerin yeni bölümlerini tek yerde yönetmek isteyen kayıtlı kullanıcılar.
- Film, dizi ve oyunlar hakkındaki kamusal tartışmayı kaynaklarıyla incelemek isteyen içerik araştırmacıları.

## Kullanıcı Hikayeleri

- Bir kullanıcı olarak, film/dizi/oyun türünü seçmek istiyorum; böylece arama sonuçları ve keşif rafları doğru katalogdan gelsin.
- Bir kullanıcı olarak, ana ekranda film/dizi/oyun arasında geçiş yapıp bölgesel/küratörlü poster raflarında veya sol filtre menüsüyle (tür, yıl, ödül, platform, puan) sayfalı keşif grid’inde gezinebilmek istiyorum; böylece arama yapmadan da içerik keşfedebileyim.
- Bir kullanıcı olarak, bir postere tıkladığımda fragman, yapım künyesi ve kadroyu gösteren zengin önizleme panelinin açılmasını ve istediğimde tek tıkla AI yorum analizini başlatabilmeyi istiyorum; böylece önce temel bilgiyi görüp sonra derin analize geçebileyim.
- Bir izleyici olarak, film adı ve yılıyla arama yapmak istiyorum; böylece doğru filmi seçebileyim.
- Bir izleyici olarak, dizi adı ve yılıyla arama yapmak istiyorum; böylece doğru diziyi seçebileyim.
- Bir oyuncu olarak, oyun adıyla Steam’de arama yapmak istiyorum; böylece doğru oyunu seçebileyim.
- Bir izleyici/oyuncu olarak, seçtiğim içerik hakkında gerçek yorumlardan özet görmek istiyorum; böylece neden sevildiğini veya eleştirildiğini anlayayım.
- Bir kullanıcı olarak, yorumların yüzde kaçının olumlu, kararsız ve olumsuz olduğunu görmek istiyorum; böylece genel eğilimi hızlıca anlayayım.
- Bir kullanıcı olarak, film/dizi için “İzle / Kararsız / İzleme”, oyun için “Oyna / Kararsız / Oynama” önerisi görmek istiyorum; böylece karar vermem kolaylaşsın.
- Bir kullanıcı olarak, spoiler görmeden özet okuyabilmek ve istersem spoiler’lı bölümü açabilmek istiyorum.
- Bir kullanıcı olarak, bir analizin faydalı olup olmadığını hesap açmadan oylayabilmek istiyorum; böylece özet kalitesine hızlıca geri bildirim vereyim.
- Bir kullanıcı olarak, en çok övülen ve eleştirilen özellikleri ayrı ayrı görmek istiyorum; böylece kendi zevkime göre karar verebileyim.
- Bir kullanıcı olarak, sevdiğim/sevmediğim benzer yapımlara göre “bunu seversin/sevmezsin” eşleşmesi görmek istiyorum; böylece kararımı kendi zevkime bağlayabileyim.
- Bir izleyici/oyuncu olarak, içeriği tükettikten sonra fark etmediğim foreshadowing ve küçük detayları okuyabilmek istiyorum; böylece yeniden izleme/oynama değeri göreyim.
- Bir kullanıcı olarak, özetin hangi kaynak platformlarına dayandığını ve veri sınırlamalarını görmek istiyorum; böylece sonuca güvenebileyim.
- Türkçe veya farklı dil konuşan bir kullanıcı olarak, analizi kendi seçtiğim dilde okuyabilmek istiyorum; böylece dil engel olmasın.
- Aynı içeriği tekrar inceleyen kullanıcı olarak, sonucun önbellekten hızlı gelmesini istiyorum; böylece beklemeden devam edeyim.
- İsteğe bağlı hesap açan bir kullanıcı olarak, e-posta/şifre veya Google hesabımla giriş yapıp *Favorilerim*, *Sonra İzle/Oyna* ve *Tamamlananlar* listelerimi yönetmek, arama/analiz geçmişimi kontrol etmek, favori dizilerimde çıkan/yaklaşan yeni bölümlerden haberdar olmak ve bana özel öneri rafları görmek istiyorum.
- Yönetici olarak, günlük API kullanımını ve maliyeti görmek istiyorum; böylece bütçe kontrolünü kaybetmeyeyim.

## MVP Kapsamı

- **Kategori bazlı arama ve öneri:** Film/dizi/kişi için TMDB, oyun ve geliştirici/yayıncı için SteamSpy + Steam Store arama (`/api/search`, `/api/suggest`); yıl filtresi film/dizide kullanılır.
- **Keşif rafları, filtreli keşif ve katalog:** Film/dizi/oyun seçimine göre bölgesel ve dile duyarlı yatay raflar (`/api/shelves`), tür/yıl/puan/ödül/platform filtreli sayfalı keşif grid’i (`/api/discover`) ve popüler katalog uç noktası (`/api/catalog`); yalnızca yayınlanmış içerikler gösterilir, gelecek çıkışlı/`coming_soon` ve Steam DLC/donanım/abonelik kayıtları elenir.
- **Zengin önizleme ve analize geçiş:** Karta tıklanınca fragman (YouTube veya Steam StoreBrowse HLS/MP4), künye, oyuncu/yönetmen kadrosu ve varsa hazır önbellek analizini dönen önizleme paneli (`/api/preview`) açılır; kullanıcı buradan tam görünüm ve AI yorum analizini (`POST /api/analyses`) başlatır.
- **Görselli arama:** Arama ve keşif sonuçları poster/kapak görselleriyle ızgara halinde gösterilir; Steam DLC/donanım/abonelik kayıtları elenir.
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
- **Tek geri bildirim:** Analiz açıklamasının altında tek “Faydalı / Faydalı değil” oyu; aynı ziyaretçi oyunu değiştirebilir. Misafir kullanıcılar için hesap gerekmez (`visitor_id` ile çalışır).
- **Opsiyonel kullanıcı hesabı ve kişisel profil (`/auth`, `/profile`):** Misafir ziyaretçiler giriş zorunluluğu olmadan tüm keşif ve analiz özelliklerini kullanabilir. İsteğe bağlı kayıt/giriş (e-posta/şifre + Google OAuth) yapan kullanıcılar; *Favorilerim*, *Sonra İzle/Oyna* ve *Tamamlananlar* kütüphanesini (`/api/profile/library`, `/api/profile/favorites`), isteğe bağlı kapatılabilen arama/analiz geçmişini (`/api/profile/history`), favori dizilerde yeni/yaklaşan bölüm bildirimlerini (`/api/profile/episodes`) ve kütüphane/geçmiş tabanlı kişisel öneri raflarını (`/api/profile/recommendations`) kullanabilir.
- **Kaynak doğrulama (arka planda):** Her temanın gerçek bir toplanmış yorum URL’siyle eşleşmesi; modelin uydurduğu URL’ler elenir, URL’ler kullanıcıya gösterilmez.
- **Dil:** Türkçe ve İngilizce başta olmak üzere çok dilli (`tr`, `en`, `zh`, `hi`, `es`, `ar`) arayüz ve analiz çıktısı.
- **Cache:** Aynı medya + kategori + dil + prompt sürümü için 24 saatlik veritabanı analiz cache’i ve keşif rafları için kalıcı TTL payload cache’i (`cached_payloads`).
- **Dayanıklılık:** Bir kaynak hata verirse diğerleriyle devam etme; anlaşılır hata ve “yetersiz veri” durumu.
- **Operasyon:** `/health`, günlük analiz/bütçe kontrolü, IP başına rate limit, yapılandırılmış log.
- **Arayüz:** Masaüstü ve mobil tarayıcıda çalışan, açık/koyu tema ve ülke/bölge seçici destekli responsive Next.js arayüzü; kategori seçimi ve kategoriye uygun karar etiketleri.

### Başarı Ölçütleri

- Seçilen film/dizi/oyun için kaynakların sunduğu ölçüde en az **5** (hedef **20+**) temiz yorum; mümkünse en az **2** kaynak platformu (oyunlarda Steam + YouTube).
- Ana ekran ilk yüklemede kategori seçimiyle yalnızca yayınlanmış film/dizi/oyun raflarını ve filtreli keşif sonuçlarını posterlerle göstermeli; sayfalama ile yeni kartlar yüklenmeli; gelecek çıkışlı veya “coming soon” içerik görünmemeli.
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
- Kullanıcılar arası sosyal ağ özellikleri (takipleşme, mesajlaşma, herkese açık profil akışı).
- Kullanıcıların platform içinde kendi yorumlarını yazması veya 1-10 puanlama sistemi.
- Serbest metinli AI sohbet botu (chatbot).
- Native Android/iOS mobil uygulaması.
- X/Twitter ve Reddit entegrasyonu: resmi/yeniden erişilebilir veri kaynağı olmadan eklenmez; ayrıntı `docs/09_REDDIT.md`.
- Analiz faydalılık oylarının kullanıcı hesabına bağlanması; oylar misafir erişimini korumak için anonim ziyaretçi kimliğiyle (`visitor_id`) tutulur.
- Yüzdelerin tüm izleyicileri/oyuncuları temsil ettiği iddiası; yüzdeler yalnızca sınıflandırılan yorumlar için gösterilir.
- Ödeme, abonelik ve reklam altyapısı.
- Film/dizi/oyun afişleri ve dış görsellerin kendi sunucularımızda barındırılması ve lisanslı varlık yönetimi.
