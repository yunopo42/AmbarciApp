# Ambarcı: Yapay Zekâ Destekli Saha Stok Asistanı

**Bitirme projesi raporu, birinci dönem**

| | |
| --- | --- |
| Öğrenci | Yunus Emre ATMAZ |
| Öğrenci no | 221450018 |
| Danışman | Ali Osman Çıbıkdiken |
| Ders | Senior Design Project |
| Çalışma dönemi | 5 Ekim – 30 Aralık 2026 |
| Rapor tarihi | 1 Ocak 2027 |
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

### 3.3 Hafta hafta yapılanlar

Özetler haftalık raporlardan alındı. Her haftanın altındaki bağlantılar ayrıntılı rapora ve o haftanın sonundaki koda gider. Birleşen bütün PR'lar Ek C'dedir.

#### 1. hafta (5–17 Ekim): araştırma ve iskelet

- Problem, benzer çözümler ve kullanılabilecek modeller araştırıldı; proje önerisi danışmana sunuldu.
- Mobil, web ve API'yi tek depoda toplayan proje iskeleti kuruldu. Her gönderimde lint, tip kontrolü, test ve derleme otomatik çalışmaya başladı.
- Web paneli ve API ilk haftadan yayına alındı.
- Telefonda Türkçe ses tanıma 10 cümleyle denendi, 8'i doğru tanındı.

