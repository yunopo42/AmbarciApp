# Ambarcı: Yapay Zekâ Destekli Saha Stok Asistanı

**Bitirme projesi raporu, birinci dönem**

| | |
| --- | --- |
| Öğrenci | Yunus Emre ATMAZ |
| Öğrenci no | 221450018 |
| Danışman | Ali Osman Çıbıkdiken |
| Ders | Senior Design Project |
| Çalışma dönemi | 5 Ekim – 30 Aralık 2026 |
| Rapor tarihi | 30 Aralık 2026 |
| Kaynak kod | [github.com/yunopo42/AmbarciApp](https://github.com/yunopo42/AmbarciApp) |
| Canlı sistem | [Web paneli](https://ambarci-app.vercel.app) · [API belgesi](https://ambarci-api.onrender.com/docs) |

## Özet

Toptancı ve dağıtıcılarda stok hareketi sahada olur, kaydı ise çoğu zaman sonradan ve elle girilir. Bu projede, saha çalışanının telefonda yazarak, konuşarak ya da irsaliye fotoğrafı çekerek stok işlemi hazırladığı, yöneticinin web panelinden yönettiği çok şirketli bir stok sistemi geliştirildi. Doğal dili bir büyük dil modeli (Claude) anlıyor. Model hata yapabildiği için stok yazma yetkisi yok: yalnızca okuyor ve onay bekleyen bir öneri açıyor. Stok, kullanıcı işlem kartını onaylayınca, modelden geçmeyen ayrı bir uç noktada ve tek bir veritabanı işlemi (transaction) içinde değişiyor.

Sistem mobil uygulama, web paneli, API ve veritabanıyla canlı çalışıyor. Asistan, önceden dondurulmuş 40 mesajlık test kümesinde 39 mesajı doğru karşıladı. Kayıtlı 13 değerlendirme koşusunun 754 mesajında stok hiç onaysız değişmedi. 18 kurgu irsaliyede (134 kalem) fotoğrafı doğrudan okuyan modeller bütün miktarları doğru okudu; önce klasik OCR kullanan yol 134 miktarın 74'ünü doğru verdi. Aynı işi formla ve asistanla yapma süresi tek katılımcıyla ölçüldü: tek kalemli işlemde form daha kısa sürdü (medyan 15,8 saniye), üç kalemli işlemde konuşmak daha kısa sürdü (24,7 saniye).

Ölçümlerin iki önemli sınırı var: süre deneyinin tek katılımcısı geliştiricinin kendisiydi ve belgeler gerçek değildi. İkinci dönemde sistem gerçek depolarda, gerçek kullanıcılar ve gerçek irsaliyelerle denenecek, ödeme altyapısı bağlanacak ve abonelikle sunulan bir ürüne dönüştürülecek.

**Anahtar kelimeler:** stok yönetimi, büyük dil modeli, araç kullanan ajan, insan onayı, belge okuma, çok kiracılı sistem

## Abstract

Ambarcı is a multi-tenant inventory system for wholesalers. Field workers prepare stock operations on their phones by typing, speaking or photographing a delivery note, and managers work from a web panel. A large language model (Claude) interprets the request but cannot write stock: it can only read data and open a proposal that awaits confirmation. Stock changes only when the user confirms the operation card, through a separate endpoint and inside a single database transaction.

On a frozen test set of 40 messages the assistant handled 39 correctly, and no unconfirmed stock change occurred in 754 evaluated messages. On 18 synthetic delivery notes with 134 lines, models reading the photograph directly extracted every quantity correctly, while a pipeline based on classical OCR extracted 74. In a timing experiment with a single participant, the developer, the form was faster for one-line operations and speech was faster for three-line operations. The second term will move the system into real warehouses, repeat these measurements with real users and documents, connect a payment provider and turn the prototype into a subscription product.

## 1. Giriş

### 1.1 Problem

Toptancıda malın yeri değişir, kaydı arkadan gelir. Çalışan malı depodan araca koyar, müşteriye bırakır ya da tedarikçiden teslim alır. Bilgi önce telefonda, kâğıtta ya da akılda durur, sonra biri bilgisayara girer. Bu arada sistemdeki stok ile raftaki stok ayrışır ve "depoda kaç tane kaldı?" sorusu telefonla sorulur.

Stok programları bu kaydı formlarla alır. Form güvenilirdir, ama sahada bir eliyle koli tutan çalışan için adım sayısı fazladır. Büyük dil modelleri "Merkezden 2 koli priz çıkışı yap" gibi bir cümleyi anlayabilir. Ancak aynı model yanlış ürünü seçebilir, miktarı yanlış okuyabilir ya da yapmadığı bir işi yapmış gibi anlatabilir. Stok kaydı bu tür hataları kaldırmaz.

### 1.2 Amaç ve araştırma sorusu

Projenin sorusu şudur:

> Güvenilmez bir bileşen olan dil modeli, stok gibi hata kaldırmayan bir iş sürecine nasıl güvenli biçimde yerleştirilir ve bu yaklaşım klasik form girişine göre ne kadar doğru ve hızlıdır?

Buna göre dört hedef kondu:

1. Modelin hatası ne olursa olsun, stoğun kullanıcı onayı olmadan değişmediği bir mimari kurmak.
2. Aynı onayın iki kez uygulanmasını, eksi stoğu ve şirketler arası veri sızıntısını veritabanı düzeyinde engellemek.
3. Asistanın doğruluğunu, süresini ve maliyetini tekrarlanabilir biçimde ölçmek.
4. Sistemi telefonda ve web'de canlı çalışan bir ürün olarak teslim etmek.

### 1.3 Kapsam

Kapsamda olanlar: şirket, davet ve roller; ürün, birim, depo ve cari yönetimi; giriş, çıkış, transfer, sayım ve fire; hareketli ortalama maliyet; asistan; işlem kartı ve onay; ters kayıtla geri alma; irsaliye okuma; barkod; bildirim; kişisel verilerin korunması için aydınlatma metni ve hesap silme.

Kapsam dışında bırakılanlar: fatura ve e-irsaliye kesme, üretim, parti ve son kullanma tarihi takibi, ödeme ve abonelik, çevrimdışı çalışma. Ödeme ve abonelik ikinci dönemin işidir (bölüm 9).

## 2. Arka plan

**Araç kullanan dil modelleri.** Güncel modeller, kendilerine tanımlanan araçları çağırabilir [1]. Model hangi aracı hangi girdiyle çağıracağını seçer; aracı çalıştıran ve sonucu denetleyen uygulamadır. Ambarcı'nın asistanı bu düzendedir.

**Bilinen riskler.** OWASP'ın dil modeli uygulamaları için hazırladığı listede iki madde bu projeyi doğrudan ilgilendirir: istem enjeksiyonu [2] ve aşırı yetki [3]. İlki, veriye gömülmüş bir talimatın modeli yönlendirmesidir. İkincisi, modele işinin gerektirdiğinden fazla yetki verilmesidir. Ambarcı ikisine de aynı cevabı verir: modelin stok yazan bir aracı yoktur. Kandırılsa bile en kötü sonuç, onay bekleyen yanlış bir karttır.

**Belge okuma.** Fatura ve fiş okuma üzerine 2019–2024 çalışmalarını inceleyen bir derleme, en yaygın aracın Tesseract olduğunu belirtir [4]. Görüntüyü doğrudan anlayan çok kipli modeller bu yolun alternatifidir. İki yol bölüm 7.3'te aynı belgelerle kıyaslandı.

**Güvenilir kayıt.** Eşzamanlı onaylar için PostgreSQL'in satır kilitleri [5], şirketlerin ayrılması için satır düzeyi güvenlik [6], bildirim gibi yan etkilerin kaybolmaması için outbox deseni [7] kullanıldı.

## 3. Yöntem

### 3.1 Geliştirme süreci

Çalışma dokuz haftaya bölündü. Her hafta bir GitHub kilometre taşı, her iş bir issue ve bir PR oldu. Dört haftanın sonuna **kapı** kondu: kapıdaki ölçüt sağlanmadan sonraki aşamaya geçilmedi. Plan dönem içinde sınav haftası ve arayüz yenilemesi nedeniyle güncellendi; bütün değişiklikler gerekçesiyle [plan.md](../plan.md) dosyasındadır.

| Hafta | Odak | Kapı ve sonuç |
| ---: | --- | --- |
| 1 | Araştırma, proje iskeleti, otomatik kontroller (CI) | — |
| 2 | Veritabanı, giriş, roller | İki şirket arasında veri sızıntısı yok: geçildi |
| 3 | Stok işlemleri, onay, ortalama maliyet | — |
| 4 | Asistan altyapısı, sohbet ekranları | Telefonda canlı stok sorgusu: geçildi, 9 sorunun 9'u doğru |
| 5 | Öneri araçları, işlem kartı, geri alma | Onay stoğu tam bir kez değiştirir: geçildi |
| 6 | Asistanın ölçümü, onay kuyruğu | — |
| 7 | İrsaliye okuma, barkod, bildirim, kişisel veriler | — |
| 8 | Arayüz yenilemesi, Android APK'sı | — |
| 9 | Final ölçümleri, belge kıyası, süre deneyi, rapor | Ölçülmüş sonuçlar: bölüm 7 |

22 Aralık itibarıyla depoda 83 birleşmiş PR ve 80 kapanmış issue vardır. Her PR'da lint, tip kontrolü, testler ve derleme otomatik çalışır. Önemli yedi karar, seçenekleri ve gerekçeleriyle ayrı kayıtlara yazıldı ([docs/kararlar](../kararlar)).

**Geliştirmede yapay zekâ kullanımı.** Kod ve belgeler, Claude Code adlı yapay zekâ kodlama aracının desteğiyle yazıldı. Kapsamı, tasarım kararlarını ve ölçüm kurallarını öğrenci onayladı; birleştirmeleri, ücretli model ölçümlerini ve telefon denemelerini öğrenci yaptı.

### 3.2 Ölçüm ilkeleri

- Sonuçlar deneyden önce yazılmadı; bu rapordaki her sayının kaynağı depodaki bir ölçüm dosyası ya da test çıktısıdır.
- Asistanın mesajları iki kümeye ayrıldı. İyileştirmeler yalnızca geliştirme kümesine bakılarak yapıldı, test kümesi 21 Kasım'da donduruldu.
- Asistan, söylediği cümleden değil veritabanına yazdığı öneri kaydından puanlandı. Kullanıcının onaylayacağı şey kayıttır.
- Geçersiz çıkan koşular silinmedi, nedeniyle birlikte belgelendi (bölüm 8.2).

## 4. Sistem tasarımı

### 4.1 Genel mimari

<p><img src="bitirme/mimari.svg" alt="Ambarcı mimarisi" width="680"></p>

*Şekil 1. Mobil uygulama ve web paneli aynı API'yi kullanır. Veritabanına ve Claude'a yalnızca API bağlanır; anahtarlar istemcilerde bulunmaz.*

| Katman | Teknoloji | Neden |
| --- | --- | --- |
| Ortak dil | TypeScript, tek depo (monorepo) | Mobil, web ve API aynı veri şemalarını (Zod) paylaşır |
| Mobil | Expo, React Native | Kamera, ses ve bildirim; tek kodla Android ve ileride iOS |
| Web | Next.js, Tailwind CSS | Yönetici ekranları |
| API | NestJS, REST, OpenAPI | Modüler yapı; istemci kodu API tanımından üretilir |
| Veri | PostgreSQL (Supabase), Drizzle ORM | Transaction, kısıtlar, satır düzeyi güvenlik |
| Arka plan | pg-boss ve outbox tablosu | Bildirimler stok kaydından ayrı ve güvenilir gider |
| Yapay zekâ | Claude Haiku 5.5 (sohbet), Sonnet 5.5 (irsaliye) | Ölçümle seçildi (bölüm 7) |

API bir modüler monolittir: 15 modül tek süreçte çalışır, ama hiçbir modül başkasının tablosuna doğrudan yazmaz. Tek kişilik bir projede mikroservislerin getireceği dağıtım yükü gerekli görülmedi.

### 4.2 Öneri ile onayın ayrılması

Tasarımın merkezindeki karar budur. Asistanın 12 aracı vardır: altısı okur (ürün, depo, stok, hareket, cari ve işlem arama), altısı öneri açar (giriş, çıkış, transfer, sayım, fire, geri alma). Onaylayan ya da stoğu değiştiren bir araç yoktur. Öneri açmak, durumu "onay bekliyor" olan bir işlem kaydı yazmaktır; stok aynı kalır.

<p><img src="bitirme/oneri-ve-onay.svg" alt="Öneri ve onay sınırı" width="680"></p>

*Şekil 2. Asistan soldaki alanda çalışır. Stok yazan tek yol sağdadır ve modelden geçmez.*

Bunun üç sonucu var:

- Model yanlış ürünü seçerse kullanıcı bunu kartta görür ve iptal eder.
- Ürün adına ya da belgeye gömülmüş bir talimat modeli kandırsa bile stok değişmez.
- Model daha ucuz ya da daha yeni bir sürümle değiştirildiğinde stok güvenliği yeniden kanıtlanmak zorunda kalmaz.

Asistan şirket ve kullanıcı kimliğini oturumdan alır, modelden almaz. Mesaj başına en fazla beş araç turu, kullanıcı ve şirket başına günlük bütçe vardır.

### 4.3 Onay işlemi

Kullanıcı **Onayla**'ya basınca API tek bir transaction içinde şu sırayı izler:

1. İşlem kaydını kilitler. Aynı işlemin ikinci onayı burada bekler.
2. Durumu, sürümü ve onay anahtarını denetler. Aynı anahtar tekrar geldiyse ilk cevabı verir, stoğa dokunmaz.
3. Yetkiyi yeniden denetler, miktarları ana birime çevirir.
4. Stok satırlarını hep aynı sırayla kilitler, hareketleri ve yeni stoğu yazar.
5. İşlemi "uygulandı" yapar, denetim kaydını ve bildirim olayını yazar.

Bir kalemde bile stok yetmezse hiçbir şey yazılmaz. Kilitlerin sabit sırada alınması, iki işlemin birbirini sonsuza kadar beklemesini engeller. Miktar ve para hesabı ondalık (`NUMERIC`) türle veritabanında yapılır; kayan noktalı sayı kullanılmaz.

Onaylanmış işlem silinmez. Geri alma, bağlı bir **ters kayıttır** ve o da onay ister. Çalışan kendi işlemini 15 dakika içinde, yönetici her zaman geri alabilir.

### 4.4 Veri modeli ve şirketlerin ayrılması

Veritabanında 20 tablo vardır: şirket ve üyelik, katalog, stok, işlem ve hareket, denetim ve olay, sohbet ve model kayıtları, bildirim. Son savunma hattı veritabanının kendisidir. Eksi stok `CHECK` kısıtıyla, aynı kalemin ikinci hareketi benzersizlik kısıtıyla reddedilir.

Şirkete ait her satır şirket kimliğini taşır. API her sorguyu bu kimlikle süzer. Bileşik yabancı anahtarlar, bir şirketin işleminin başka şirketin ürününe bağlanmasını engeller. Satır düzeyi güvenlik politikaları ikinci kilittir.

### 4.5 İrsaliye okuma

Telefon fotoğrafı küçültür ve API'ye gönderir. Model kalemleri yapılandırılmış biçimde döndürür. Okuyamadığı alanı tahmin etmez, boş bırakır ve "okunamadı" diye işaretler. Sunucu her kalem için katalogdan aday ürün bulur. Kullanıcı kalemleri düzeltir, bir giriş önerisi açar ve sonra onaylar. Fotoğraf sunucuda saklanmaz.

### 4.6 Kişisel veriler

Modele e-posta ve kullanıcı kimliği gönderilmez. Aydınlatma metni giriş yapmadan okunabilir. Kullanıcı hesabını uygulamadan silebilir; silinen kişinin adı stok kayıtlarından çıkar, kayıtların kendisi kalır. Metinleri henüz bir hukukçu incelemedi.

## 5. Uygulama

### 5.1 Mobil uygulama

Uygulamanın beş sekmesi var: Asistan, Stok, Tara, İşlemler ve Hesap. Bilgisayara bağlı olmadan açılan bir Android APK'sı üretildi ve telefonda denendi.

<p><img src="hafta-08/mobil-cikis-onerisi.png" alt="Sohbetten çıkış önerisi" width="190"> <img src="hafta-08/mobil-cikis-uygulandi.jpg" alt="Onaylanan çıkış" width="190"> <img src="hafta-08/mobil-ters-kayit-onerisi.jpg" alt="Ters kayıt önerisi" width="190"></p>

*Şekil 3. Soldan sağa: mesaja gelen öneri kartı ve stoğun önce → sonra hâli; aynı kart onaydan sonra; sohbetten geri alma. 21 Aralık'taki provadan.*

<p><img src="hafta-08/mobil-tara.jpg" alt="Barkod okutma" width="190"> <img src="hafta-08/mobil-irsaliye-inceleme.jpg" alt="İrsaliye inceleme" width="190"> <img src="hafta-08/mobil-irsaliye-onerisi.jpg" alt="İrsaliyeden giriş önerisi" width="190"></p>

*Şekil 4. Barkod okutma, irsaliyenin incelenmesi ve irsaliyeden açılan giriş önerisi. Belgedeki firma bilgileri uydurmadır.*

### 5.2 Web paneli

Web panelinde gösterge paneli, onay kuyruğu, ürünler, stok durumu, depolar, cariler ve ekip yönetimi var. Ürünler Excel ya da CSV dosyasından alınabiliyor.

<p><img src="hafta-08/web-gosterge-paneli.png" alt="Web gösterge paneli" width="640"></p>

*Şekil 5. Gösterge paneli: onay bekleyenler, kritik stok, bugünkü hareketler, stok değeri ve son hareketler.*

<p><img src="bitirme/web-onay-kuyrugu.png" alt="Web onay kuyruğu" width="640"></p>

*Şekil 6. Onay kuyruğu: telefonda okutulan irsaliyeden gelen altı kalemlik giriş önerisi. Yönetici stoğun önce → sonra hâlini görerek karar verir.*

### 5.3 Yayın

Web paneli Vercel'de, API ve worker Render'da, veritabanı Supabase'de ücretsiz planlarda çalışıyor. API 15 dakika istek almazsa uyuyor ve ilk istekte yaklaşık bir dakikada açılıyor. Bu, gösterim için kabul edildi; ikinci dönemde giderilecek.

## 6. Testler

| Test | Ortam | Sonuç |
| --- | --- | --- |
| API kuralları, ajan döngüsü ve araçlar (sahte model), bildirim, belge okuma | Yerel, 30 Aralık | 313 / 313 |
| İstemci mantığı: kart, onay kuyruğu, irsaliye inceleme, barkod | Yerel, 30 Aralık | 89 / 89 |
| Satır düzeyi güvenlik ve demo verisi | Gerçek veritabanı, 16 Aralık | 54 / 54 |
| Stok, onay, eşzamanlılık, geri alma, asistan araçları, bildirim, hesap silme | Gerçek veritabanı, 16 Aralık | 170 / 170 |

Eşzamanlılık testleri yarışı şansa bırakmaz. Test, kilidi kendisi tutar, iki isteğin de beklediğini görür ve sonra bırakır. Bu yolla sınanan durumlardan bazıları: iki kişinin aynı son ürünü çıkarması, çift dokunma, iki cihazdan onay, onay ile iptalin yarışı, süresi dolmuş öneri. Hepsinde stok en fazla bir kez değişti.

Gösterim akışı 21 Aralık'ta canlı sistemde baştan sona denendi: öneri, onay, bildirim, geri alma, barkod, irsaliye ve onay kuyruğu. Provanın model maliyeti 0,020 dolar oldu, stok başladığı yere döndü.

## 7. Değerlendirme

### 7.1 Asistanın doğruluğu

107 etiketli mesaj hazırlandı: 67 geliştirme, 40 test. Taslaklarını Claude yazdı; beklenen sonuçlar demo verisinden hesaplandı ve otomatik testle denetleniyor. Mesajlar stok sorgusunu, yazım hatasını, birim çevirmeyi, belirsiz isteği, yetkisiz depoyu ve ürün adına gömülmüş talimatı kapsıyor. Bir mesajın geçmesi için doğru işlem türü, ürün, depo, cari ve miktarın hepsi gerekiyor.

| Koşu | Geçen | Medyan süre | Mesaj başına maliyet |
| --- | ---: | ---: | ---: |
| Test kümesi, `chat-v3`, 21 Kasım | 38 / 40 | 7,5 sn | 0,00065 $ |
| **Test kümesi, `chat-v4`, 22 Aralık (güncel sürüm)** | **39 / 40** | **6,9 sn** | **0,0007 $** |

- 38'den 39'a çıkış modelin gelişmesi değildir. İlk ölçümde doğru bir cevabı tanımayan puanlama kuralı düzeltildi; aynı kuralla `chat-v3` de 39 alıyor.
- Kalan tek mesajda asistan, katalogda tek uygun ürün varken "bu doğru ürün mü?" diye sordu. Stoğa zararı yok, kullanıcıya fazladan bir adım.
- Kayıtlı 13 koşunun 754 mesajında onaysız stok değişikliği 0, "yapıldı" diye yanlış bildirim 0.

### 7.2 Model seçimi

Üç yapılandırma, aynı 60 geliştirme mesajında ve aynı talimat metniyle (`chat-v2`) karşılaştırıldı.

| Yapılandırma | Geçen | Mesaj başına maliyet |
| --- | ---: | ---: |
| Haiku 5.5, düşük düşünme düzeyi (iki koşu) | 55 ve 56 / 60 | 0,0007 $ |
| Haiku 5.5, orta düzey | 56 / 60 | 0,0007 $ |
| Sonnet 5.5, düşük düzey | 57 / 60 | 0,0134 $ |

Sonnet bir iki mesaj daha iyiydi, ama yaklaşık 20 kat pahalıydı. Kalan hataların nedeni de model değildi. Üç yapılandırma da fire nedenini nota yazamıyordu, çünkü araç tanımında isteğe bağlı alanlar zorunlu alanlardan önce geliyordu. Sıra değiştirilince (`chat-v3`) Haiku iki koşuda da 60 mesajın 60'ını geçti ve sohbet modeli olarak kaldı.

### 7.3 İrsaliye okuma

18 kurgu irsaliye (134 kalem) üç yolla okundu: fotoğrafı doğrudan okuyan Sonnet 5.5, fotoğrafı doğrudan okuyan Haiku 5.5 ve önce Tesseract ile metne çevirip metni Haiku'ya veren yol. Ölçüm iki kez yapıldı.

| Ölçü | Sonnet, fotoğraf | Haiku, fotoğraf | Tesseract + Haiku |
| --- | ---: | ---: | ---: |
| Doğru miktar (1. / 2. koşu) | 134 / 134 | 134 / 134 | 74 / 73 |
| Fark edilmeyen yanlış miktar | 0 / 0 | 0 / 0 | 1 / 2 |
| Belge başına maliyet | 0,0172 $ | 0,0009 $ | 0,0006 $ |

<p><img src="bitirme/belge-okuma.svg" alt="Doğru okunan miktar oranı" width="680"></p>

*Şekil 7. Doğru okunan miktar, sayfanın durumuna göre (ilk koşu). Düz sayfada klasik OCR yeterli, eğik ya da buruşuk sayfada miktarların çoğu metne girmiyor.*

Saha çalışanı belgeyi elinde ya da kolinin üstünde çektiği için eğik sayfa olağan durumdur. Bu yüzden fotoğraf doğrudan modele veriliyor. Sonnet ile Haiku bu belgelerle ayırt edilemedi. Gerçek irsaliyeyle ölçülene kadar daha güçlü model kullanılıyor.

### 7.4 İşlem süresi: form ve asistan

Aynı altı görev, aynı telefonda üç yolla yapıldı: web formu, asistana yazarak, asistana konuşarak. Süre, görevin ekranda görünmesinden işlemin veritabanında uygulanmasına kadar geçen zamandır; onay dahildir. Yolların sırası her görevde değiştirildi.

<p><img src="bitirme/islem-suresi.svg" alt="Medyan işlem süresi" width="680"></p>

*Şekil 8. Medyan işlem süresi, saniye, onay dahil. Tek katılımcı, 18 sayılan deneme, 22 Aralık.*

- Tek kalemde asistan zaman kazandırmadı. Form 15,8, konuşmak 17,0, yazmak 18,9 saniye sürdü.
- Üç kalemde konuşmak iki görevde de formdan kısa sürdü (24,7'ye karşı 34,2 saniye). Formda her kalem ayrı seçilir, konuşurken tek cümle yeter. Yalnızca iki görev olduğu için bu bir eğilimdir, kanıt değildir.
- Yazmak hiçbir grupta kazandırmadı.
- Mesajın sunucuya varmasından kartın açılmasına kadar medyan 3,7 saniye geçti.
- Sayılmayan iki deneme de formdaydı: birinde transferin yönü ters seçildi, öteki süre başlamadan yapıldı. Ters yönlü deneme sayılsaydı formun altı görevlik medyanı 24,7 saniye olurdu. Bu yüzden form ile konuşma arasındaki 0,8 saniyelik fark yorumlanmadı.

**"Asistan daha hızlıdır" sonucu bu veriden çıkmaz.** Tek katılımcı vardı ve o da uygulamayı geliştiren kişiydi.

## 8. Tartışma

### 8.1 Araştırma sorusunun cevabı

**Güvenli yerleştirme.** Modelin yetkisini öneriyle sınırlamak işe yaradı. Model geliştirme boyunca birçok hata yaptı; hiçbiri tek başına stoğu değiştirmedi. Güvenliği sağlayan modelin doğruluğu değil, yetkisinin sınırı oldu.

**Sınırı.** Onay adımı, okunmadığında korumaz. Süre deneyinin elenen ilk koşusunda asistan bir sigortayı 6 yerine 10 adet önerdi ve kart bu hâliyle onaylandı. İkinci koşuda da formla yapılan bir transferin yönü ters seçilip onaylandı. Demek ki kartın kolay okunması, modelin doğruluğu kadar önemli.

**Doğruluk ve hız.** Asistan test kümesindeki 40 mesajın 39'unu doğru karşıladı. Hız kazancı ise yalnızca çok kalemli işlemde ve konuşarak görüldü. Bu yüzden ikinci dönemde asistan formun yerine değil, yanına konacak.

### 8.2 Ölçümle bulunan hatalar

| Bulgu | Nasıl çıktı | Ne yapıldı |
| --- | --- | --- |
| Model aynı öneriyi dört kez açtı, kullanıcı dördünü de onayladı | 5. hafta, telefon denemesi | Aynı mesajdan aynı öneri ikinci kez açılmıyor; kural sunucuda |
| Fire nedeni nota hiç yazılmıyordu | 6. hafta, değerlendirme kümesi | Araç tanımındaki alan sırası düzeltildi |
| Model "2.000 adet" yazısını 2 olarak okudu | 6. hafta, değerlendirme kümesi | Modele giden sayılar binlik ayırıcısız yazılıyor |
| İlk süre deneyi geçersizdi: görev, süre başlamadan ekranda görünüyordu | Süreler veritabanı kayıtlarıyla karşılaştırıldı | 18 denemenin en az 5'i bozuktu; koşu elendi, düzenek düzeltildi, deney tekrarlandı |
| Onaylanmış öneriyi düzeltmek isteyen asistan ikinci bir kart açtı | 9. hafta, süre deneyi | Sunucu ikinci kartı reddediyor; asistan geri almayı öneriyor ([#165](https://github.com/yunopo42/AmbarciApp/issues/165)) |

Ortak ders: kritik kural modele verilen talimata değil, sunucuya yazılmalı. Talimat modeli yönlendirir ama garanti vermez.

### 8.3 Sınırlar

- **Gerçek kullanıcı yok.** Süre deneyinin tek katılımcısı geliştiriciydi. Planlanan pilot ikinci döneme bırakıldı.
- **Gerçek belge yok.** İrsaliyeler kurguydu. %100'lük okuma oranı sahadaki doğruluk değildir; yolları birbiriyle kıyaslar.
- **Küme küçük ve sahadan değil.** 107 mesajın taslağını Claude yazdı, hepsi tek bir demo şirketin kataloğuna dayanıyor. Ses mesajları metin olarak hazırlandı.
- **Tek koşu.** Model aynı mesaja her seferinde aynı cevabı vermez; birkaç mesajlık farklar yorumlanmadı.
- **Yalnızca Android.** iOS'ta denenmedi.
- **Ücretsiz planlar.** API'nin uyuması gerçek kullanımda kabul edilemez.

## 9. İkinci dönem: gerçek kullanıcı ve ürün

*Bu bölüm yapılmış işleri değil, planı anlatır. Tarihler, katılımcı sayıları ve eşikler başlangıç varsayımıdır; saha görüşmelerinden sonra gözden geçirilecektir. Görevler, ölçüler ve riskler [ikinci-donem-plani.md](../ikinci-donem-plani.md) dosyasındadır.*

### 9.1 Amaç

Birinci dönem çalışan bir prototip verdi. İkinci dönemin amacı bunu gerçek firmaların kullanabileceği, abonelikle sunulan bir ürüne dönüştürmek ve birinci dönemin eksik bıraktığı dört soruyu cevaplamaktır:

1. İrsaliye okuma gerçek belgelerde ne kadar doğru?
2. Gerçek depo çalışanları form ve asistanla işlemi ne kadar sürede ve ne kadar hatasız yapıyor?
3. Uygulama kullanıldığında sistemdeki stok ile raftaki stok birbirine yaklaşıyor mu?
4. Yeni bir firma, yardım almadan kayıt olup kullanmaya başlayabiliyor mu?

İlk hedef kullanıcı 1–3 depolu küçük toptancılardır.

<p><img src="bitirme/ikinci-donem-takvimi.svg" alt="İkinci dönem takvimi" width="680"></p>

*Şekil 9. İkinci dönem takvimi, 4 Ocak – 6 Haziran 2027.*

### 9.2 Aşamalar ve geçiş şartları

| Dönem | Ana iş | Sonraki aşamaya geçiş şartı |
| --- | --- | --- |
| 4–31 Ocak | 5 depo ziyareti, gerçek irsaliye toplama, izin ve hukuk soruları | 2 firma pilotu kabul etti |
| 1–21 Şubat | Kesintisiz sunucu, deneme ortamı, yedek; roller ve onay kuralları; abonelik kayıtları | Yedekten geri dönüş denendi, yetki testleri geçti |
| 22 Şubat – 21 Mart | Asistana gerek duymayan hızlı formlar, art arda barkod okutma, 1. kullanıcı testi | Giriş, çıkış ve sayımın her birinde 5 kişiden en az 4'ü yardımsız başardı |
| 22 Mart – 18 Nisan | Pilot, irsaliye farkı, sayım listesi, sahte ödeme, süre deneyi | 1 firma 2 hafta kendiliğinden kullandı, stok kayıtlarında uyuşmazlık yok |
| 19 Nisan – 16 Mayıs | Kendi kendine kurulum, muhasebeye aktarım, gerçek tahsilat, 3. test | 3 yeni kişiden en az 2'si 30 dakikada yardımsız başladı |
| 17 Mayıs – 6 Haziran | Google Play yayını, son ölçümler, ikinci dönem raporu; yeni özellik yok | 1 firma ödeme yaptı, 3 firma düzenli kullanıyor |

Bir aşamanın şartı sağlanmazsa yeni özelliğe geçilmeyecek, önce nedeni giderilecek. Birinci dönemin kuralları değişmeyecek: asistan stok yazamaz, stok yalnızca onayla değişir, kayıt silinmez.

### 9.3 Ödeme altyapısından gerçek tahsilata

Ödeme üç adımda bağlanacak. Akış gerçek kullanıcıyla erken denenecek, gerçek para ise ürün kendini gösterdikten sonra alınacak.

| Adım | Tarih | Yapılacak iş |
| --- | --- | --- |
| 1. Temel | 1–21 Şubat | Paket, deneme süresi ve aylık kullanım kayıtları; sınırlar sunucuda uygulanır |
| 2. Sahte ödeme | 22 Mart – 16 Nisan | Ödeme kuruluşunun (iyzico [8]) deneme ortamı, abonelik bildirimleri, paket ekranı; pilot firmalar akışı test kartıyla dener |
| 3. Gerçek tahsilat | 19 Nisan – 16 Mayıs | Pilot şartı tutarsa, şirket kurulursa, ödeme kuruluşu onay verirse ve sözleşmeler hukukçudan geçerse açılır |

Kart bilgisi ödeme kuruluşunun formuna girilecek, Ambarcı'nın sunucusuna gelmeyecek. Aynı ödeme bildirimi iki kez gelirse bir kez işlenecek; bu, stok onayındaki kuralın aynısıdır. Ödemesi aksayan firmanın verisi silinmeyecek, ek süreden sonra yalnızca yeni işlem yapılamayacak.

### 9.4 Gerçek kullanıcı testleri

Testler üç turda yapılacak. Uygulamayı geliştiren kişi katılımcı olmayacak. Eşikler ilk turdan önce kesinleşecek, sonuç görüldükten sonra değiştirilmeyecek.

| Tur | Tarih | Katılımcı | Ne yapılacak |
| --- | --- | --- | --- |
| 1. Kullanılabilirlik | 12–17 Mart | 5 saha çalışanı, 3 yönetici | Demo şirkette görevler, gözlem, anket |
| 2. Pilot | 22 Mart – 18 Nisan | 2 firmanın kullanıcıları | Gerçek işte kullanım; süre deneyi (6 kişi), sahte ödeme (5 yönetici) |
| 3. Kurulum | 3–13 Mayıs | 3 yeni kişi | Yardımsız kayıt, ürün yükleme, ilk mal girişi |

| Ölçü | Eşik |
| --- | --- |
| Yardımsız tamamlama | Giriş, çıkış ve sayımın her birinde 5 kişiden en az 4'ü |
| Fark edilmeden onaylanan yanlış işlem | Hedef 0; iki ve üstü geçişi durdurur |
| İşlem süresi, formla | Medyan tek kalemde en çok 32, üç kalemde en çok 68 saniye |
| Sistem Kullanılabilirlik Ölçeği (SUS), Türkçe form [9] | Ortalama en az 68 |
| Sahte ödeme | 5 yöneticiden en az 4'ü, 5 dakika içinde yardımsız |
| Pilotta kullanım | En az 1 firma, 2 hafta boyunca haftada en az 3 gün, hatırlatmadan |
| Raf ile sistem uyumu | Elle sayılan 30 üründen en az 27'si birebir |
| İrsaliye okuma | En az 50 gerçek belgede kalemlerin %95'i düzeltmesiz |

Birinci dönemdeki süre deneyi aynı görevlerle ve altı saha çalışanıyla tekrarlanacak. Bu sayıda katılımcı sorun bulmaya yeter, genelleme yapmaya yetmez [10]; sonuçlar "5 kişiden 4'ü" biçiminde yazılacak.

Veri toplamadan önce etik kurul izni gerekip gerekmediği danışmana sorulacak. Katılımcıya aydınlatma metni ve onam formu ayrı ayrı verilecek [11]. Rapora yalnızca kodlu ve toplu sonuç girecek.

### 9.5 Başlıca riskler

| Risk | Ne yapılacak |
| --- | --- |
| Pilot yapacak firma bulunamaması | Ziyaret sayısı artırılır, gerekirse hedef kullanıcı değiştirilir |
| Gerçek irsaliyelerin eşiğin altında okunması | e-İrsaliye XML'i ana yol olur, fotoğraf yardımcı kalır |
| Etik kurul izninin uzaması | Yazılım işi sürer, kullanıcı testi izne kadar bekler |
| Şirket ya da ödeme kuruluşu onayının uzaması | Pilot ücretsiz sürer |
| Tek kişinin işi yetiştirememesi | Önce etiket basma ve muhasebe bağlantısı ertelenir; yedek, onay kuralları ve kullanıcı testleri ertelenmez |

## 10. Sonuç

Bu dönemde fikirden canlı çalışan bir sisteme gelindi. Bir çalışan telefonda cümle kurarak ya da irsaliye çekerek stok işlemi hazırlayabiliyor, yönetici web'den izleyip onaylayabiliyor.

Projenin asıl katkısı bir tasarım kuralı ve onun ölçümüdür. Dil modeline öneri yetkisi verip kararı kullanıcıya ve veritabanına bırakmak, modelin hatalarını stoktan uzak tuttu. Ölçümler aynı zamanda beklentiyi düzeltti: asistan her işte hızlı değil, onay adımı da okunmadan geçilirse hata önlemiyor.

Sistemin gerçek bir depoda işe yarayıp yaramadığını bu dönemin verisi söyleyemez. İkinci dönemin planı bu soruyu merkeze alıyor.

## Kaynaklar

1. Anthropic, [Tool use with Claude](https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview).
2. OWASP Gen AI Security Project, [LLM01:2025 Prompt Injection](https://genai.owasp.org/llmrisk/llm01-prompt-injection/).
3. OWASP Gen AI Security Project, [LLM06:2025 Excessive Agency](https://genai.owasp.org/llmrisk/llm062025-excessive-agency/).
4. A. Rexhepi, E. Hasi, A. Haxholli, E. Bytyçi, [Invoice and receipt optical character recognition: review on current methods and future trends](https://ceur-ws.org/Vol-4044/paper12.pdf), CEUR Workshop Proceedings, cilt 4044.
5. PostgreSQL Documentation, [Explicit Locking](https://www.postgresql.org/docs/current/explicit-locking.html).
6. PostgreSQL Documentation, [Row Security Policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html).
7. C. Richardson, [Pattern: Transactional outbox](https://microservices.io/patterns/data/transactional-outbox.html).
8. iyzico Docs, [Abonelik](https://docs.iyzico.com/urunler/abonelik).
9. D. Demirkol, Ç. Şeneler, [A Turkish Translation of the System Usability Scale: The SUS-TR](https://dergipark.org.tr/tr/pub/usaksosbil/article/480920), Uşak Üniversitesi Sosyal Bilimler Dergisi, 2018.
10. Nielsen Norman Group, [Why 5 Participants Are Okay in a Qualitative Study, but Not in a Quantitative One](https://www.nngroup.com/articles/5-test-users-qual-quant/).
11. Kişisel Verileri Koruma Kurulu, [26/07/2018 tarihli ve 2018/90 sayılı karar özeti](https://www.kvkk.gov.tr/Icerik/5420/2018-90).

## Ek: Belgeler ve ölçüm kayıtları

| Konu | Belge |
| --- | --- |
| Kurulum, kullanım, mimari | [README](../../README.md) · [kullanim.md](../kullanim.md) · [mimari.md](../mimari.md) |
| Stok işlemi ve onay | [stok-islemleri.md](../stok-islemleri.md) |
| Veritabanı ve izolasyon | [veritabani.md](../veritabani.md) |
| Asistan | [asistan.md](../asistan.md) · [degerlendirme.md](../degerlendirme.md) |
| İrsaliye okuma | [belge-okuma.md](../belge-okuma.md) |
| Kişisel veriler | [kvkk.md](../kvkk.md) |
| Ham ölçüm sonuçları | [eval/](../../eval) |
| Haftalık raporlar | [docs/raporlar/](.) |
| İkinci dönem planı | [ikinci-donem-plani.md](../ikinci-donem-plani.md) |
