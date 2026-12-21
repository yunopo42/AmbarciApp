# Ambarcı — 8. Hafta Raporu: Arayüz yenilemesi ve Android APK

| | |
| --- | --- |
| Öğrenci | Yunus Emre ATMAZ |
| Öğrenci no | 221450018 |
| Danışman | Ali Osman Çıbıkdiken |
| Ders | Senior Design Project |
| Hafta | 8. hafta (planda 10–16 Aralık; çalışma 7–17 Aralık 2026, prova 21 Aralık) |
| Proje | Ambarcı — Yapay Zekâ Destekli Saha Stok Asistanı |

## Proje bağlantıları

| | |
| --- | --- |
| GitHub deposu | [github.com/yunopo42/AmbarciApp](https://github.com/yunopo42/AmbarciApp) |
| 8. hafta sonu kod durumu (etiket) | [hafta-8](https://github.com/yunopo42/AmbarciApp/tree/hafta-8) |
| Commit geçmişi | [github.com/yunopo42/AmbarciApp/commits/main](https://github.com/yunopo42/AmbarciApp/commits/main) |
| 8. hafta issue'ları | [Hafta 8 milestone'u](https://github.com/yunopo42/AmbarciApp/milestone/8?closed=1) · [Pull requests](https://github.com/yunopo42/AmbarciApp/pulls?q=is%3Apr) |
| Web paneli (Vercel) | [ambarci-app.vercel.app](https://ambarci-app.vercel.app) |
| API sağlık kontrolü ve belgesi (Render) | [/v1/health](https://ambarci-api.onrender.com/v1/health) · [Swagger](https://ambarci-api.onrender.com/docs) |
| Tasarım değerleri ve ekran kuralları | [docs/tasarim.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/tasarim.md) |
| Android önizleme APK'sı | [docs/mobil-development-build.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/mobil-development-build.md), bölüm 5 |
| Gösterim senaryosu | [docs/gosterim-senaryosu.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/gosterim-senaryosu.md) |
| 9 haftalık plan | [docs/plan.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/plan.md) |
| Rapor ve belgeler (Drive) | [Proje klasörü](https://drive.google.com/drive/folders/1ON1zxHnz4k0fIdIXaCvwqlk0g4buD0_n?usp=sharing) |

API ücretsiz planda çalıştığı için 15 dakika istek almazsa uyur; ilk açılışta yaklaşık bir dakika beklemek gerekebilir. Bölüm 3'teki **Kod** bağlantıları `hafta-8` etiketini açar; kod sonraki haftalarda değişse de bu haftanın sonundaki hâli görünür.

## 1. Özet

Bu haftanın hedefi web panelini ve mobil uygulamayı 7 Aralık'ta onaylanan maketle yenilemek, stok ve ürün listelerine süzme ve sıralama eklemek ve bilgisayara bağlı olmadan açılan bir Android APK'sı almaktı. Bu işlerin hepsi bitti ve `main`'e birleşti: 18 issue, 18 PR. Birleşik `main` üzerinde tam veritabanı testi geçti. Gösterim provası 21 Aralık'ta canlı sistemde baştan sona yapıldı. Haftanın kapısı yoktu.

- **Web:** Kenar menüsü ve Ctrl K araması, gösterge paneli, onay kuyruğu, ürünler, işlem ayrıntısı, ekip ve davet, giriş, kayıt ve şirket kurulumu yeni tasarımla yazıldı. Stok durumu, depolar, cariler, ürün sayfası, yeni stok işlemi, içe aktarma ve gizlilik sayfası da aynı tarza geçti.
- **Mobil:** Alt sekme çubuğu geldi; Asistan, Stok, Tara, İşlemler, Hesap, giriş ve davet koduyla katılma ekranları yenilendi.
- **Süzme ve sıralama:** Ürünler ve stok listeleri kritik ve stokta olmayan ürünlere göre süzülüyor; ada, SKU'ya ve miktara göre sıralanıyor. İkisi de sunucuda, bütün liste üzerinde yapılıyor.
- **Android APK:** Önizleme APK'sı EAS'te üretildi. Telefonda Metro kapalıyken denendi; giriş, Stok, Tara, İşlemler, Hesap ve asistan çalıştı.
- **Testler:** CI'da API 277/277 (7. haftada 267), API istemcisi 89/89 (7. haftada 67). Gerçek veritabanında veritabanı paketi 54/54, API 170/170.

Yenileme stok yazan koda ve veritabanı şemasına dokunmadı. Ekranların istediği yeni bilgiler (stok değeri, bugünkü hareket sayısı, asistan kullanımı, ürünün depo stok toplamı, işlem geçmişi, geçerli davet kodları) yalnızca okuma yapan uçlarla geldi. Stok yine yalnızca işlem kartındaki ya da onay kuyruğundaki **Onayla** ile değişiyor.

**Plan:** Arayüz yenilemesi 14 Aralık'ta ayrı bir hafta oldu ve plan bir hafta uzadı (#142). 21 Aralık'ta 9. haftanın bitişi ve final demo 23 Aralık Çarşamba'ya alındı ([plan.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/plan.md), Plan değişikliği 21 Aralık).

## 2. Bu hafta yapılanlar

| İş | Durum | Not |
| --- | --- | --- |
| Tasarım değerleri | Tamamlandı | [#122](https://github.com/yunopo42/AmbarciApp/issues/122), [PR #123](https://github.com/yunopo42/AmbarciApp/pull/123) |
| Gösterge paneli ve ürün listesi için okuma uçları | Tamamlandı | [#124](https://github.com/yunopo42/AmbarciApp/issues/124), [PR #125](https://github.com/yunopo42/AmbarciApp/pull/125); şema değişmedi |
| Web: kenar menüsü, şirket seçici ve Ctrl K araması | Tamamlandı | [#126](https://github.com/yunopo42/AmbarciApp/issues/126), [PR #127](https://github.com/yunopo42/AmbarciApp/pull/127) |
| Web: gösterge paneli | Tamamlandı | [#128](https://github.com/yunopo42/AmbarciApp/issues/128), [PR #129](https://github.com/yunopo42/AmbarciApp/pull/129) |
| Web: onay kuyruğu | Tamamlandı | [#130](https://github.com/yunopo42/AmbarciApp/issues/130), [PR #131](https://github.com/yunopo42/AmbarciApp/pull/131) |
| Web: ürünler ve ürün paneli | Tamamlandı | [#132](https://github.com/yunopo42/AmbarciApp/issues/132), [PR #133](https://github.com/yunopo42/AmbarciApp/pull/133); kritik stok kuralında bir tutarsızlık da düzeltildi |
| Mobil: alt sekme çubuğu | Tamamlandı | [#134](https://github.com/yunopo42/AmbarciApp/issues/134), [PR #135](https://github.com/yunopo42/AmbarciApp/pull/135) |
| Mobil: Asistan | Tamamlandı | [#136](https://github.com/yunopo42/AmbarciApp/issues/136), [PR #137](https://github.com/yunopo42/AmbarciApp/pull/137) |
| Mobil: Stok ve Tara | Tamamlandı | [#138](https://github.com/yunopo42/AmbarciApp/issues/138), [PR #139](https://github.com/yunopo42/AmbarciApp/pull/139) |
| Mobil: İşlemler | Tamamlandı | [#140](https://github.com/yunopo42/AmbarciApp/issues/140), [PR #141](https://github.com/yunopo42/AmbarciApp/pull/141) |
| Plan değişikliği: arayüz haftası | Tamamlandı | [#142](https://github.com/yunopo42/AmbarciApp/issues/142), [PR #144](https://github.com/yunopo42/AmbarciApp/pull/144) |
| Ürünler ve stok durumunda süzme ve sıralama (API ve web) | Tamamlandı | [#143](https://github.com/yunopo42/AmbarciApp/issues/143), [PR #145](https://github.com/yunopo42/AmbarciApp/pull/145) |
| Mobil Stok: süzme ve sıralama | Tamamlandı | [#146](https://github.com/yunopo42/AmbarciApp/issues/146), [PR #147](https://github.com/yunopo42/AmbarciApp/pull/147) |
| Mobil: Hesap, bildirim anahtarı, davet koduyla katılma | Tamamlandı | [#148](https://github.com/yunopo42/AmbarciApp/issues/148), [PR #149](https://github.com/yunopo42/AmbarciApp/pull/149) |
| Web: işlem ayrıntısı ve işlem geçmişi | Tamamlandı | [#150](https://github.com/yunopo42/AmbarciApp/issues/150), [PR #151](https://github.com/yunopo42/AmbarciApp/pull/151) |
| Web: ekip ve davet; giriş, kayıt ve şirket kurulumu | Tamamlandı | [#152](https://github.com/yunopo42/AmbarciApp/issues/152), [PR #153](https://github.com/yunopo42/AmbarciApp/pull/153) |
| Web: kalan sayfalar; mobil: giriş ve davetle katılma | Tamamlandı | [#154](https://github.com/yunopo42/AmbarciApp/issues/154), [PR #155](https://github.com/yunopo42/AmbarciApp/pull/155) |
| Bilgisayara bağlı olmadan açılan Android APK'sı | Tamamlandı (9. haftadan öne alındı) | [#156](https://github.com/yunopo42/AmbarciApp/issues/156), [PR #157](https://github.com/yunopo42/AmbarciApp/pull/157) |
| Birleşik `main` üzerinde tam veritabanı testi | Tamamlandı | 16 Aralık; bölüm 4.1 |
| Gösterim provası | Tamamlandı | 21 Aralık; bölüm 3.6 |
| Plan değişikliği: 9. hafta 23 Aralık'a | Tamamlandı | [#158](https://github.com/yunopo42/AmbarciApp/issues/158) |
| Belge okuma kıyası | 9. haftada | [#112](https://github.com/yunopo42/AmbarciApp/issues/112); 14 Aralık'ta 9. haftaya alındı |
| Bu rapor | Tamamlandı | [#158](https://github.com/yunopo42/AmbarciApp/issues/158) |

## 3. Teknik açıklama

Yenilemenin bütün ekranları aynı tasarım değerlerinden beslendi. Ekranların istediği yeni bilgiler yalnızca okuma uçlarıyla geldi. Stoğun değiştiği nokta aynı kaldı:

```text
Tasarım değerleri (docs/tasarim.md)
  ├─ web:   apps/web/app/globals.css   ─► kenar menüsü, gösterge paneli, onay kuyruğu, ürünler, …
  └─ mobil: apps/mobile/src/theme.ts   ─► Asistan, Stok, Tara, İşlemler, Hesap, giriş

Yeni ekranların okuduğu bilgiler (yalnızca okuma uçları)
  GET /v1/stock/summary               stok değeri, bugünkü hareket sayısı
  GET /v1/assistant/usage             bugünkü asistan harcaması (kullanıcı ve şirket)
  GET /v1/products                    + depo stok toplamı, kritik durumu, süzme ve sıralama
  GET /v1/operations/{id}/history     işlemin adımları ve yazılmış hareketleri
  GET /v1/invitations                 geçerli davet kodları

İşlem kartı (telefon) / onay kuyruğu (web) ─► Onayla ─► POST /v1/operations/{id}/confirm
                                                        (stok yalnızca burada değişir)
```

Her ekran ayrı bir issue ve PR oldu. Sorun çıksaydı yalnızca o adımın birleştirmesi `git revert` ile geri alınacaktı; dönüş noktası `hafta-7` etiketiydi. Bu hafta geri alınan adım olmadı.

### 3.1 Tasarım değerleri (#122)

**Ne yapıldı:** Claude ile hazırlanan 11 ekranlık tıklanabilir maket, `docs/tasarim.md`'ye kaynak olarak eklendi. Mobilde Asistan, Stok, Tara, İşlemler ve Hesap, web'de gösterge paneli, onay kuyruğu, ürünler, işlem ayrıntısı, ekip ve davet, kayıt ve şirket kurulumu bu maketten geldi. Maket yalnızca görsel referans; ürettiği kod kullanılmadı. Maketteki ölçüler belgedeki en yakın değere yuvarlandı, ölçek dışı yeni değer eklenmedi. İki yeni renk (`primary-border`, `primary-on-dark`) ve dokuz bileşen kuralı yazıldı. Bunlar kenar menüsü, sekme çubuğu, gösterge kartı, yan panel, bildirim şeridi, boş durum, bölümlü seçim, seçenek kartı ve kısayol etiketi.

**Neden önemli:**

- **Tek kaynak.** Web renklerini `globals.css`'ten, mobil `theme.ts`'ten alıyor; ikisi de bu belgeyle aynı. Ekranlar sonradan yazıldıkça aynı değerler kullanıldı. Maketten bilinçli sapmalar ve gerekçeleri belgede tablo olarak duruyor.
- **Okunurluk.** Durum metinlerinin tonları kendi zeminlerinde WCAG AA'nın küçük metin için istediği 4,5:1 karşıtlığı sağlamıyordu. Tonlar koyulaştırıldı:

| Durum | Eski ton | Yeni ton |
| --- | ---: | ---: |
| Onay bekliyor | 2,9:1 | 6,4:1 |
| Uygulandı | 3,6:1 | 5,2:1 |
| Kritik | 4,4:1 | 5,9:1 |

**Ne öğrenildi:** Maket, mimariyle çelişen ögeler de öneriyordu. Gösterge panelinde satır içi "Onayla" ve onay kuyruğunda "Reddedilen" sekmesi bunlara örnek. Onay, kalemler ve stok değişimi görülmeden verilmemeli; sistemde ayrı bir "reddedildi" durumu da yok, işlem iptal ediliyor. Bu ögeler uygulanmadı ve gerekçeleri belgeye yazıldı.

**Kod:** [docs/tasarim.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/docs/tasarim.md) · [globals.css](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/web/app/globals.css) · [theme.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/mobile/src/theme.ts)

### 3.2 Okuma uçları: özet, stok toplamı, süzme ve sıralama (#124, #132, #143)

**Ne yapıldı:**

- `GET /v1/stock/summary`: stok değeri ve bugünkü hareket sayısı.
- `GET /v1/assistant/usage`: kullanıcının ve şirketin bugünkü asistan harcaması, günlük sınırlarıyla.
- `GET /v1/products`: her ürüne görünen depolardaki stok toplamı (`stockTotal`) ve kritik durumu (`belowMinimum`) eklendi.
- `GET /v1/products` ve `GET /v1/warehouses/{id}/stock`: stok süzgeci (`all`, `critical`, `out`), sıralama (ad, SKU, stok) ve yön.

**Neden önemli:**

- **Ondalık kuralı.** Toplamlar ve karşılaştırmalar SQL'de `NUMERIC` ile yapılıyor; miktar JavaScript sayısına çevrilmiyor (mimari değişmez 4). Gösterge panelindeki kritik stok çubuğunun oranı bile API istemcisinde tam sayıyla hesaplanıyor.
- **Yetki.** Çalışan yalnızca yetkili olduğu depoları görüyor. Ürün listesindeki toplam da yalnızca bu depoların toplamı; başlıkta "Yetkili depolar" yazıyor. Her sorgu `organization_id` ile süzülüyor.
- **Süzme sunucuda.** Liste sayfalı. Süzme tarayıcıda yapılsaydı yalnızca açık sayfadaki ürünleri süzerdi; kritik ürünlerin bir kısmı başka sayfada kalıp görünmezdi.

**Ne öğrenildi:** "Kritik" iki yerde farklı tanımlanmıştı. Depo bazlı stok uçları, ürünün hiç girmediği depoyu da (stok satırı yok, 0 görünüyor) kritik sayıyordu. Ürün listesi ve kritik stok listesi ise yalnızca stok satırı olan aktif depoyu sayıyordu. Örneğin kablo kanalı listede kritik değildi, ürün panelinde iki depoda "Kritik" görünüyordu. İki uç aynı kurala eşitlendi ve gerçek veritabanı testi eklendi. Kural: stok satırı olan aktif bir depoda miktar eşiğin altındaysa ürün kritik. Kritik sayılmayan sıfır stok web'de "Stok yok" olarak görünüyor.

**Kod:** [stock.controller.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/api/src/modules/stock/stock.controller.ts) · [usage.controller.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/api/src/modules/assistant/usage.controller.ts) · [catalog.repository.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/api/src/modules/catalog/catalog.repository.ts) · [catalog.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/packages/shared/src/catalog.ts) (süzgeç şeması)

### 3.3 Web paneli (#126, #128, #130, #132, #150, #152, #154)

**Ne yapıldı:**

- **Kabuk:** Gruplu kenar menüsü, şirket kartı ve seçici, hesap menüsü, dar ekranda açılır menü. Ctrl K ile sayfa, ürün ve cari araması.
- **Gösterge paneli:** onay bekleyen, kritik stok, bugünkü hareket ve stok değeri kartları; onay bekleyen işlemler, son hareketler, çubuklu kritik stok listesi ve bugünkü asistan kullanımı.
- **Onay kuyruğu:** solda işlem listesi, sağda seçilen işlemin kalemleri, stoğun önce → sonra hâli, **Onayla** ve **İptal et**. Bekleyen, onaylanan ve iptal edilen sekmeleri.
- **Ürünler:** satırda depo stok toplamı ve kritik rozeti; satıra tıklayınca sağdan açılan ürün paneli (depolara göre stok, birimler ve barkodlar, alternatif adlar, eşik).
- **İşlem ayrıntısı:** özet, kalemler ya da yazılmış stok hareketleri, onay ya da geri alma ve işlemin geçmişi. Geri alınmış işlem ile ters kaydı birbirine bağlantı veriyor.
- **Ekip ve davet:** üyeler tablosu, depo yetkisi penceresi, iki adımlı davet ve geçerli kodların listesi.
- **Giriş, kayıt ve kurulum:** ortak iki panelli düzen. `/onboarding` sayfasında şirket kurma ya da davet koduyla katılma, ardından ilk depo.
- **Kalan sayfalar:** stok durumu, depolar, cariler, ürün sayfası ve hareket geçmişi, yeni stok işlemi, içe aktarma, gizlilik ve yetki kapısı aynı tarza geçti. Konum satırı, bilgi şeridi, aktif kutusu ve ürün parçaları ortak bileşen oldu.

**Neden önemli:**

- **Onay yolu değişmedi.** Onay kuyruğundaki panel, işlem özeti sayfasıyla aynı parçaları ve aynı onay kancasını kullanıyor. Onay anahtarı (`Idempotency-Key`) ve toplu onay aynı kaldı.
- **Bir SaaS ürünü gibi kullanım.** Yeni bir şirketin yöneticisi kayıttan ilk depoya kadar tek akışta ilerliyor. Kayıt ve e-posta doğrulama, 15 Aralık'ta canlı sistemde gerçek bir hesapla tamamlandı. Ekibini davet kodlarıyla kuruyor, kimin hangi depoyu gördüğünü tek pencereden veriyor.
- **Asistan paneliyle birlikte çalışma.** Web'de asistan sağda yan panel olarak açılıyor ve sayfa alanını daraltıyor. Ekranlar bu yüzden pencere genişliğine değil, sayfa alanının genişliğine göre düzen değiştiriyor (Tailwind kapsayıcı sorguları, `@container`). İkincil kolonlar alan daralınca gizleniyor.

**Ne öğrenildi:**

- Aynı sekmede çıkış yapıp başka bir hesapla girince, önceki hesabın şirketi ve rolü kısa bir süre görünebiliyordu. Neden: sorgu önbelleği (TanStack Query) hesap değişince temizlenmiyordu. Artık girişte temizleniyor (#152).
- Dar ekranda tablolar bütün sayfayı yatay kaydırıyordu. Tablo kutusu kendi içinde kayacak biçimde düzenlendi; sayfalar 375 px'te yatay taşmıyor.

**Kod:** [app-shell.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/web/components/app-shell.tsx) · [command-search.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/web/components/command-search.tsx) · [dashboard.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/web/components/dashboard.tsx) · [approval-queue.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/web/components/approval-queue.tsx) · [product-list.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/web/components/product-list.tsx) · [operation-detail.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/web/components/operation-detail.tsx) · [members-manager.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/web/components/members-manager.tsx) · [onboarding.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/web/components/onboarding.tsx)

### 3.4 Mobil uygulama (#134, #136, #138, #140, #146, #148, #154)

**Ne yapıldı:**

- **Sekme çubuğu:** Asistan, Stok, Tara, İşlemler, Hesap.
- **Asistan:** başlıkta şirket ve rol; asistanın cevabı balonsuz. İşlem kartında tür ikonu, kalem kutusu ve yan yana **Düzenle** ile **Onayla** var. Mesaj kutusunda irsaliye, mikrofon ve Gönder düğmeleri, üstünde öneri çipleri. Düzenle'ye basınca hangi önerinin düzenlendiğini gösteren bir şerit çıkıyor.
- **Stok:** depo seçimi, barkod düğmeli arama, Tümü / Kritik / Stokta yok süzgeçleri ve sıralama; web'deki stok durumuyla aynı uç.
- **Tara:** barkod okutma ayrı sekmeye taşındı. Bulunan ürünün depolardaki stoğu ve Giriş, Çıkış, Sayım düğmeleri çıkıyor; düğmeler işlemi asistanın mesaj kutusuna yazıyor.
- **İşlemler:** onay bekleyen işlemler sekmede onaylanıyor ya da iptal ediliyor; bekleyen sayısı rozetle görünüyor. Geçmiş'te sonuçlanan işlemler süzülüyor, işlem oradan geri alınıyor.
- **Hesap:** şirket, rol ve yetkili depolar, bildirim anahtarı, gizlilik ve hesap silme. Davet koduyla katılma ayrı ekran oldu.
- **Giriş:** etiketler alanın üstünde, şifreyi göster/gizle, klavye alanları kapatmıyor. Hesabın web panelinden açıldığını anlatan kart ve kayıt sayfası bağlantısı eklendi.

**Neden önemli:**

- **Saha çalışanının ana ekranı.** Çalışan işini sekmelerle bölmeden yapıyor: konuşarak öneri açıyor, Tara'dan ürün buluyor, İşlemler'den onaylıyor. Onay yine yalnızca kartın onay ucundan geçiyor.
- **Yeni build gerekmedi.** Sekme ikonları web'deki lucide ikonlarından üretilen PNG'ler. Yeni bir yerel paket eklenmedi, telefona yeni uygulama kurmak gerekmedi. Değişiklikler yalnızca JavaScript olarak geldi.
- **Ondalık kuralı mobilde de.** Tara'daki "1 koli = 50 adet" karşılığı `BigInt` ile hesaplanıyor; miktar JavaScript sayısına çevrilmiyor.

**Ne öğrenildi:**

- Çıkışta telefonun bildirim kaydı API'den siliniyor. Sunucu uykudaysa bu istek bir dakikaya yakın sürüyor, çıkış da onunla bekliyordu. Artık en fazla 5 saniye bekleniyor.
- Şirket listesi yenilenemediğinde bütün sekmeler hata ekranına dönüyordu. Artık eldeki liste kalıyor.

**Kod:** [_layout.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/mobile/src/app/%28tabs%29/_layout.tsx) (sekmeler) · [index.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/mobile/src/app/%28tabs%29/index.tsx) (Asistan) · [stock.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/mobile/src/app/%28tabs%29/stock.tsx) · [scan.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/mobile/src/app/%28tabs%29/scan.tsx) · [operations.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/mobile/src/app/%28tabs%29/operations.tsx) · [account.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/mobile/src/app/%28tabs%29/account.tsx) · [login.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/mobile/src/app/login.tsx)

### 3.5 Bilgisayara bağlı olmadan açılan Android APK'sı (#156)

**Ne yapıldı:** EAS'te `preview` profili oluşturuldu: iç dağıtım, APK, EAS'in `preview` ortamı. Uygulama ayarları (Supabase adresi ve herkese açık anahtarı, API adresi) bu ortama `eas env:set` ile girildi. Değerler ekrana ya da depoya yazılmadı. Claude ve veritabanı anahtarları bu ortama girmiyor (mimari değişmez 12). Build `e29e76ba` başarılı oldu, APK telefona kuruldu.

**Neden önemli:**

- **Gösterim bilgisayarsız.** Development build JavaScript'i bilgisayardaki Metro'dan alıyordu; bilgisayar kapanınca uygulama açılmıyordu. Önizleme APK'sı JavaScript'i içinde taşıyor ve doğrudan Render'daki API'ye bağlanıyor.
- **Eksik ayarla APK üretilmiyor.** `EXPO_PUBLIC_` değerleri derleme anında uygulamanın içine gömülüyor. Biri eksik olsaydı APK kurulur ama açılışta kapanırdı; API adresi `http://` olsaydı Android'in sürüm derlemesi isteği engellerdi. `app.config.js` bu durumlarda derlemeyi Türkçe bir mesajla daha ilk adımda durduruyor. Kontrol yalnızca EAS sunucusunda ve development dışındaki profillerde çalışıyor; yerel geliştirme etkilenmiyor.
- **Paket adı aynı.** Ayrı bir paket adı, Firebase'de ikinci bir Android uygulaması ve ikinci bir ayar dosyası isterdi. Bunun bedeli, telefonda aynı anda yalnızca birinin kurulu olabilmesi. Metro ile geliştirmeye dönmek için development APK'sı yeniden kuruluyor.

**Ne öğrenildi:** İlk build "Bundle JavaScript" adımında "`@ambarci/api-client` çözülemedi" diye durdu. Mobil uygulama ortak paketleri (`@ambarci/shared`, `@ambarci/api-client`) derlenmiş `dist/` klasöründen okuyor ve bu klasör depoya girmiyor. Development build'de JavaScript'i bilgisayardaki Metro paketlediği için sorun hiç görünmemişti. Hata, sunucunun çalıştırdığı komutla yerelde aynen üretildi; `dist/` silinince aynı hata çıktı. Sonra EAS'in kurulumdan sonra kendiliğinden çalıştırdığı `eas-build-post-install` betiği eklendi; betik iki paketi derliyor. Aynı komut yerelde paketi üretti (1625 modül), ikinci build de başarılı oldu.

**Kod:** [eas.json](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/mobile/eas.json) · [app.config.js](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/mobile/app.config.js) (derleme kontrolü) · [package.json](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/apps/mobile/package.json) (`eas-build-post-install`) · [mobil-development-build.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-8/docs/mobil-development-build.md)

### 3.6 Tam veritabanı testi ve gösterim provası

**Tam veritabanı testi (16 Aralık):** Bütün yenileme `main`'e birleştikten sonra (`0728ccc`) gerçek Supabase veritabanında tam test koşusu yapıldı. Veritabanı paketinde 54/54, API'de 170/170 test geçti. Koşudan sonra veritabanında test verisi kalmadı. Koşu, canlı API uyurken ve yerel API kapalıyken yapıldı. 7. haftada açık kalan bir API'nin bildirim worker'ı testlerin olaylarını almış ve 10 test kalmıştı; bu koşuda öyle bir sorun çıkmadı.

**Gösterim provası (21 Aralık):** Final demo için on adımlık bir akış yazıldı ([gosterim-senaryosu.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/gosterim-senaryosu.md)). Akış canlı sistemde ve demo şirketinde ilerliyor: web paneli, önizleme APK'sı, Render'daki API, Supabase. Sohbetten çıkış önerisi, onay, kritik stok bildirimi ve sohbetten geri alma gösteriliyor. Barkod, irsaliye okuma, onay kuyruğu ve gizlilik metni de akışta. Akış stoğu başladığı yerde bırakıyor.

**Sonuç:** Akış canlı sistemde baştan sona yürütüldü; takılan adım olmadı. Aşağıdaki süre, maliyet ve stok bilgileri veritabanındaki ve sunucu günlüğündeki kayıtlardan alındı:

| Adım | Saat | Sonuç |
| --- | :---: | --- |
| Sohbetten çıkış önerisi (Haiku 5.5, `chat-v4`) | 20:07 | Ostim Depo, 2 adet C16 sigorta. Üç model çağrısı, toplam 13,2 sn (ilk çağrı 9,7 sn); 0,0017 $ |
| Kartta onay | 20:12 | Stok 24 → 22 |
| Kritik stok bildirimi | 20:12 | Onaydan yaklaşık 1 saniye sonra Expo push servisi bildirimi kabul etti |
| Sohbetten geri alma ve onayı | 20:15 | Üç model çağrısı, toplam 4,2 sn; 0,0019 $. Ters kayıt onaylandı, stok yine 24 |
| Barkod | 20:19 | Koli barkodu bulundu: 1 koli = 50 adet |
| İrsaliye okuma (Sonnet 5.5) | 20:22 | 6 kalemin 6'sı katalogla eşleşti; 4,2 sn, 0,0167 $. Giriş önerisi 20:24'te açıldı |
| Onay kuyruğunda iptal | 20:27 | Öneri iptal edildi, Merkez Depo'nun stoğu değişmedi |

Provanın toplam model maliyeti 0,020 dolar. Prova bir görünüm hatası da gösterdi: işlem kartındaki **Düzenle** düğmesinin yazısı telefonda iki satıra bölünüyor ("Düzenl / e"). Bölüm 6'da açık madde olarak duruyor.

## 4. Görseller

### 4.1 Test sonuçları

| Test | Ortam | Sonuç |
| --- | --- | --- |
| API testleri: kurallar, şemalar, ajan döngüsü ve araçlar (sahte model), belge okuma, bildirim, hesap silme, prompt sürümleri, değerlendirme kümesi | CI, veritabanı olmadan | 277 / 277 geçti (7. haftada 267) |
| API istemcisi testleri: kart görünümü, onay kuyruğu süresi, göreli zaman, yüzde hesabı, irsaliye inceleme kuralları, barkod eşleştirme, toplu onay, SSE okuyucu | CI | 89 / 89 geçti (7. haftada 67) |
| Veritabanı paketi: satır düzeyi güvenlik (RLS) ve demo verisi | Gerçek Supabase veritabanı (`pnpm db:test`) | 54 / 54 geçti |
| API'nin veritabanı testleri: stok uygulama, onay, eşzamanlı çıkış, geri alma, asistan araçları, bildirim, hesap silme, özet uçları, süzme ve sıralama, işlem geçmişi, davet listesi | Gerçek Supabase veritabanı (`pnpm db:test`) | 170 / 170 geçti |

*CI testleri 17 Aralık 2026'da, haftanın bütün işlerinin birleşik hâlinde (`main`, `68d8d4c`) çalıştı. Veritabanı testleri 16 Aralık'ta `0728ccc` üzerinde koştu; sonraki tek değişiklik (#156) mobil yapılandırma ve belge. Bu testler gerçek model çağırmıyor.*

### 4.2 Web paneli

Görüntüler 21 Aralık'taki provadan, canlı sistemden ve demo şirketinden (ABC Elektrik). E-posta adresleri gri bantla kapatıldı.

<p><img src="hafta-08/web-gosterge-paneli.png" alt="Web: gösterge paneli" width="640"></p>

*Gösterge paneli, provadan önce. Üstte dört kart: onay bekleyen, kritik stok (depo bazında 8 kayıt), bugünkü hareket ve hareketli ortalama maliyetle stok değeri. Altta onay bekleyen işlemler ve son hareketler, sağda eşiğe göre çubuklu kritik stok listesi. Solda gruplu kenar menüsü ve Ctrl K araması.*

<p><img src="hafta-08/web-urun-paneli.png" alt="Web: ürün paneli" width="640"></p>

*Ürünler ekranında satıra tıklayınca açılan ürün paneli. Toplam 127 adet eşiğin (50) üstünde, ama Servis Aracı 1'deki 10 adet eşiğin altında olduğu için o satır "Kritik". Ürünün hiç girmediği Ostim Depo 0 adet görünüyor ve kritik sayılmıyor (bölüm 3.2).*

<p><img src="hafta-08/web-islem-ayrintisi.png" alt="Web: işlem ayrıntısı" width="640"></p>

*İşlem ayrıntısı: provada sohbetten açılıp telefonda onaylanan sigorta çıkışı. Kaynak "Sohbet"; stok hareketinde değişim, birim maliyet ve sonraki stok; sağda geri alma ve denetim kaydından okunan geçmiş.*

<p><img src="hafta-08/web-onay-kuyrugu.png" alt="Web: onay kuyruğu" width="640"></p>

*Onay kuyruğu: telefonda okutulan irsaliyeden gelen 6 kalemlik giriş önerisi. Solda liste, sağda kalemler ve stoğun önce → sonra hâli. Belgedeki birimler korunuyor ("2 makara = 200 metre", "1 koli = 50 adet"). Bu öneri provada iptal edildi.*

<p><img src="hafta-08/web-gizlilik.png" alt="Web: gizlilik ve KVKK metni" width="640"></p>

*Gizlilik ve KVKK aydınlatma metni, yeni tasarımla. Giriş yapmadan açılıyor.*

### 4.3 Mobil uygulama (önizleme APK'sı)

<p><img src="hafta-08/mobil-cikis-onerisi.png" alt="Mobil: sohbetten çıkış önerisi" width="190"> <img src="hafta-08/mobil-cikis-uygulandi.jpg" alt="Mobil: onaylanan çıkış" width="190"> <img src="hafta-08/mobil-ters-kayit-onerisi.jpg" alt="Mobil: ters kayıt önerisi" width="190"></p>

*Soldan: "Ostim Depodan 2 tane C 16 Sigorta çıkışı yap" mesajına gelen öneri kartı, stok 24 → 22; İşlemler sekmesinde bekleyen rozeti. Ortada aynı kart onaydan sonra: "Uygulandı", "Stoğa işlendi". Sağda sohbetten geri alma: ters kayıt önerisi, stok 22 → 24. Soldaki kartta "Düzenle" yazısının bölündüğü görülüyor (bölüm 6).*

<p><img src="hafta-08/mobil-tara.jpg" alt="Mobil: Tara sekmesi" width="190"> <img src="hafta-08/mobil-irsaliye-inceleme.jpg" alt="Mobil: irsaliye inceleme" width="190"> <img src="hafta-08/mobil-irsaliye-onerisi.jpg" alt="Mobil: irsaliyeden giriş önerisi" width="190"></p>

*Soldan: Tara sekmesinde koli barkodu okutuldu; depolardaki stok adet ve koli olarak yazıyor. Ortada deneme irsaliyesinin incelemesi: belge no, tarih ve tedarikçi belgeden okundu, 6 kalemin 6'sı eşleşti. Sağda açılan giriş önerisi; "1.250" binlik ayırıcıyla 1250 metre olarak okundu. İrsaliyedeki firma bilgileri uydurma.*

### 4.4 Bu hafta eklenen ve değişen API uçları

| Uç nokta | Ne yapar |
| --- | --- |
| `GET /v1/stock/summary` | Yeni: stok değeri ve bugünkü hareket sayısı |
| `GET /v1/assistant/usage` | Yeni: kullanıcının ve şirketin bugünkü asistan harcaması ve günlük sınırlar |
| `GET /v1/operations/{id}/history` | Yeni: işlemin adımları (denetim kaydından) ve yazılmış hareketleri, maliyet tutarıyla |
| `GET /v1/invitations` | Yeni: kullanılmamış ve süresi dolmamış davet kodları; yalnızca yönetici |
| `GET /v1/products` | Ürüne görünen depolardaki stok toplamı ve kritik durumu; stok süzgeci ve sıralama |
| `GET /v1/warehouses/{id}/stock` | Stok süzgeci ve sıralama; kritik kuralı ürün listesiyle aynı |
| `GET /v1/products/{id}/stock` | Kritik kuralı ürün listesiyle aynı |

*Hepsi salt okunur. Veritabanı şeması ve stok yazan uçlar değişmedi. Tam liste: [Swagger](https://ambarci-api.onrender.com/docs).*

## 5. Tamamlanan görevler

- [x] Tasarım değerleri — [#122](https://github.com/yunopo42/AmbarciApp/issues/122), [68cb016](https://github.com/yunopo42/AmbarciApp/commit/68cb016)
- [x] Gösterge paneli ve ürün listesi için okuma uçları — [#124](https://github.com/yunopo42/AmbarciApp/issues/124), [ba33576](https://github.com/yunopo42/AmbarciApp/commit/ba33576)
- [x] Web: kenar menüsü, şirket seçici ve Ctrl K araması — [#126](https://github.com/yunopo42/AmbarciApp/issues/126), [1304468](https://github.com/yunopo42/AmbarciApp/commit/1304468)
- [x] Web: gösterge paneli — [#128](https://github.com/yunopo42/AmbarciApp/issues/128), [38a1d48](https://github.com/yunopo42/AmbarciApp/commit/38a1d48)
- [x] Web: onay kuyruğu — [#130](https://github.com/yunopo42/AmbarciApp/issues/130), [a1fe312](https://github.com/yunopo42/AmbarciApp/commit/a1fe312)
- [x] Web: ürünler ve ürün paneli; depo bazlı kritik kuralı — [#132](https://github.com/yunopo42/AmbarciApp/issues/132), [0541f2a](https://github.com/yunopo42/AmbarciApp/commit/0541f2a), [26b9da0](https://github.com/yunopo42/AmbarciApp/commit/26b9da0)
- [x] Mobil: alt sekme çubuğu — [#134](https://github.com/yunopo42/AmbarciApp/issues/134), [05a0200](https://github.com/yunopo42/AmbarciApp/commit/05a0200)
- [x] Mobil: Asistan — [#136](https://github.com/yunopo42/AmbarciApp/issues/136), [67e386f](https://github.com/yunopo42/AmbarciApp/commit/67e386f)
- [x] Mobil: Stok ve Tara — [#138](https://github.com/yunopo42/AmbarciApp/issues/138), [be33809](https://github.com/yunopo42/AmbarciApp/commit/be33809)
- [x] Mobil: İşlemler — [#140](https://github.com/yunopo42/AmbarciApp/issues/140), [925c33a](https://github.com/yunopo42/AmbarciApp/commit/925c33a)
- [x] Plan değişikliği: arayüz haftası — [#142](https://github.com/yunopo42/AmbarciApp/issues/142), [3aa97e8](https://github.com/yunopo42/AmbarciApp/commit/3aa97e8)
- [x] Ürünler ve stok durumunda süzme ve sıralama — [#143](https://github.com/yunopo42/AmbarciApp/issues/143), [6a1296b](https://github.com/yunopo42/AmbarciApp/commit/6a1296b)
- [x] Mobil Stok: süzme ve sıralama — [#146](https://github.com/yunopo42/AmbarciApp/issues/146), [4364f4a](https://github.com/yunopo42/AmbarciApp/commit/4364f4a)
- [x] Mobil: Hesap, bildirim anahtarı, davet koduyla katılma — [#148](https://github.com/yunopo42/AmbarciApp/issues/148), [be0c1a2](https://github.com/yunopo42/AmbarciApp/commit/be0c1a2)
- [x] Web: işlem ayrıntısı ve işlem geçmişi — [#150](https://github.com/yunopo42/AmbarciApp/issues/150), [92d2e7d](https://github.com/yunopo42/AmbarciApp/commit/92d2e7d)
- [x] Web: ekip ve davet; giriş, kayıt ve şirket kurulumu — [#152](https://github.com/yunopo42/AmbarciApp/issues/152), [bda46bf](https://github.com/yunopo42/AmbarciApp/commit/bda46bf), [eb3555e](https://github.com/yunopo42/AmbarciApp/commit/eb3555e)
- [x] Web: kalan sayfalar; mobil: giriş ve davetle katılma — [#154](https://github.com/yunopo42/AmbarciApp/issues/154), [33e0ce6](https://github.com/yunopo42/AmbarciApp/commit/33e0ce6)
- [x] Bilgisayara bağlı olmadan açılan Android APK'sı — [#156](https://github.com/yunopo42/AmbarciApp/issues/156), [404f8de](https://github.com/yunopo42/AmbarciApp/commit/404f8de), [b1aaed6](https://github.com/yunopo42/AmbarciApp/commit/b1aaed6)
- [x] Birleşik `main` üzerinde tam veritabanı testi — 16 Aralık, `0728ccc`
- [x] Gösterim provası — 21 Aralık, [gosterim-senaryosu.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/gosterim-senaryosu.md)
- [x] Plan değişikliği: 9. haftanın 23 Aralık'a alınması ve 8. hafta raporu — [#158](https://github.com/yunopo42/AmbarciApp/issues/158)
- [ ] Belge okuma kıyası — 9. haftaya alındı ([#112](https://github.com/yunopo42/AmbarciApp/issues/112))

## 6. Karşılaşılan sorunlar ve çözümler

| Sorun | Çözüm / durum |
| --- | --- |
| Durum metin tonları kendi zeminlerinde 4,5:1 karşıtlığı sağlamıyordu (2,9:1 – 4,4:1) | Tonlar koyulaştırıldı: 5,2:1 – 6,4:1 (bölüm 3.1) |
| Depo bazlı stok uçları, ürünün hiç girmediği depoyu kritik sayıyordu; ürün listesi saymıyordu | İki uç aynı kurala eşitlendi, gerçek veritabanı testi eklendi (#132) |
| Aynı sekmede hesap değiştirince önceki hesabın şirketi ve rolü kısa süre görünebiliyordu | Girişte sorgu önbelleği temizleniyor (#152) |
| Dar ekranda tablolar bütün sayfayı yatay kaydırıyordu | Tablo kutusu kendi içinde kayıyor; sayfalar 375 px'te taşmıyor (#126, #154) |
| Sunucu uykudayken mobilde çıkış bir dakikaya yakın sürebiliyordu | Bildirim kaydının silinmesi en fazla 5 saniye bekleniyor (#148) |
| Mobilde şirket listesi yenilenemeyince bütün sekmeler hata ekranına dönüyordu | Eldeki liste kalıyor (#148) |
| İlk önizleme build'i "Bundle JavaScript" adımında durdu: ortak paketlerin `dist/` klasörü sunucuda yoktu | `eas-build-post-install` betiği iki paketi derliyor; ikinci build başarılı (#156) |
| Telefonda development build ile önizleme APK'sı aynı anda kurulu olamıyor | Bilinçli karar: aynı paket adı, tek Firebase ayarı. Metro'ya dönmek için development APK'sı yeniden kuruluyor |
| İşlem kartındaki "Düzenle" yazısı telefonda iki satıra bölünüyor; provada görüldü | Açık. Düğme kartın üçte biri genişliğinde ve ikonla birlikte yazıya yer kalmıyor. 9. haftada düzeltilecek, yeni APK ile gelecek |
| 7. haftada model irsaliye numarasının seri harflerini almamıştı ("AKT") | Provadaki okumada aldı ("AKT 2026000451"). Tek okuma olduğu için kapanmış sayılmıyor; #112'deki ölçümde bakılacak |
| Bildirim simgesi Android'de dolu kare görünüyor (7. haftadan) | Açık. Tek renkli simge yeni bir build ister; 9. haftada hata düzeltme kapsamında |

## 7. Sonraki hafta planı

**Hafta 9 — Test, rapor, demo (17–23 Aralık). Kapı: final demo ve ölçülmüş sonuçlar (23 Aralık Çarşamba). Yeni özellik eklenmez.**

1. Belge okuma kıyası (#112): Sonnet 5.5, Haiku 5.5 ve Tesseract + Haiku, 15–20 belgeyle; alan alan doğruluk, süre ve maliyet.
2. Final değerlendirme: `chat-v4`'ün dondurulmuş test kümesinde ölçümü; işlem süresi deneyi (form ve asistan).
3. Hata düzeltme (işlem kartındaki "Düzenle" düğmesi, bildirim simgesi); son sürümle Android APK'sı ve web canlı adresi.
4. Kurulum, mimari ve kullanım belgeleri.
5. Bitirme raporu, sunum ve yedek demo videosu. Final demo gösterim senaryosuyla yapılır.

## 8. Kaynaklar

- [Ambarcı — Tasarım değerleri ve ekran kuralları](https://github.com/yunopo42/AmbarciApp/blob/main/docs/tasarim.md)
- [Ambarcı — Mobil development build ve önizleme APK'sı](https://github.com/yunopo42/AmbarciApp/blob/main/docs/mobil-development-build.md)
- [Ambarcı — Gösterim senaryosu](https://github.com/yunopo42/AmbarciApp/blob/main/docs/gosterim-senaryosu.md)
- [W3C — Understanding WCAG 2.1: Contrast (Minimum)](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html)
- [MDN — CSS container queries](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_containment/Container_queries)
- [Tailwind CSS — Responsive design: container queries](https://tailwindcss.com/docs/responsive-design#container-queries)
- [TanStack Query — QueryClient.clear](https://tanstack.com/query/latest/docs/reference/QueryClient#queryclientclear)
- [Expo Router — Tabs](https://docs.expo.dev/router/advanced/tabs/)
- [Expo — Configure EAS Build with eas.json](https://docs.expo.dev/build/eas-json/)
- [Expo — Internal distribution](https://docs.expo.dev/build/internal-distribution/)
- [Expo — Environment variables in EAS](https://docs.expo.dev/eas/environment-variables/)
- [Expo — npm hooks (eas-build-post-install)](https://docs.expo.dev/build-reference/npm-hooks/)
- [Android — Network security configuration: cleartext traffic](https://developer.android.com/privacy-and-security/security-config)
- [Lucide — ikon seti](https://lucide.dev)
- [Render — Free instance types](https://render.com/docs/free)