Ayrıntı: [1. hafta raporu](hafta-01.md) · [haftanın sonundaki kod](https://github.com/yunopo42/AmbarciApp/tree/hafta-1)

#### 2. hafta (12–22 Ekim): veritabanı, giriş ve yetki

- İlk 10 tablo ve satır düzeyi güvenlik politikaları yazıldı.
- Web'de ve telefonda e-posta ve şifreyle giriş geldi. API her istekte oturumu, şirketi, rolü ve depo yetkisini denetliyor.
- Yönetici şirket kurup davet kodu üretebiliyor, çalışan bu kodla katılıyor.
- Araç çağırma 20 mesajla denendi ve sohbet için Haiku 5.5 seçildi. "ABC Elektrik" adlı demo şirketin verisi hazırlandı.

**Kapı geçildi:** iki şirket arasında veri sızıntısı yok. Kural gerçek veritabanında 25 testle sınandı.

Ayrıntı: [2. hafta raporu](hafta-02.md) · [haftanın sonundaki kod](https://github.com/yunopo42/AmbarciApp/tree/hafta-2)

#### 3. hafta (23–25 Ekim): elle stok yönetimi

- Giriş, çıkış, transfer, sayım ve fire tek bir onay işlemiyle stoğa yazılıyor. Hareketli ortalama maliyet de aynı anda hesaplanıyor.
- Aynı anda gelen onaylar yedi senaryoyla sınandı.
- Onayın süresi ölçüldü. Sorguların veritabanına gönderilme biçimi değiştirilince tek kalemli giriş, geliştirme bilgisayarından ölçümde 1.794 milisaniyeden 991 milisaniyeye indi. Yayındaki sunucuda aynı işlem 269 milisaniye sürdü.
- Ürün, birim, alternatif ad, depo ve cari yönetimi, web stok fişleri, telefonda stok listesi ve Excel/CSV ile toplu ürün aktarma tamamlandı.

<p><img src="hafta-03/web-fis-formu.png" alt="3. haftanın stok işlemi formu" width="520"></p>

*Şekil 1. 3. hafta: web'deki ilk stok işlemi formu. Form da asistan gibi yalnızca onay bekleyen bir işlem açar.*

Ayrıntı: [3. hafta raporu](hafta-03.md) · [haftanın sonundaki kod](https://github.com/yunopo42/AmbarciApp/tree/hafta-3)

#### 4. hafta (26 Ekim – 8 Kasım): asistanın altyapısı

- Model çağrısı, araçlar ve sohbet kayıtları kuruldu. Her çağrının modeli, süresi ve maliyeti kaydediliyor.
- Asistan ürün, depo, stok ve hareket sorularını veritabanından okuyarak cevaplıyor. Cevap ekrana parça parça geliyor.
- Telefonda sohbet ekranı ve konuşma düğmesi, web'de sohbet paneli açıldı.
- Plan, sınav haftası nedeniyle bir hafta kaydırıldı.

**Kapı geçildi:** telefondan sorulan 9 stok sorusunun 9'u doğru cevaplandı. Ölçümde cevabın tamamı medyan 3,4 saniyede geldi.

Ayrıntı: [4. hafta raporu](hafta-04.md) · [haftanın sonundaki kod](https://github.com/yunopo42/AmbarciApp/tree/hafta-4)

#### 5. hafta (9–20 Kasım): öneri ve onay

- Asistana beş öneri aracı eklendi: giriş, çıkış, transfer, sayım ve fire. Öneri, sohbette işlem kartı olarak görünüyor.
- Kart onaylanabiliyor, düzenlenebiliyor ya da iptal edilebiliyor. Onaylanmayan öneri 30 dakikada geçersiz oluyor.
- Uygulanmış işlem ters kayıtla geri alınabiliyor.

**Kapı geçildi:** onay stoğu tam bir kez değiştiriyor. Telefondaki 12 adımlık denemenin ilk geçişinde 10 adım doğruydu. Kalan ikisi modelin davranışından çıktı, sunucuda düzeltildi ve tekrarında doğru sonuç verdi.

<p><img src="hafta-04/mobil-sohbet.png" alt="Stok sorusu" width="155"> <img src="hafta-05/mobil-kart-onay-bekliyor.jpg" alt="Öneri kartı" width="155"> <img src="hafta-05/mobil-kart-uygulandi.jpg" alt="Uygulanan çıkış" width="155"> <img src="hafta-05/mobil-ters-kayit-uygulandi.jpg" alt="Ters kayıt" width="155"></p>

*Şekil 2. 4. ve 5. haftanın ilk arayüzü. Soldan sağa: stok sorusu, onay bekleyen öneri, onaylanmış çıkış, ters kayıtla geri alma.*

Ayrıntı: [5. hafta raporu](hafta-05.md) · [haftanın sonundaki kod](https://github.com/yunopo42/AmbarciApp/tree/hafta-5)

#### 6. hafta (21–22 Kasım): ölçüm ve onay kuyruğu

- 100 etiketli mesaj ve bunları gerçek modele gönderip puanlayan bir ölçüm betiği hazırlandı.
- Modeller ve düşünme düzeyleri karşılaştırıldı, talimat metni iyileştirildi, test kümesi donduruldu (bölüm 7).
- Web'e onay kuyruğu, toplu onay ve gösterge paneli eklendi.

<p><img src="hafta-06/web-toplu-onay-sonucu.png" alt="Toplu onay sonucu" width="500"></p>

*Şekil 3. 6. hafta: toplu onayda her işlem ayrı değerlendirilir. Stoğu yetmeyen çıkış reddedildi, öteki üçü uygulandı.*

Ayrıntı: [6. hafta raporu](hafta-06.md) · [haftanın sonundaki kod](https://github.com/yunopo42/AmbarciApp/tree/hafta-6)

#### 7. hafta (30 Kasım – 9 Aralık): irsaliye, barkod, bildirim ve kişisel veriler

- İrsaliye fotoğrafından kalem okuma ve inceleme ekranı geldi. Telefondaki 6 deneme okuması hatasızdı.
- Barkod okutma (EAN-13, EAN-8, Code 128) ve sohbetten geri alma eklendi.
- Kritik stok ve onay hatırlatması telefona bildirim olarak gidiyor.
- Kişisel veri aydınlatma metni yayımlandı, uygulama içinden hesap silme eklendi.
- Asistanın günlük sınırı dolar üzerinden sayılmaya başladı: kullanıcı başına 0,25 $, şirket başına 1 $.

<p><img src="hafta-07/bildirimler.jpg" alt="Telefon bildirimleri" width="165"> <img src="hafta-07/barkod-kayitli-degil.jpg" alt="Kayıtlı olmayan barkod" width="165"> <img src="hafta-07/irsaliye-okunamadi.jpg" alt="Okunamayan alan" width="165"></p>

*Şekil 4. 7. hafta. Soldan sağa: onay hatırlatması ve kritik stok bildirimi, kayıtlı olmayan barkod, irsaliyede okunamayan alanın boş bırakılması.*

Ayrıntı: [7. hafta raporu](hafta-07.md) · [haftanın sonundaki kod](https://github.com/yunopo42/AmbarciApp/tree/hafta-7)

#### 8. hafta (10–16 Aralık; prova 21 Aralık): arayüz

- Web paneli ve mobil uygulama, önceden çizilen 11 ekranlık makete göre baştan tasarlandı. 18 issue 18 PR ile kapandı.
- Ürün ve stok listelerine kritik stok süzgeci ve sıralama eklendi.
- Bilgisayara bağlı olmadan açılan Android APK'sı üretildi.
- Birleşik kodda veritabanı testlerinin tamamı geçti. Gösterim akışı canlı sistemde baştan sona denendi.

<p><img src="hafta-08/web-islem-ayrintisi.png" alt="İşlem ayrıntısı" width="560"></p>

*Şekil 5. 8. hafta: işlem ayrıntısı. Stok hareketi, maliyet, geri alma ve işlemin geçmişi tek sayfada. Kişi adları gizlendi.*

Ayrıntı: [8. hafta raporu](hafta-08.md) · [haftanın sonundaki kod](https://github.com/yunopo42/AmbarciApp/tree/hafta-8)

#### 9. hafta (17–30 Aralık): ölçüm, düzeltme ve belgeler

- İrsaliye okumanın üç yolu 18 kurgu belgeyle karşılaştırıldı (bölüm 7.3).
- Asistanın son sürümü dondurulmuş test kümesinde ölçüldü: 39 / 40 (bölüm 7.1).
- Form, yazma ve konuşma süreleri karşılaştırıldı (bölüm 7.4).
- Ölçüm ve provada görülen hatalar düzeltildi, yeni APK telefona kuruldu.
- Kurulum, kullanım ve mimari belgeleri, bu rapor, sunum videosu ve ikinci dönem planı yazıldı.

Ayrıntı: [9. hafta raporu](hafta-09.md) · [haftanın sonundaki kod](https://github.com/yunopo42/AmbarciApp/tree/hafta-9)

### 3.4 Önemli teknik kararlar

Her karar, seçenekleri ve sonuçlarıyla [docs/kararlar](../kararlar) klasöründedir.

| Karar | Seçilen | Neden |
| --- | --- | --- |
| ADR-001 Sohbet modeli | Claude Haiku 5.5, düşük düşünme düzeyi | Ölçümde Sonnet'e yakın doğruluk, yaklaşık yirmide bir maliyet |
| ADR-002 Oturum doğrulama | `jose` ile imza denetimi | API oturumu kendisi doğrular; yalnızca bu projenin anahtarları kabul edilir |
| ADR-003 Miktar ve para hesabı | PostgreSQL'de ondalık (`NUMERIC`) | JavaScript sayılarındaki yuvarlama hatası stoğa ve maliyete girmez |
| ADR-004 Excel ve CSV | Dosya tarayıcıda okunur | Kullanıcı hatalı satırı göndermeden önce görür; API'ye dosya işleme yükü binmez |
| ADR-005 API istemcisi | OpenAPI tanımından üretilir | API değişip istemci güncellenmezse otomatik kontrol durur |
| ADR-006 Mobil modüller | Kamera, görüntü ve bildirim tek derlemede | Her yeni yerel modül yeni bir uygulama derlemesi ister |
| ADR-007 Belge kıyası | Tesseract, yalnızca ölçüm betiğinde | "Neden klasik OCR değil" sorusu tahminle değil ölçümle cevaplandı |

## 4. Sistem tasarımı

### 4.1 Genel mimari

<p><img src="bitirme/mimari.svg" alt="Ambarcı mimarisi" width="680"></p>

*Şekil 6. Mobil uygulama ve web paneli aynı API'yi kullanır. Veritabanına ve Claude'a yalnızca API bağlanır; anahtarlar istemcilerde bulunmaz.*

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

*Şekil 7. Asistan soldaki alanda çalışır. Stok yazan tek yol sağdadır ve modelden geçmez.*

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

### 4.7 Asistan bir mesajı nasıl işler

"Merkezden 2 koli priz çıkışı yap" cümlesinin yolu şöyledir:

1. Telefon mesajı API'ye gönderir. Ses kullanıldıysa telefon önce onu yazıya çevirir. Aynı mesaj ağ hatası yüzünden iki kez giderse bir kez işlenir.
2. API kullanıcıyı, şirketi, depo yetkisini ve günlük bütçeyi denetler.
3. Model katalogda "priz" arar, "Merkez" adlı depoyu bulur ve çıkış önerisi aracını çağırır.
4. API aracın girdisini yeniden denetler: ürün ve depo bu şirkete mi ait, birim tanımlı mı, kullanıcının yetkisi var mı? Uygunsa onay bekleyen işlem kaydını açar.
5. Kart telefonda belirir. 2 koli ana birime çevrilir, stoğun önce ve sonraki hâli gösterilir.
6. Kullanıcı onaylarsa bölüm 4.3'teki işlem çalışır.

| Tür | Araç | Ne yapar |
| --- | --- | --- |
| Okuma | `search_products` | Yazım hatasını ve sahadaki diğer adları da kabul ederek ürün arar |
| Okuma | `list_warehouses` | Kullanıcının görebildiği depoları listeler |
| Okuma | `get_stock` | Ürünün depolara göre stoğunu verir |
| Okuma | `list_recent_movements` | Ürünün son stok hareketlerini verir |
| Okuma | `list_recent_operations` | Geri alınabilecek son işlemleri verir |
| Okuma | `search_parties` | Tedarikçi ve müşteri arar |
| Öneri | `propose_stock_in`, `propose_stock_out` | Giriş ya da çıkış önerir |
| Öneri | `propose_transfer` | Depolar arası transfer önerir |
| Öneri | `propose_count`, `propose_waste` | Sayım ya da fire önerir |
| Öneri | `propose_reversal` | Uygulanmış işlem için ters kayıt önerir |

### 4.8 API

API'de 47 uç nokta vardır. Hepsi `/v1` altındadır ve hatayı aynı biçimde döndürür. Tanımı [canlı API belgesinde](https://ambarci-api.onrender.com/docs) görülebilir.

| Grup | Uç nokta | Kapsam |
| --- | ---: | --- |
| Şirket, davet, üye, oturum, sağlık | 11 | Giriş yapan kullanıcı, şirket kurma, davetle katılma, depo yetkisi, hesap silme |
| Ürün, depo, cari | 13 | Katalog yönetimi ve toplu ürün aktarma |
| İşlem | 8 | Açma, önizleme, onay, iptal, geri alma, geçmiş |
| Stok | 6 | Depo ve ürün stoğu, hareketler, kritik stok, özet |
| Sohbet ve asistan | 5 | Sohbetler, mesaj ve cevabın akışı, günlük kullanım |
| Belge | 2 | İrsaliye okuma ve giriş önerisi açma |
| Bildirim | 2 | Telefonu bildirime kaydetme ve kaydı silme |

## 5. Uygulama

### 5.1 Mobil uygulama

Uygulamanın beş sekmesi var: Asistan, Stok, Tara, İşlemler ve Hesap. Bilgisayara bağlı olmadan açılan bir Android APK'sı üretildi ve telefonda denendi.

<p><img src="bitirme/telefon-oneri.jpg" alt="Sohbetten çıkış önerisi" width="190"> <img src="bitirme/telefon-bildirim.jpg" alt="Onaylanan çıkış ve kritik stok bildirimi" width="190"> <img src="bitirme/telefon-geri-alindi.jpg" alt="Geri alınan çıkış ve ters kayıt" width="190"></p>

*Şekil 8. Soldan sağa: mesaja gelen öneri kartı ve stoğun önce → sonra hâli; onaydan sonra kritik stok bildirimi; geri alınan işlem ve ters kaydı. Sunum videosundaki kayıttan, 30 Aralık.*

<p><img src="hafta-08/mobil-tara.jpg" alt="Barkod okutma" width="190"> <img src="hafta-08/mobil-irsaliye-inceleme.jpg" alt="İrsaliye inceleme" width="190"> <img src="hafta-08/mobil-irsaliye-onerisi.jpg" alt="İrsaliyeden giriş önerisi" width="190"></p>

*Şekil 9. Barkod okutma, irsaliyenin incelenmesi ve irsaliyeden açılan giriş önerisi. Belgedeki firma bilgileri uydurmadır.*

### 5.2 Web paneli

Web panelinde gösterge paneli, onay kuyruğu, ürünler, stok durumu, depolar, cariler ve ekip yönetimi var. Ürünler Excel ya da CSV dosyasından alınabiliyor.

<p><img src="hafta-08/web-gosterge-paneli.png" alt="Web gösterge paneli" width="640"></p>

*Şekil 10. Gösterge paneli: onay bekleyenler, kritik stok, bugünkü hareketler, stok değeri ve son hareketler.*

<p><img src="bitirme/web-onay-kuyrugu.png" alt="Web onay kuyruğu" width="640"></p>

*Şekil 11. Onay kuyruğu: telefonda okutulan irsaliyeden gelen altı kalemlik giriş önerisi. Yönetici stoğun önce → sonra hâlini görerek karar verir.*

### 5.3 Yayın

Web paneli Vercel'de, API ve worker Render'da, veritabanı Supabase'de ücretsiz planlarda çalışıyor. API 15 dakika istek almazsa uyuyor ve ilk istekte yaklaşık bir dakikada açılıyor. Bu, gösterim için kabul edildi; ikinci dönemde giderilecek.

### 5.4 Kim, nerede, ne yapabiliyor

| İş | Telefon | Web | Yetki |
| --- | :---: | :---: | --- |
| Stok sorma (yazarak) | ✓ | ✓ | Çalışan yalnızca yetkili olduğu depoları görür |
| Stok sorma ve işlem isteme (konuşarak) | ✓ | | Çalışan ve yönetici |
| Giriş, çıkış, transfer, sayım, fire isteme | Asistanla | Asistanla ya da formla | Yetkili olunan depoda |
| İşlemi onaylama ya da iptal etme | ✓ | ✓ | Yetkili olunan depoda |
| Birden çok işlemi birlikte onaylama | | ✓ | Yetkili olunan depoda |
| Geri alma | ✓ | ✓ | Yönetici her zaman, çalışan kendi işlemini 15 dakika içinde |
| Barkod okutma, irsaliye fotoğrafı | ✓ | | Yetkili olunan depoda |
| Bildirim alma | ✓ | | Kritik stok yöneticiye, hatırlatma öneriyi açana |
| Ürün, depo, cari yönetimi ve toplu aktarma | | ✓ | Yönetici |
| Davet kodu ve depo yetkisi | | ✓ | Yönetici |
| Hesabı silme | ✓ | | Hesabın sahibi |

## 6. Testler

| Test | Ortam | Sonuç |
| --- | --- | --- |
| API kuralları, ajan döngüsü ve araçlar (sahte model), bildirim, belge okuma | Yerel, 30 Aralık | 313 / 313 |
| İstemci mantığı: kart, onay kuyruğu, irsaliye inceleme, barkod | Yerel, 30 Aralık | 89 / 89 |
| Satır düzeyi güvenlik ve demo verisi | Gerçek veritabanı, 16 Aralık | 54 / 54 |
| Stok, onay, eşzamanlılık, geri alma, asistan araçları, bildirim, hesap silme | Gerçek veritabanı, 16 Aralık | 170 / 170 |
| Asistanın öneri araçları ve ikinci kart kuralı (tek test dosyası) | Gerçek veritabanı, 1 Ocak 2027 | 9 / 9 |

Testler her hafta kodla birlikte büyüdü:

| Hafta sonu | API | İstemci | Veritabanı paketi | API, gerçek veritabanı |
| ---: | ---: | ---: | ---: | ---: |
| 2 | 41 | — | 27 | 3 |
| 3 | 82 | 4 | 43 | 47 |
| 4 | 137 | 19 | 54 | 74 |
| 5 | 172 | 40 | 54 | 112 |
| 6 | 214 | 51 | 54 | 122 |
| 7 | 267 | 67 | tam koşu yok | tam koşu yok |
| 8 | 277 | 89 | 54 | 170 |
| 9 | 313 | 89 | koşulmadı | tam koşu yok |

Tabloda geçen test sayısı yazar; bu koşularda kalan test yoktu. 9. haftada ikinci kart kuralı için yazılan yeni veritabanı testi 1 Ocak 2027'de, bulunduğu dosyayla birlikte çalıştırıldı (9 / 9); veritabanı testlerinin tamamı 9. haftada yeniden koşulmadı.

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

*Şekil 12. Doğru okunan miktar, sayfanın durumuna göre (ilk koşu). Düz sayfada klasik OCR yeterli, eğik ya da buruşuk sayfada miktarların çoğu metne girmiyor.*

Saha çalışanı belgeyi elinde ya da kolinin üstünde çektiği için eğik sayfa olağan durumdur. Bu yüzden fotoğraf doğrudan modele veriliyor. Sonnet ile Haiku bu belgelerle ayırt edilemedi. Gerçek irsaliyeyle ölçülene kadar daha güçlü model kullanılıyor.

### 7.4 İşlem süresi: form ve asistan

Aynı altı görev, aynı telefonda üç yolla yapıldı: web formu, asistana yazarak, asistana konuşarak. Süre, görevin ekranda görünmesinden işlemin veritabanında uygulanmasına kadar geçen zamandır; onay dahildir. Yolların sırası her görevde değiştirildi.

<p><img src="bitirme/islem-suresi.svg" alt="Medyan işlem süresi" width="680"></p>

*Şekil 13. Medyan işlem süresi, saniye, onay dahil. Tek katılımcı, 18 sayılan deneme, 22 Aralık.*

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

### 8.3 Geliştirmede karşılaşılan başlıca sorunlar

| Sorun | Çözüm |
| --- | --- |
| Onay işlemi beklenenin iki katı sürdü (3. hafta) | Sürücü her sorguda veritabanına fazladan bir kez gidiyordu; hazırlanmış sorgularla süre yaklaşık %45 kısaldı |
| "YANGIN" araması "yangın"ı bulmuyordu (3. hafta) | Arama metni ve kayıt, Türkçe I/ı ayrımı için aynı biçime getiriliyor |
| Türkçe Excel'in kaydettiği CSV boş okunuyordu (3. hafta) | Ayraç, başlık satırından bulunuyor |
| Kullanılan ağ veritabanı bağlantısını engelledi (3–5. hafta) | Testler başka ağdan çalıştırıldı; koşudan önce erişim ölçülüyor |
| Model, sohbet dışında onaylanan kartı hâlâ bekliyor sandı (5. hafta) | Her yeni mesaja önerilerin güncel durumu ekleniyor |
| Bildirimler telefona ulaşmadı (7. hafta) | Teslim makbuzundan nedenin yetki eksiği olduğu anlaşıldı, yetki verildi |
| Geri alma ölçümünün ilk iki koşusu geçersizdi (7. hafta) | Ölçüm ortamı önerileri puanlanmadan iptal ediyordu; ortam düzeltildi, ölçüm tekrarlandı |
| Renkli durum yazıları kendi zemininde zor okunuyordu (8. hafta) | Tonlar koyulaştırıldı; karşıtlık en az 5,2:1 oldu |
| İlk APK derlemesi paketleme adımında durdu (8. hafta) | Ortak paketler derleme sunucusunda önce derleniyor |

Bütün sorunlar haftalık raporların "Karşılaşılan sorunlar" bölümündedir.

### 8.4 Sınırlar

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

*Şekil 14. İkinci dönem takvimi, 4 Ocak – 6 Haziran 2027.*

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

## Ek A: Belgeler ve ölçüm kayıtları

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

## Ek B: Veritabanı tabloları

| Grup | Tablolar |
| --- | --- |
| Şirket ve yetki | `organizations`, `organization_users`, `invitations`, `user_warehouse_access` |
| Katalog | `warehouses`, `products`, `product_units`, `product_aliases`, `parties` |
| Stok ve işlem | `inventory`, `operations`, `operation_items`, `inventory_movements`, `stock_counts` |
| Denetim ve olay | `audit_logs`, `outbox_events` |
| Asistan ve bildirim | `conversations`, `messages`, `ai_runs`, `push_tokens` |

Sütunlar, kısıtlar ve ilişkiler: [veritabani.md](../veritabani.md).

## Ek C: Birleşen PR'lar

22 Aralık'a kadar birleşen 83 PR. Son düzeltmeler [#167](https://github.com/yunopo42/AmbarciApp/pull/167)'de, bu rapor ve belgeler [#168](https://github.com/yunopo42/AmbarciApp/pull/168)'dedir.

| Hafta | PR | Birleşme | İş |
| ---: | --- | --- | --- |
| 1 | [#2](https://github.com/yunopo42/AmbarciApp/pull/2) | 10 Ekim | pnpm monorepo iskeleti ve CI kuruldu |
| 1 | [#4](https://github.com/yunopo42/AmbarciApp/pull/4) | 10 Ekim | Render ve Vercel yayın ayarları, API durum kartı ve CORS |
| 1 | [#6](https://github.com/yunopo42/AmbarciApp/pull/6) | 17 Ekim | Development build ayarları ve Türkçe ses tanıma denemesi |
| 1 | [#8](https://github.com/yunopo42/AmbarciApp/pull/8) | 17 Ekim | EAS pnpm düzeltmesi ve ses denemesi sonuçları |
| 1 | [#10](https://github.com/yunopo42/AmbarciApp/pull/10) | 17 Ekim | 1. hafta raporu ve plan değişikliği |
| 2 | [#21](https://github.com/yunopo42/AmbarciApp/pull/21) | 17 Ekim | Proje tanıtımı, mimari özet ve yerelde çalıştırma |
| 2 | [#22](https://github.com/yunopo42/AmbarciApp/pull/22) | 20 Ekim | Supabase bağlantısı ve packages/db iskeleti |
| 2 | [#23](https://github.com/yunopo42/AmbarciApp/pull/23) | 20 Ekim | Supabase JWT doğrulaması ve ortak hata biçimi |
| 2 | [#24](https://github.com/yunopo42/AmbarciApp/pull/24) | 20 Ekim | Şirket, katalog ve stok şeması; RLS politikaları ve izolasyon testi |
| 2 | [#25](https://github.com/yunopo42/AmbarciApp/pull/25) | 20 Ekim | Claude araç çağırma denemesi ve sohbet modeli kararı |
| 2 | [#26](https://github.com/yunopo42/AmbarciApp/pull/26) | 20 Ekim | ABC Elektrik demo verisi (seed) |
| 2 | [#27](https://github.com/yunopo42/AmbarciApp/pull/27) | 20 Ekim | Web ve mobilde e-posta ve şifreyle giriş/çıkış |
| 2 | [#28](https://github.com/yunopo42/AmbarciApp/pull/28) | 21 Ekim | Şirket bağlamı, rol ve depo yetkisi; şirket ve davet uçları |
| 2 | [#29](https://github.com/yunopo42/AmbarciApp/pull/29) | 21 Ekim | Kayıt, şirket kurma, davet ve depo yetkisi ekranları |
| 2 | [#30](https://github.com/yunopo42/AmbarciApp/pull/30) | 21 Ekim | Ekran tasarımları ve tasarım değerleri |
| 2 | [#31](https://github.com/yunopo42/AmbarciApp/pull/31) | 21 Ekim | 2. hafta raporu |
| 3 | [#40](https://github.com/yunopo42/AmbarciApp/pull/40) | 21 Ekim | İşlem, hareket, sayım, denetim ve outbox tabloları |
| 3 | [#41](https://github.com/yunopo42/AmbarciApp/pull/41) | 23 Ekim | Stok işlemi açma, onay transaction'ı ve hareketli ortalama maliyet |
| 3 | [#42](https://github.com/yunopo42/AmbarciApp/pull/42) | 24 Ekim | Eşzamanlı onay ve rollback testleri, onay süresi ölçümü |
| 3 | [#43](https://github.com/yunopo42/AmbarciApp/pull/43) | 24 Ekim | Render'dan onay süresi ölçümü ve İrlanda kararı |
| 3 | [#44](https://github.com/yunopo42/AmbarciApp/pull/44) | 24 Ekim | OpenAPI'den üretilen tipli istemci ve TanStack Query |
| 3 | [#46](https://github.com/yunopo42/AmbarciApp/pull/46) | 24 Ekim | Next.js 16.4.3, Nest 12.2.0 ve multer güvenlik güncellemesi |
| 3 | [#47](https://github.com/yunopo42/AmbarciApp/pull/47) | 24 Ekim | Ürün, birim, alternatif ad, depo ve cari yönetimi API'si |
| 3 | [#48](https://github.com/yunopo42/AmbarciApp/pull/48) | 24 Ekim | Ürün, depo ve cari yönetim ekranları; tasarım değerleri ve shadcn/ui |
| 3 | [#49](https://github.com/yunopo42/AmbarciApp/pull/49) | 24 Ekim | Web stok işlem fişleri, onay önizlemesi, depo stoğu ve hareket geçmişi |
| 3 | [#51](https://github.com/yunopo42/AmbarciApp/pull/51) | 24 Ekim | Stok listesi ve ürün detayı; tema dosyası, Inter ve tipli API istemcisi |
| 3 | [#52](https://github.com/yunopo42/AmbarciApp/pull/52) | 25 Ekim | Excel/CSV ile ürün içe aktarma ve onay bekleyen işlemler listesi (ADR-004) |
| 3 | [#53](https://github.com/yunopo42/AmbarciApp/pull/53) | 25 Ekim | 3. hafta raporu |
| 4 | [#62](https://github.com/yunopo42/AmbarciApp/pull/62) | 25 Ekim | Sohbet, mesaj ve ai_runs tabloları; pg_trgm ile ürün arama indeksleri |
| 4 | [#64](https://github.com/yunopo42/AmbarciApp/pull/64) | 1 Kasım | 4. hafta ve sonrasını bir hafta kaydır |
| 4 | [#65](https://github.com/yunopo42/AmbarciApp/pull/65) | 5 Kasım | AIProvider portu, Claude adaptörü, sürümlü prompt, ai_runs kaydı ve günlük token bütçesi |
| 4 | [#66](https://github.com/yunopo42/AmbarciApp/pull/66) | 6 Kasım | Ajan döngüsü, araç kayıt defteri ve okuma araçları |
| 4 | [#67](https://github.com/yunopo42/AmbarciApp/pull/67) | 6 Kasım | Sohbet uçları ve cevabın SSE akışı |
| 4 | [#68](https://github.com/yunopo42/AmbarciApp/pull/68) | 7 Kasım | Sohbet ekranı, cevabın akışı ve ses düğmesi |
| 4 | [#69](https://github.com/yunopo42/AmbarciApp/pull/69) | 7 Kasım | Asistan sohbet yan paneli |
| 4 | [#70](https://github.com/yunopo42/AmbarciApp/pull/70) | 7 Kasım | 4. hafta kapı denemesi ve Render akış ölçümü |
| 4 | [#71](https://github.com/yunopo42/AmbarciApp/pull/71) | 7 Kasım | 4. hafta raporu |
| 5 | [#81](https://github.com/yunopo42/AmbarciApp/pull/81) | 8 Kasım | Claude API adresini sabitle ve bağlantı hatasının nedenini logla |
| 5 | [#82](https://github.com/yunopo42/AmbarciApp/pull/82) | 8 Kasım | Ses uyarısını temizle ve kalın yazıyı göster |
| 5 | [#83](https://github.com/yunopo42/AmbarciApp/pull/83) | 8 Kasım | Öneri araçları ve chat-v2 |
| 5 | [#88](https://github.com/yunopo42/AmbarciApp/pull/88) | 19 Kasım | Sohbette işlem kartı için API ve öneri süre aşımı |
| 5 | [#89](https://github.com/yunopo42/AmbarciApp/pull/89) | 19 Kasım | Sohbette işlem kartı |
| 5 | [#90](https://github.com/yunopo42/AmbarciApp/pull/90) | 19 Kasım | Sohbet panelinde işlem kartı |
| 5 | [#92](https://github.com/yunopo42/AmbarciApp/pull/92) | 19 Kasım | Next.js 16.4.5 güvenlik güncellemesi |
| 5 | [#93](https://github.com/yunopo42/AmbarciApp/pull/93) | 20 Kasım | Kapı denemesi bulguları: aynı öneri bir kez açılır, önerilerin durumu modele bildirilir |
| 5 | [#94](https://github.com/yunopo42/AmbarciApp/pull/94) | 20 Kasım | 5. hafta kapı denemesinin sonuçları |
| 5 | [#95](https://github.com/yunopo42/AmbarciApp/pull/95) | 20 Kasım | Ters kayıtla geri alma |
| 5 | [#97](https://github.com/yunopo42/AmbarciApp/pull/97) | 20 Kasım | 5. hafta raporu ve plan değişikliği |
| 6 | [#98](https://github.com/yunopo42/AmbarciApp/pull/98) | 21 Kasım | Değerlendirme kümesi ve pnpm eval |
| 6 | [#99](https://github.com/yunopo42/AmbarciApp/pull/99) | 21 Kasım | chat-v3, model kıyası ve dondurulmuş test kümesi |
| 6 | [#100](https://github.com/yunopo42/AmbarciApp/pull/100) | 21 Kasım | Onay kuyruğu ve gösterge paneli |
| 6 | [#101](https://github.com/yunopo42/AmbarciApp/pull/101) | 23 Kasım | 6. hafta raporu |
| 7 | [#113](https://github.com/yunopo42/AmbarciApp/pull/113) | 30 Kasım | 7. ve 8. hafta bir hafta kaydırıldı, final demo 13 Aralık |
| 7 | [#114](https://github.com/yunopo42/AmbarciApp/pull/114) | 30 Kasım | Kamera, görüntü ve bildirim modülleri |
| 7 | [#115](https://github.com/yunopo42/AmbarciApp/pull/115) | 30 Kasım | İrsaliye fotoğrafından kalem okuma ve inceleme |
| 7 | [#116](https://github.com/yunopo42/AmbarciApp/pull/116) | 1 Aralık | Sohbetten geri alma ve chat-v4 |
| 7 | [#117](https://github.com/yunopo42/AmbarciApp/pull/117) | 2 Aralık | Kritik stok ve onay hatırlatması bildirimleri |
| 7 | [#118](https://github.com/yunopo42/AmbarciApp/pull/118) | 7 Aralık | KVKK gizlilik sayfası ve hesap silme |
| 7 | [#119](https://github.com/yunopo42/AmbarciApp/pull/119) | 7 Aralık | Asistan bütçesi dolar maliyetine göre sayılıyor |
| 7 | [#120](https://github.com/yunopo42/AmbarciApp/pull/120) | 7 Aralık | Barkod okutma |
| 7 | [#121](https://github.com/yunopo42/AmbarciApp/pull/121) | 7 Aralık | 7. hafta raporu |
| 8 | [#123](https://github.com/yunopo42/AmbarciApp/pull/123) | 7 Aralık | Arayüz yenilemesi için tasarım değerleri |
| 8 | [#125](https://github.com/yunopo42/AmbarciApp/pull/125) | 7 Aralık | Gösterge paneli özet uçları ve ürün stok toplamı |
| 8 | [#127](https://github.com/yunopo42/AmbarciApp/pull/127) | 7 Aralık | Gruplu kenar menüsü, şirket seçici ve Ctrl K araması |
| 8 | [#129](https://github.com/yunopo42/AmbarciApp/pull/129) | 7 Aralık | Yeni gösterge paneli |
| 8 | [#131](https://github.com/yunopo42/AmbarciApp/pull/131) | 10 Aralık | Liste ve ayrıntı panelli onay kuyruğu |
| 8 | [#133](https://github.com/yunopo42/AmbarciApp/pull/133) | 10 Aralık | Stok toplamlı ürün listesi ve ürün paneli |
| 8 | [#135](https://github.com/yunopo42/AmbarciApp/pull/135) | 10 Aralık | Alt sekme çubuğu |
| 8 | [#137](https://github.com/yunopo42/AmbarciApp/pull/137) | 10 Aralık | Yeni asistan ekranı |
| 8 | [#139](https://github.com/yunopo42/AmbarciApp/pull/139) | 11 Aralık | Yeni stok ekranı ve Tara sekmesi |
| 8 | [#141](https://github.com/yunopo42/AmbarciApp/pull/141) | 12 Aralık | İşlemler sekmesi |
| 8 | [#144](https://github.com/yunopo42/AmbarciApp/pull/144) | 14 Aralık | Arayüz haftası eklendi, plan 20 Aralık'a uzadı |
| 8 | [#145](https://github.com/yunopo42/AmbarciApp/pull/145) | 14 Aralık | Ürün ve depo stoğunda kritik süzgeci ve sıralama |
| 8 | [#147](https://github.com/yunopo42/AmbarciApp/pull/147) | 14 Aralık | Stok ekranında stokta yok süzgeci ve sıralama |
| 8 | [#149](https://github.com/yunopo42/AmbarciApp/pull/149) | 14 Aralık | Hesap ekranı, bildirim anahtarı ve davet koduyla katılma |
| 8 | [#151](https://github.com/yunopo42/AmbarciApp/pull/151) | 14 Aralık | İşlem ayrıntısı sayfası ve işlem geçmişi |
| 8 | [#153](https://github.com/yunopo42/AmbarciApp/pull/153) | 14 Aralık | Ekip ve davet, kayıt ve şirket kurulumu |
| 8 | [#155](https://github.com/yunopo42/AmbarciApp/pull/155) | 16 Aralık | Kalan sayfalar ve mobil giriş ekranları yeni tasarımla |
| 8 | [#157](https://github.com/yunopo42/AmbarciApp/pull/157) | 17 Aralık | Bilgisayarsız açılan Android APK için preview profili |
| 8 | [#159](https://github.com/yunopo42/AmbarciApp/pull/159) | 21 Aralık | 8. hafta raporu, gösterim provası ve plan değişikliği |
| 9 | [#161](https://github.com/yunopo42/AmbarciApp/pull/161) | 21 Aralık | İşlem kartının düğme satırı ve uygulama simgeleri |
| 9 | [#162](https://github.com/yunopo42/AmbarciApp/pull/162) | 22 Aralık | Belge okuma kıyası ve sonucu |
| 9 | [#164](https://github.com/yunopo42/AmbarciApp/pull/164) | 22 Aralık | Final test ölçümü ve işlem süresi deneyi |
