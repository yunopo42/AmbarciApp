# Kullanım kılavuzu

Ambarcı'yı ilk kez kullanacak yönetici ve saha çalışanı için. Web paneli: [ambarci-app.vercel.app](https://ambarci-app.vercel.app). Mobil uygulama Android'de APK olarak kurulur.

API ücretsiz planda çalıştığı için 15 dakika kullanılmazsa uyur. İlk açılışta yaklaşık bir dakika beklemek gerekebilir.

## Bilmen gereken tek kural

**Onaylamadan stok değişmez.** Asistan, form ya da irsaliye yalnızca bir işlem hazırlar. İşlem kartında ürünü, miktarı, depoyu ve stoğun önce → sonra hâlini görürsün. **Onayla**'ya basınca stok değişir. Kartı onaylamadan önce oku: yanlış miktarı onaylarsan stoğa o miktar yazılır.

## Roller

| Yapılabilen | Yönetici | Çalışan |
| --- | :---: | :---: |
| Stok sorma, işlem hazırlama ve onaylama | Bütün depolar | Yetkili olduğu depolar |
| İşlemi geri alma | Her zaman | Kendi işlemi, 15 dakika içinde |
| Ürün, depo ve cari ekleme, düzenleme | ✓ | — |
| Üye davet etme, depo yetkisi verme | ✓ | — |

## Yönetici: ilk kurulum (web)

1. Panelde hesap aç ve giriş yap.
2. Şirketini kur, ilk depoyu ekle. Araç da bir depo olarak eklenir.
3. Ürünleri ekle:
    - Tek tek: **Ürünler** → **Yeni ürün**.
    - Toplu: **Ürünler** → **İçe aktar** → **Şablonu indir (.csv)**. Doldurduğun Excel ya da CSV dosyasını seç, önizlemedeki hataları düzelt, içe aktar. Bir dosyada en fazla 1.000 satır olur.
4. Başlangıç stokları içe aktarmadan sonra **Onay kuyruğu**'nda bekler. Onaylayınca stoğa girer.
5. **Ekip** ekranından davet kodu oluştur ve çalışana ilet. Çalışan katıldıktan sonra aynı ekrandan depo yetkisi ver; yetkisi olmayan çalışan işlem yapamaz.

## Yönetici: günlük işler (web)

| İş | Nerede |
| --- | --- |
| Genel durum, kritik stok, bugünkü hareketler | **Gösterge paneli** |
| Bekleyen işlemleri inceleme, onaylama, iptal etme | **Onay kuyruğu**. Birden çok işlem seçilip birlikte onaylanabilir |
| Giriş, çıkış, transfer, sayım, fire | **Stok durumu** → **Yeni stok işlemi** |
| Bir ürünün depolara göre stoğu ve hareketleri | **Ürünler** → ürüne tıkla |
| Onaylanmış işlemi geri alma | **Onay kuyruğu** → **Onaylanan** → işlemin ayrıntısı. Geri alma da onay ister |

## Saha çalışanı: telefon

**Giriş.** Hesabını web panelinde aç, telefonda giriş yap. Şirkete üye değilsen **Davet koduyla katıl**'a bas ve yöneticinin verdiği kodu yaz.

**Asistan.** Yazarak ya da **Konuşarak yaz** düğmesiyle isteğini söyle:

- "Merkez depoda NYM 3x2,5 kablo kaç metre var?"
- "Merkezden 2 koli topraklı priz çıkışı yap"
- "Merkez depodan Servis Aracı 1'e 5 topraklı priz aktar"
- "Merkezde 1 vavien anahtar kırık geldi, fire yaz"
- "Son çıkışı geri al"

Eksik bilgi varsa asistan sorar. İşlemi hazırlayınca bir kart açılır; kartı oku, doğruysa onayla. Miktarı değiştirmek için yazabilir ("3 koli olsun") ya da kartta **Düzenle**'ye basabilirsin. Sohbetten açılan öneri 30 dakika içinde onaylanmazsa süresi dolar; stok değişmez.

**Barkod.** **Tara** sekmesinde ürünün ya da kolinin barkodunu okut. Ürünün stoğu görünür; **Giriş**, **Çıkış** ve **Sayım** düğmeleri isteği asistanın mesaj kutusuna yazar.

**İrsaliye.**

1. Asistan ekranında **İrsaliye okut**'a bas, fotoğraf çek ya da galeriden seç.
2. Kalemleri belgeyle karşılaştır. "OKUNAMADI" yazan alanı kendin doldur, eşleşmeyen ürünü elle ara.
3. Tedarikçiyi ve malın girdiği depoyu seç, giriş önerisini aç.
4. Kartı kontrol et ve onayla.

**Stok ve İşlemler.** **Stok** sekmesinde ürün arar, kritik olanları süzersin. **İşlemler** sekmesinde bekleyen ve geçmiş işlemlerini görürsün.

**Bildirimler.** **Hesap** sekmesinden açılır. Kritik stoğa düşen ürünler yöneticiye, 10 dakikadır onay bekleyen öneri onu açan kişiye bildirilir.

## Kişisel veriler

Aydınlatma metni giriş yapmadan [ambarci-app.vercel.app/gizlilik](https://ambarci-app.vercel.app/gizlilik) adresinden okunur. Hesabını silmek için telefonda **Hesap** → **Hesabımı sil**. Adın kayıtlardan çıkar, stok hareketleri kalır; bu işlem geri alınamaz.

## Sorun giderme

| Belirti | Ne yapmalı |
| --- | --- |
| "Sunucuya ulaşılamadı" | API uyanıyordur; bir dakika bekleyip tekrar dene |
| Kart "stok yetmiyor" diyor | Stok sen kartı açtıktan sonra değişmiş olabilir. Miktarı ya da depoyu düzelt |
| Asistan günlük sınırın dolduğunu söylüyor | Asistan ertesi gün açılır. Stok işlemi web panelinden formla yapılabilir |
| Depo listede yok | Yöneticin **Ekip** ekranından o depo için yetki vermeli |
| Bildirim gelmiyor | Telefonun bildirim iznini ve **Hesap** sekmesindeki anahtarı kontrol et |
