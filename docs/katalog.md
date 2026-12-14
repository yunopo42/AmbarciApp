# Katalog ve depo yönetimi

Bu belge ürün (stok kartı), birim, alternatif ad, depo ve cari yönetiminin kurallarını anlatır. İlgili iş: #36 (API ve web ekranları). Tablolar ve kısıtlar: [veritabani.md](veritabani.md).

## Uç noktalar

Okuma şirketin her aktif üyesine, ekleme ve değiştirme yalnızca yöneticiye (`ADMIN`) açık. Çalışanın değiştirme isteği `403 ROLE_FORBIDDEN` alır.

| Uç nokta | Ne yapar |
| --- | --- |
| `GET /v1/products?search=&status=&stock=&sort=&direction=&page=&pageSize=` | Ürünler; ad, SKU, ürün ya da birim barkodu veya alternatif adda arama (birim barkodu #108'de eklendi). `status`: `active` (varsayılan), `inactive`, `all`. `stock`, `sort` ve `direction`: stoğa göre süzme ve sıralama (aşağıda, #143). Sayfa en fazla 100 kayıt |
| `GET /v1/products/{id}` | Ürün, birimleri ve alternatif adları |
| `POST /v1/products`, `PUT /v1/products/{id}` | Ürünü birimleri ve adlarıyla ekler ya da günceller (tek transaction) |
| `GET /v1/parties?search=&type=&status=&page=&pageSize=`, `GET /v1/parties/{id}` | Cariler; ad içinde ya da vergi numarasının başında arama, türe göre süzme |
| `POST /v1/parties`, `PUT /v1/parties/{id}` | Cari ekler ya da günceller |
| `POST /v1/warehouses`, `PUT /v1/warehouses/{id}` | Depo, şube ya da araç deposu ekler ya da günceller (listeleme 2. haftadan beri var) |

Kodlar: `apps/api/src/modules/catalog/` (ürün ve cari), `apps/api/src/modules/inventory/warehouses.controller.ts` ve `inventory.service.ts` (depo). Şemalar: `packages/shared/src/catalog.ts`, `packages/shared/src/inventory.ts`.

## Stoğa göre süzme ve sıralama (#143)

Ürün listesi (`GET /v1/products`) ve depo stoğu (`GET /v1/warehouses/{id}/stock`) aynı üç parametreyi alır. Verilmezse liste eskisi gibidir: süzgeçsiz, ada göre.

| Parametre | Değerler |
| --- | --- |
| `stock` | `all` (varsayılan); `critical`: stok satırı olan aktif bir depoda kritik eşiğin altında; `out`: stok sıfır |
| `sort` | `name` (varsayılan), `sku`, `stock` (miktar) |
| `direction` | `asc` (varsayılan), `desc` |

- **Hangi depo:** Ürün listesinde yönetici için bütün depolar, çalışan için yetkili olduğu depolar. Depo stoğunda yalnızca o depo. Bir ürün toplamda eşiğin üstünde olup tek bir depoda kritik olabilir; ürün listesinde yine "kritik" süzgecine girer. Satır bu yüzden eşiğin altındaki depoların adını da taşır (`criticalWarehouses`); ekranda "Eşik altı: Servis Aracı 1" yazar.
- **Sıralama bütün listededir**, görünen sayfada değil. Bu yüzden tarayıcıda değil sunucuda yapılır: tarayıcı yalnızca 25 satırı bilir.
- **Miktar SQL'de karşılaştırılır** (`NUMERIC`, ADR-003). Miktarlar metin taşındığı için JavaScript'te sıralamak "15"i "4"ten önce koyardı.
- **Modül sınırı:** Ürün `catalog`, miktar `inventory` tablosunda. `catalog` süzgece uyan ürünleri ve eşiklerini verir, `inventory` miktara bakıp sayfaya düşen kimlikleri seçer, `catalog` o ürünleri döner (`ProductsService.listPage`, `StockLedgerRepository.selectByStock`). Ada ya da SKU'ya göre süzgeçsiz listede bu adım atlanır; sorgu sayısı artmaz.
- **Eşit miktarlar** ada göre dizilir; böylece sayfalar arasında satır kaymaz.

Şema ve stok yazan kod değişmedi. Testler: `apps/api/test/product-list.spec.ts` (hangi modül ne zaman sorulur) ve `apps/api/test-db/summary.db.spec.ts` (gerçek veritabanında süzme, sayısal sıra, sayfalama, depo yetkisi).

## Kurallar

1. **Silme yok, pasife alma var.** Ürün, depo ve cari silinmez; `isActive: false` ile pasife alınır. Pasif kayıt varsayılan listede görünmez. Yeni işlemde kullanılamaz: işlem açılırken `422 PRODUCT_INACTIVE` ya da `WAREHOUSE_INACTIVE` döner. Geçmiş hareketler ve denetim kaydı bozulmaz.

2. **PUT, listenin tamamını yazar.** Ürün güncellenirken birim ve alternatif ad listeleri gönderilen listeyle aynı yapılır: yeni olan eklenir, olanın katsayısı ya da barkodu güncellenir, listede olmayan silinir. Hepsi ürünle aynı transaction'dadır; bir adım hata verirse hiçbiri yazılmaz.

3. **İşlemde kullanılmış birim silinemez.** İşlem kalemi girilen birime yabancı anahtarla bağlıdır (`operation_items_unit_fk`). Kullanılmış "koli" birimi silinmek ya da adı değiştirilmek istenirse veritabanı reddeder, API `409 UNIT_IN_USE` döner. Katsayı ise değişebilir: geçmiş hareket, onay anındaki katsayıyı kendisi saklar (`inventory_movements.unit_factor`).

4. **Hareketi olan ürünün ana birimi değişmez.** Stok ve hareketler ana birimde tutulur. "adet" olan ana birim "paket" yapılırsa geçmiş miktarlar anlamsızlaşır. Bu yüzden ürünün herhangi bir hareketi varsa `409 BASE_UNIT_LOCKED` döner. Ürünün hareketi olup olmadığını catalog modülü, inventory modülünün servisinden öğrenir; hareket tablosuna doğrudan bakmaz (modül sınırı).

5. **Benzersizlik veritabanında.** Aynı şirkette aynı SKU, ürün barkodu, birim barkodu, depo adı ya da VKN/TCKN ikinci kez kullanılamaz. API bunu önceden ayrıca sorgulamaz: veritabanının benzersizlik kısıtı ihlal edilince kısıtın adına bakıp anlamlı bir 409 döner (`PRODUCT_SKU_TAKEN`, `PRODUCT_BARCODE_TAKEN`, `UNIT_BARCODE_TAKEN`, `WAREHOUSE_NAME_TAKEN`, `PARTY_TAX_ID_TAKEN`). Önceden sorgulamak, iki eşzamanlı istekte ikisinin de "boş" görmesine açık kalırdı; kısıt bu yarışı kapatır. Başka şirkette aynı SKU ya da depo adı serbesttir.

6. **Başka şirketin kaydı yoktur.** Her sorgu şirket kimliğiyle sınırlanır; başka şirketin ürünü ya da carisi kimliği bilinse bile `404` alır, değiştirilemez.

7. **Türkçe arama.** PostgreSQL'in `ILIKE`'ı büyük "I"yı "i"ye çevirir, oysa Türkçede küçüğü "ı"dır: "YANGIN" araması "yangın"ı bulmazdı. Arama metni ve kolon aynı biçime getirilir: I, İ, ı ve i harflerinin hepsi "i" olur, sonra küçük harfe çevrilir (`apps/api/src/common/search.ts`). Böylece "YANGIN", "yangın" ve İngilizce klavyeyle yazılan "yangin" aynı ürünü bulur. `%` ve `_` gibi özel karakterler düz karakter olarak aranır. Benzerlik araması (yazım hatalarına dayanıklı, `pg_trgm`) aynı dönüşümün veritabanındaki karşılığı `private.fold_search` üzerine kurulu; indeksleri #54'te geldi, asistanın ürün arama aracı #56'da ([veritabani.md](veritabani.md#benzerlik-araması-pg_trgm)).

8. **Sayılar metin.** Katsayı (`"12"`), kritik stok (`"50"`) ve vergi numarası metin olarak taşınır ve sayıya çevrilmez (ADR-003). Katsayı en fazla 6 ondalık hanelidir ve sıfırdan büyük olmalıdır; ana birim ek birim olarak yazılamaz; aynı birim ya da ad iki kez yazılamaz. Bu son iki kontrolde büyük/küçük harf ve Türkçe I/İ farkı gözetilmez.

## Web ekranları

| Sayfa | Ne var |
| --- | --- |
| `/products` | Ürün tablosu: SKU, ad ve alternatif adlar, ana ve ek birimler, barkod, kritik stok, durum. Arama, durum süzgeci (aktif, pasif, tümü), stok süzgeci (tüm stok, kritik, stokta yok; sayılarıyla), ad, SKU ve stok başlığına basarak sıralama, 25'erli sayfalama. Stok süzgeci adreste durur (`/products?stock=critical`): gösterge paneli listeyi süzülmüş açar, yenilemede ve geri dönüşte süzgeç korunur |
| `/products/new`, `/products/{id}` | Ürün formu: bilgiler, ek birimler (birim, katsayı, barkod; satır ekle/kaldır), alternatif adlar (ekle/kaldır), aktif kutusu |
| `/warehouses` | Depo tablosu (sayfalamasız, pasifler rozetle); ekleme ve düzenleme penceresi: ad, tür, aktif |
| `/parties` | Cari tablosu: arama, tür ve durum süzgeci, sayfalama; ekleme ve düzenleme penceresi: ad, tür, VKN/TCKN, aktif |

- **Rol:** "Yeni …" ve "Düzenle" düğmeleri yalnızca yöneticiye görünür. Çalışan ürün sayfasını açarsa form salt okunur gelir. Bu yalnızca arayüz kolaylığıdır; asıl yetki API'de (`403 ROLE_FORBIDDEN`).
- **Aynı şema iki yerde çalışır:** Form gönderilmeden önce `packages/shared` içindeki şemayla (`productInputSchema`, `warehouseInputSchema`, `partyInputSchema`) tarayıcıda kontrol edilir; hata alanın altında gösterilir. API aynı şemayla bir kez daha kontrol eder.
- **API hatası alana bağlanır:** `409` kodları ilgili alanın altına yazılır (`PRODUCT_SKU_TAKEN` → SKU, `BASE_UNIT_LOCKED` → ana birim, `UNIT_IN_USE` → ek birimler, `WAREHOUSE_NAME_TAKEN` → ad, `PARTY_TAX_ID_TAKEN` → VKN/TCKN). Mesaj API'nin Türkçe mesajıdır (`apps/web/lib/form-errors.ts`).
- **Ondalık yazımı:** Katsayı ve kritik stok alanına "12,5" yazılabilir; gönderilirken "12.5" olur. Ekranda "1.412,5" biçiminde gösterilir. Hepsi metin üzerinde yapılır, sayıya çevrilmez (`apps/web/lib/format.ts`, ADR-003).
- **Arama ve sayfalama:** Arama kutusu yazmayı bırakınca (300 ms) istek atar. Süzgeç değişince ilk sayfaya dönülür. Yeni sayfa gelene kadar önceki sayfa soluk görünür (`keepPreviousData`).
- **Kayıttan sonra:** Liste sorguları geçersiz sayılır ve sunucudan yeniden okunur. Depo değişince üyelerin depo yetkisi tablosu da güncellenir.
- **Tablo:** TanStack Table 9 (`apps/web/components/ui/data-table.tsx`). Sayfalama elle (`manualPagination`): tablo, API'nin döndüğü sayfayı çizer, sayfa sayısını `total`'dan hesaplar.

## Mobil barkod okutma (#108)

Telefonda iki yerde: Tara sekmesi (#138; Stok ekranındaki arama kutusunun barkod düğmesi de onu açar) ve Asistan'daki "Barkod okut" çipi (pencere). Okuma ve arama ikisinde ortak (`useBarcodeLookup`, `apps/mobile/src/barcode/barcode-scanner.tsx`).

1. **Okuma.** `expo-camera`'nın barkod tarayıcısı yalnızca EAN-13, EAN-8 ve Code 128 arar; QR gibi başka kodlar okunmaz. Kamera aynı kodu art arda birkaç kez bildirir; ilk bildirimden sonra arama bitene kadar ötekiler atlanır.
2. **Arama sunucuda, kullanıcının şirketinde.** Okunan kod önce barkod şemasıyla (`barcodeSchema`: 4–64 karakter harf, rakam, tire, nokta) denetlenir. Uymayan kod katalogda olamayacağı için sunucuya sorulmadan "Bu barkod kayıtlı değil" denir. Uyan kod ürün listesinde aranır: `GET /v1/products?search=<kod>&status=all`. Pasif ürün de bulunur; ürün ekranı "pasif" uyarısını zaten gösterir.
3. **Tam eşleşme telefonda seçilir.** Liste araması "içerir" biçiminde çalışır. Kodla birebir eşleşen ürün sonuçlardan seçilir (`packages/api-client/src/barcode.ts`). Ürün barkodu birim barkodundan önce gelir: ikisi ayrı benzersizlik kısıtında olduğu için aynı kod bir üründe ürün, başka üründe birim barkodu olabilir. Ayrı bir "barkodla bul" ucu açılmadı: liste araması birim barkodunu da bulunca aynı iş tek uçla yapılıyor, web panelinin arama kutusu da koli barkodunu buluyor.
4. **Eşleşince.** Tara sekmesinde alttan sonuç paneli çıkar: ürün, yetkili depolardaki stoğu (birim barkoduysa birim karşılığıyla, `splitIntoUnit`; float yok), "Ürün kartını aç" ve Giriş / Çıkış / Sayım. İşlem düğmesi Asistan'ı açar ve mesaj kutusuna "Giriş: Otomatik sigorta C16 (koli) " yazar (`scanActionDraftText`); kullanıcı miktarı ekleyip gönderir, asistan öneri kartını hazırlar. Pasif üründe işlem düğmeleri çıkmaz. Sohbetteki pencerede ürünün adı, birim barkoduysa birimi de ("Otomatik sigorta C16 (koli)") mesaj kutusundaki taslağın sonuna eklenir. Mesaj gönderilmez, kullanıcı miktarı ve işlemi yazıp tamamlar. Model barkodu görmez; ürünü adıyla arar. Taslak mesaj sınırını aşacaksa ad eklenmez ve uyarı çıkar: kesik bir ad yanlış ürünü buldurabilir.
5. **Eşleşmezse.** "Bu barkod kayıtlı değil", okunan kod ve "Tekrar okut" (Tara'da ayrıca Stok aramasına dönen "Elle ara"). Barkodu yönetici web panelindeki ürün formundan ekler.
6. **Kamera izni.** İlk açılışta sistem sorar. Reddedilirse açıklama ve "Kameraya izin ver"; Android ikinci retten sonra sormaz, o zaman "Ayarları aç" (`Linking.openSettings`) gelir. Ayarlardan dönünce izin yeniden okunur. Kamera yalnızca önizleme ve barkod için açılır, fotoğraf çekilmez; sunucuya yalnızca okunan kod gider.
7. **Yeni build gerekmedi.** `expo-camera` ve `barcodeScannerEnabled` #103'teki development build'de vardı (ADR-006).

## Excel/CSV ile içe aktarma

Karar ve gerekçe: [ADR-004](kararlar/ADR-004-excel-csv-ice-aktarma.md). Web: `/products/import` (yalnızca yönetici). API: `POST /v1/products/import`.

1. **Dosya tarayıcıda okunur.** `.xlsx` için `read-excel-file`, `.csv` için `papaparse` (`apps/web/lib/product-import-file.ts`). CSV önce katı UTF-8 olarak, olmazsa Türkçe Excel'in kodlamasıyla (Windows-1254) çözülür; ayraç (`;`, `,` ya da sekme) başlık satırından bulunur. Sayılar hücredeki metin olarak okunur, sayıya çevrilmez. Eski `.xls` okunmaz.
2. **Şablon:** `;` ayraçlı, UTF-8 BOM'lu CSV (ekrandan indirilir). Sütunlar: SKU, Ürün adı, Ana birim (zorunlu); Barkod, Kritik stok, Ek birim, Ek birim katsayısı, Ek birim barkodu, Alternatif adlar (`|` ile ayrılır), Başlangıç stoku (ana birimde), Birim maliyet (ana birim başına). Başlıkların sırası önemli değil.
3. **Önizleme:** Kaydetmeden önce her satır, API'nin kullandığı şemayla (`productImportRowSchema`) ve dosya içi tekrar kontrolüyle (`findImportDuplicates`) doğrulanır; hatalar satır numarası ve sütun adıyla gösterilir. Hatalı satır varsa ya dosya düzeltilir ya da "Yalnızca geçerli satırları içe aktar" ile hatalılar atlanır; atlanan satırların numaraları sonuçta gösterilir. Hangisi seçilirse seçilsin, gönderilen satırlar için kural "ya hepsi ya hiçbiri".
4. **API:** En fazla 1.000 satır. Şema ve dosya içi tekrarlar 400 `VALIDATION_FAILED`; şirkette zaten kullanılan SKU ve barkodlar 422 `IMPORT_ROWS_INVALID` (`details`: satır, alan, mesaj) ile döner. Hepsi tek transaction'da: bir satır bile yazılamazsa hiçbiri kalmaz. Ürünler, birimler ve adlar toplu `INSERT` ile yazılır (1.000 satır için birkaç sorgu).
5. **Başlangıç stoku stoğa doğrudan yazılmaz.** Seçilen depo için onay bekleyen açılış işlemleri (`OPENING`, kaynak `IMPORT`) ürünlerle aynı transaction'da açılır; her işlem en fazla 100 kalem. Stok, işlem onay ekranından onaylanınca değişir (mimari değişmez 2). İşlemler Stok sayfasındaki "Onay bekleyen işlemler" listesinde görünür. Başka şirketin ya da pasif depo seçilirse 422 `IMPORT_WAREHOUSE_INVALID` ve hiçbir şey kaydedilmez.
6. **Modül:** `apps/api/src/modules/product-import/`. Ürünleri catalog'un, açılış işlemini operations'ın servisiyle yazar; operations zaten catalog'a bağlı olduğu için iş ayrı modülde (döngü olmasın).

## Testler

| Test | Ortam | Ne doğrular |
| --- | --- | --- |
| `apps/api/test/catalog-rules.spec.ts` | CI | Ürün ve cari şeması, sorgu parametreleri, Türkçe arama biçimi |
| `apps/api/test/catalog.e2e.spec.ts` | CI | Depo ekleme, güncelleme, aynı ad (409), başka şirketin deposu (404); çalışanın ürün, cari ve depo değiştiremediği (403); şema hataları |
| `apps/api/test/product-import-rules.spec.ts` | CI | İçe aktarma şeması: dosya içi tekrar (satır numarasıyla), satır sınırı, başlangıç stoku için depo, maliyetin stoksuz girilmemesi |
| `apps/api/test-db/product-import.db.spec.ts` | Gerçek veritabanı (`pnpm db:test`) | Birimler ve adlarla içe aktarma; açılış işleminin onay beklemesi ve onayla stoğa girmesi; şirkette kullanılan SKU/barkod (satır numarasıyla, hiçbir şey yazılmaz); başka şirketin deposu; çalışan; 1.001 satır; 100 KB üstü 1.000 satır ve 10 açılış işlemi |
| `apps/api/test-db/catalog.db.spec.ts` | Gerçek veritabanı (`pnpm db:test`) | Ürün birimleri ve adlarıyla; arama (Türkçe dahil) ve sayfalama; barkod araması (ürün barkodu, birim barkodu, başka şirketin barkodu); aynı SKU/barkod/VKN; başka şirketin kaydı; pasife alma; kullanılmış birim, ana birim kilidi ve katsayı değişikliği |
| `packages/api-client/test/barcode.spec.ts` | CI | Okutulan kodun biçimi; tam eşleşmenin seçilmesi (ürün barkodu önce, "içeren" kod eşleşme sayılmaz); sohbet kutusuna eklenen metin ve mesaj sınırı |

## Savunmada sorulabilecek sorular

- **"Ürünü neden silmiyorsunuz?"** Hareketi olan ürün silinirse stok kartı ve denetim kaydı anlamsızlaşır. Pasife alınan ürün listelerde ve yeni işlemlerde görünmez, geçmişi kalır.
- **"Aynı SKU'yu iki kişi aynı anda eklerse?"** Benzersizlik veritabanında. İkinci ekleme kısıt ihlaliyle reddedilir ve API `409 PRODUCT_SKU_TAKEN` döner. Uygulamada önceden "var mı" diye sormak bu yarışı kapatmazdı.
- **"Koli 12 adetken 10 adete düşürülürse geçmiş stok bozulur mu?"** Hayır. Stok ana birimde tutulur ve her hareket onay anındaki katsayıyı saklar. Yeni katsayı yalnızca yeni işlemlerde kullanılır. Ama işlemde kullanılmış bir birim silinemez, ana birim de hareket varsa değişmez.
- **"Türkçe karakterli arama nasıl çalışıyor?"** I/İ/ı/i farkı ve büyük/küçük harf, hem aranan metinde hem kolonda aynı biçime getirilerek giderilir.
- **"Barkod neden asistana gönderilmiyor?"** Barkod aramasının sonucu belli: ya tam eşleşen ürün var ya yok. Bunu veritabanı kesin olarak söyler; modele sormak hem maliyet hem yanlış eşleşme riski demek. Model yalnızca ürünün adını görür.
- **"Başka şirketin barkodu okutulursa?"** Arama kullanıcının şirketiyle sınırlı. Başka şirkette kayıtlı barkod "kayıtlı değil" çıkar; testi `catalog.db.spec.ts`'te.
