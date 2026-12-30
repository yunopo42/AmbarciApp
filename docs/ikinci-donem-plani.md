# İkinci dönem hedefleri ve planı

*30 Aralık 2026 itibarıyla. Bu belge yapılmış işleri değil, planlanan işleri anlatır. Tarihler, katılımcı sayıları ve
eşikler başlangıç varsayımıdır; saha görüşmelerinden sonra gözden geçirilecektir. Özeti
[bitirme raporunun](raporlar/bitirme-raporu.md) 9. bölümündedir. Birinci dönemin planı: [plan.md](plan.md).*

<img src="raporlar/bitirme/ikinci-donem-takvimi.svg" alt="İkinci dönem takvimi, 4 Ocak – 6 Haziran 2027" width="820">

## Amaç

Birinci dönemde çalışan bir prototip ortaya çıktı: asistan işlem önerir, stok yalnızca kullanıcının onayıyla değişir. Ölçümler ise geliştiricinin kendisiyle ve kurgu belgelerle yapıldı ([degerlendirme.md](degerlendirme.md), [belge-okuma.md](belge-okuma.md)). Ürün henüz gerçek bir depoda kullanılmadı.

İkinci dönemin amacı bu prototipi gerçek firmaların kullanabileceği, abonelikle sunulan bir ürüne dönüştürmektir. Dönem dört soruya cevap arayacak:

1. İrsaliye okuma gerçek belgelerde ne kadar doğru çalışıyor?
2. Gerçek depo çalışanları form ve asistanla işlemi ne kadar sürede ve ne kadar hatasız yapıyor?
3. Uygulama kullanıldığında sistemdeki stok ile raftaki stok birbirine yaklaşıyor mu?
4. Yeni bir firma, yardım almadan kayıt olup uygulamayı kullanmaya başlayabiliyor mu?

İlk hedef kullanıcı 1–3 depolu küçük toptancılardır. Bu seçim de bir varsayımdır ve Ocak ayındaki ziyaretlerde sınanacaktır.

## Yazılım hedefleri

| Alan | Hedef |
| --- | --- |
| Depo çalışanı | Mal girişi, çıkışı, taşıma ve sayım için asistana gerek duymayan hızlı formlar; art arda barkod okutma; tanınmayan barkodu ürüne bağlama |
| İrsaliye | Belgedeki miktar ile gelen miktarın farkını kaydetme; aynı belge ikinci kez girilirse uyarma |
| Yönetici | Ayrıntılı roller, işlem türüne göre onay kuralları, sayım listesi, Excel çıktısı |
| İşletim | Kesintisiz çalışan sunucu, canlıdan ayrı deneme ortamı, düzenli yedek ve geri dönüş denemesi, hata izleme |
| Test | Web ve mobil uygulamada ana akışların her sürümde otomatik denenmesi |
| Bağlantı | Tek bir muhasebe programıyla bağlantı ya da e-İrsaliye XML ve Excel ile aktarım |

Birinci dönemin temel kuralları değişmeyecek: asistan stok yazamaz, stok yalnızca onayla ve tek veritabanı işleminde değişir, kayıt silinmez, ters kayıtla düzeltilir. Fatura kesme, üretim, parti ve son kullanma tarihi takibi bu dönemin de dışındadır.

## Ödeme ve abonelik süreci

Ödeme altyapısı üç adımda bağlanacak. Böylece akış gerçek kullanıcıyla erken denenecek, gerçek para ise ürün kendini gösterdikten sonra alınacak.

| Adım | Tarih | Yapılacak iş |
| --- | --- | --- |
| 1. Temel | 1–21 Şubat | Paket, deneme süresi ve aylık kullanım kayıtları; sınırların sunucuda uygulanması |
| 2. Sahte ödeme | 22 Mart – 16 Nisan | Ödeme kuruluşunun (iyzico) deneme ortamına bağlanma, abonelik bildirimleri, paket seçme ekranı; pilot firmaların akışı test kartıyla denemesi |
| 3. Gerçek tahsilat | 19 Nisan – 16 Mayıs | Aşağıdaki şartların hepsi sağlanınca açılması |

Bir abonelik şu durumlardan geçecek: deneme, etkin, ödeme gecikti, salt okunur, kapandı. Ödeme gecikirse firmaya ek süre tanınacak. Süre dolunca veriler silinmeyecek, yalnızca yeni işlem yapılamayacak. Kart bilgisi ödeme kuruluşunun formuna girilecek, Ambarcı'nın sunucusuna gelmeyecek. Aynı ödeme bildirimi iki kez gelirse bir kez işlenecek. Ödeme kodu stok kodundan ayrı tutulacak.

Gerçek tahsilat şu şartların hepsi sağlanınca açılacak: pilotun geçiş şartını tutturması, şirketin kurulması, ödeme kuruluşunun başvuruyu onaylaması, sözleşme ve KVKK metinlerinin hukukçudan geçmesi, deneme ortamında başarısız ödeme, tekrarlanan bildirim, iptal ve paket değişikliği senaryolarının çalışması.

Sahte ödeme, akışın anlaşılıp anlaşılmadığını ölçer; firmanın para ödemeye razı olduğunu göstermez. Bu ikinci soru pilot sırasında ayrıca sorulacaktır.

## Gerçek kullanıcı testleri

Birinci dönemde ertelenen pilot kullanıcı denemesi ([#110](https://github.com/yunopo42/AmbarciApp/issues/110)) bu bölümdeki ikinci turun içindedir.

Testler üç turda yapılacak. Uygulamayı geliştiren kişi katılımcı olmayacak. Eşikler 1. turdan önce kesinleşecek, sonuç görüldükten sonra değiştirilmeyecek.

| Tur | Tarih | Katılımcı | Ne yapılacak |
| --- | --- | --- | --- |
| 1. Kullanılabilirlik | 12–17 Mart | 5 saha çalışanı (en az 3'ü gerçek depocu), 3 yönetici | Demo şirkette görevler, gözlem, anket |
| 2. Pilot | 22 Mart – 18 Nisan | 2 firmanın kullanıcıları | Gerçek işte kullanım; 5–16 Nisan'da süre deneyi (6 kişi) ve sahte ödeme (5 yönetici) |
| 3. Kurulum | 3–13 Mayıs | 3 yeni kişi | Yardımsız kayıt, ürün yükleme, ilk mal girişi |

**Görevler.** Saha çalışanı sekiz görev yapacak: tek kalem giriş, tek kalem çıkış, üç kalemli çıkış, depodan araca taşıma, irsaliye fotoğrafıyla giriş, tanınmayan barkodu ürüne bağlama, sayım ve yanlış işlemi geri alma. Yönetici beş görev yapacak: çalışan davet etme, bekleyen işlemi karara bağlama, bir malı kimin aldığını bulma, azalan ürünleri bulma ve Excel'den ürün alma. Sahte ödeme ayrı bir görevdir. Görevler hazır cümle olarak değil alan alan verilecek, çünkü hazır cümle asistana avantaj sağlar.

| Ölçü | Eşik |
| --- | --- |
| Yardımsız tamamlama | Giriş, çıkış ve sayımın her birinde 5 kişiden en az 4'ü; bütün saha görevlerinde 40 denemeden en az 32'si; yönetici görevlerinde 15 denemeden en az 12'si |
| Fark edilmeden onaylanan yanlış işlem | Hedef 0; iki ve üstü sonraki aşamaya geçişi durdurur |
| İşlem süresi (formla, onay dahil) | Medyan tek kalemde en çok 32 sn, üç kalemde en çok 68 sn |
| Sistem Kullanılabilirlik Ölçeği (SUS) | Ortalama en az 68 |
| Sahte ödeme | 5 yöneticiden en az 4'ü, 5 dakika içinde yardımsız |
| Pilotta kullanım | En az 1 firma, 2 hafta boyunca haftada en az 3 gün, hatırlatmadan |
| Raf ile sistem uyumu | Pilotun sonunda elle sayılan 30 üründen en az 27'si birebir |
| İrsaliye okuma | En az 50 gerçek belgede kalemlerin %95'i düzeltmesiz |

**Süre deneyinin tekrarı.** Birinci dönemde ([#163](https://github.com/yunopo42/AmbarciApp/issues/163)) aynı altı görev üç yolla yapıldı; medyan süre formda 19,6, yazarak 23,0, konuşarak 18,8 saniyeydi. Tek katılımcı geliştiriciydi. İkinci dönemde aynı görevler 6 saha çalışanıyla, yolların sırası kişiden kişiye değiştirilerek tekrarlanacak. Süre eşikleri, geliştiricinin formdaki süresinin (tek kalem 15,8 sn, üç kalem 34,2 sn) yaklaşık iki katıdır. Birinci dönemde form web sayfasıydı, ikinci dönemde mobil uygulamanın kendi formu ölçülecek; karşılaştırmada bu fark belirtilecektir.

**Sonuçların sınırı.** Bu sayıda katılımcı, sorunları bulmaya yeter ama genelleme yapmaya yetmez. Sonuçlar "5 kişiden 4'ü" biçiminde yazılacak, istatistiksel anlamlılık iddia edilmeyecek. Yarım kalan ve yanlış yapılan denemeler de raporlanacak.

**Onam ve kişisel veriler.** Veri toplamadan önce etik kurul izni gerekip gerekmediği danışmana sorulacak; gerekiyorsa izin alınmadan rapora girecek veri toplanmayacak. Katılımcıya aydınlatma metni ve onam formu ayrı ayrı verilecek; katılım gönüllü olacak, isteyen istediği an bırakabilecek. Çalışanın kararını işvereni etkilemesin diye daveti araştırmacı yapacak ve kişi bazlı sonuç firmayla paylaşılmayacak. Adlar yerine kod kullanılacak, ses ve yüz kaydı alınmayacak. Toplanan irsaliyelerde kişisel bilgiler kapatılacak.

**Veri toplama.** Süre ve hata bilgisi uygulamanın işlem kayıtlarından, takılma ve yorumlar gözlem formundan, memnuniyet anketten alınacak. Rapora yalnızca kodlu ve toplu sonuçlar girecek.

## Takvim ve geçiş şartları

| Dönem | Ana iş | Sonraki aşamaya geçiş şartı |
| --- | --- | --- |
| 4–31 Ocak | 5 depo ziyareti, gerçek irsaliye toplama, izin ve hukuk soruları | 2 firma pilotu kabul etti |
| 1–21 Şubat | İşletim altyapısı, roller ve onay kuralları, abonelik tabloları | Yedekten geri dönüş denendi, yetki testleri geçti |
| 22 Şubat – 21 Mart | Hızlı formlar, barkod, sade arayüz, 1. kullanıcı testi | Giriş, çıkış ve sayımın her birinde 5 kişiden en az 4'ü yardımsız başardı |
| 22 Mart – 18 Nisan | Pilot, irsaliye farkı, sayım listesi, sahte ödeme, süre deneyi | 1 firma 2 hafta kendiliğinden kullandı, stok kayıtlarında uyuşmazlık yok |
| 19 Nisan – 16 Mayıs | Kendi kendine kurulum, muhasebe aktarımı, gerçek tahsilat, 3. test | 3 yeni kişiden en az 2'si 30 dakikada yardımsız başladı |
| 17 Mayıs – 6 Haziran | Google Play yayını, son ölçümler, bitirme raporu; yeni özellik yok | 1 firma ödeme yaptı, 3 firma düzenli kullanıyor |

Bir aşamanın şartı sağlanmazsa yeni özelliğe geçilmeyecek, önce nedeni giderilecek. Takvim akademik takvime göre kaydırılabilir.

## Riskler

| Risk | Ne yapılacak |
| --- | --- |
| Pilot yapacak firma bulunamaması | Ziyaret sayısı artırılır; gerekirse hedef kullanıcı değiştirilir |
| Çalışanların uygulamayı kullanmayı bırakması | Formlar sadeleştirilir; asistan zorunlu tutulmaz |
| Gerçek irsaliyelerin eşiğin altında okunması | e-İrsaliye XML'i ana yol olur, fotoğraf yardımcı kalır |
| Etik kurul izninin gecikmesi | Yazılım işi sürer; kullanıcı testi izne kadar bekler |
| Şirketin kurulmasının ya da ödeme kuruluşu onayının gecikmesi | Şirket kurulmadan ücret alınmaz, pilot ücretsiz sürer; yalnızca onay gecikirse ilk ödeme havale ve faturayla alınır |
| Tek kişinin işi yetiştirememesi | Önce etiket basma, muhasebe bağlantısı ve yönetim ekranı ertelenir; yedek, onay kuralları ve kullanıcı testleri ertelenmez |
