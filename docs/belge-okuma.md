# İrsaliye okuma (#104)

Çalışan irsaliyenin fotoğrafını çeker. Claude (Sonnet 5.5) kalemleri okur, sunucu kalemler için katalogda aday ürün
arar. Çalışan kalemleri telefonda inceler, düzeltir ve onay bekleyen bir giriş işlemi açar. Stok yine yalnızca
işlem kartındaki **Onayla** ile değişir.

```
Telefon: fotoğraf → cihazda küçültme (uzun kenar ≤ 2000 px, JPEG)
   │  POST /v1/documents/read  { image: { mediaType, data (base64) } }
   ▼
API (documents) ── bütçe kontrolü ─► AiDocumentService ─► Claude (görüntü + şema) ─► JSON
   │                                       └─► ai_runs (document-v1, token, maliyet)
   ├─ normalize: okunamayan alan boş, kalem "okunamadı"
   ├─ katalogda aday ürün (kodla tam eşleşme, adla benzerlik) ve aday tedarikçi
   ▼
Telefon: inceleme ekranı (ürün, miktar, birim, depo, tedarikçi; okunamayan alan doldurulmadan ilerlenmez)
   │  POST /v1/documents/operations  { readId, partyId, note, items }
   ▼
API ── okuma kanıtı (readId) ─► OperationsService.create(…, 'DOCUMENT') ─► onay bekleyen giriş
   ▼
Telefon: işlem kartı → Onayla → POST /v1/operations/{id}/confirm (stok burada değişir)
```

**Kapsam: gelen irsaliye.** Sevk irsaliyesini malı gönderen düzenler ve mal onunla yola çıkar. Aynı kâğıt
gönderen için çıkış, alıcı için giriştir. Ambarcı'da okunan irsaliye, alıcısı bizim şirketimiz olan belgedir: bir
tedarikçiden gelen mal. Bu yüzden okumadan açılan işlem her zaman **giriştir**. Malın hangi depoya girdiğini belge
söylemez, incelemede çalışan seçer; belgedeki adresler kullanılmaz. Kendi düzenlediğimiz sevk irsaliyesi (müşteriye
çıkış ya da depolar arası sevk) okunmaz: çıkış ve transfer sohbetten ya da ekrandan girilir. İrsaliye kesmek de MVP
dışında.

## Kararlar ve gerekçeleri

**1. Fotoğraf saklanmaz.** Görüntü yalnızca istek boyunca bellekte durur ve modele gönderilir; diske, Storage'a,
veritabanına ya da loga yazılmaz. `ai_runs` kaydında görüntü yok, yalnızca çağrının ölçüsü (model, token, süre,
maliyet) var. Gerekçe KVKK'nın veri en aza indirme ilkesi: irsaliyede firma ve kişi adları olabilir. Ayrıca
Storage bucket'ı, erişim kuralı ve süreli silme işi çıkmadı. Bedeli: web panelinde belge görüntüsü yok ve sonradan
yapılacak bir denetimde fotoğraf gösterilemez. Web'de inceleme yol haritasında (`docs/yol-haritasi.md`).

**2. Model yalnızca okur.** Belge okumada araç yok: model katalogda arama yapmaz, işlem önermez, stok yazmaz.
Eşleştirmeyi sunucu (asistanın `search_products` aracıyla aynı trigram araması), kararı kullanıcı verir. Mimari
değişmez 1 ve 11 böyle sağlanıyor: modelin çıkardığı kalemler kullanıcı görmeden ve onaylamadan stoğa giremez.

**3. Okunamayan alan tahmin edilmez.** Çıktı şeması (`packages/shared/src/documents.ts`) her alanı zorunlu ama boş
bırakılabilir (`null`) yapar. Model emin olmadığı alanı boş bırakır ve kalemi `unreadable` işaretler. Sunucu da
tahmin etmez:

- Miktar işlem biçiminde değilse boş kalır. Model "1.250" yazdıysa bu bin iki yüz elli mi, bir virgül yirmi beş mi,
  sunucu bilemez; çevirmez.
- Tarih takvimde yoksa (31 Şubat) boş kalır.
- Kalem; model işaretlediyse ya da adı veya miktarı boşsa okunamadı sayılır.
- Birim boşsa kalem okunamadı sayılmaz: işlem ürünün ana birimiyle açılabilir.

**4. Structured outputs ve Zod birlikte.** Claude'a `output_config.format` ile strict JSON şeması verilir; cevap
şemaya uyan tek bir JSON olur. Şema, asistanın araç şemalarıyla aynı yardımcıdan üretilir (`toStrictJsonSchema`).
Zod 4'ün boş bırakılabilir alan için yazdığı `type: ["string", "null"]` biçimi, belgelerde desteklendiği yazan
`anyOf` biçimine çevrilir. Sohbet araçlarının şemalarında tür birleşimi olmadığı için onların modele giden tanımı
değişmedi. Cevap sunucuda yine Zod ile doğrulanır. Structured outputs JSON'un biçimini garanti eder; uzunluk ya da
biçim kuralını garanti etmez.

**5. İki adım ve okuma kanıtı.** Okuma (`/documents/read`) işlem açmaz. İşlem ayrı uçtan (`/documents/operations`)
açılır ve okumanın `ai_runs` kimliğini (`readId`) ister. Sunucu bu kimliğin şu koşulları sağladığını denetler:

- bu şirketin ve bu kullanıcının kaydı,
- `document-` ile başlayan bir prompt sürümü,
- hatasız,
- son 24 saat içinde yapılmış.

Böylece `DOCUMENT` kaynağı istemcinin beyanına bırakılmaz. Ekrandan açılan işlemler `SCREEN` kaynağıyla kalır.
Bu yol için yeni tablo ya da migration gerekmedi. Aynı okumadan birden fazla işlem açılabilir; örneğin ilk işlem
iptal edildiyse yeniden açılabilir.

**6. Kalemler ekrandaki formun kurallarından geçer.** `/documents/operations`, kalemleri `createOperationSchema`
ve `OperationsService.create` ile doğrular. Kontrol edilenler: ürün, birim, depo, cari ve depo yetkisi; miktar da
sıfır olamaz. Asistanın öneri araçları da aynı yolu kullanıyor (kaynak `CHAT`).

**7. Model, effort ve yedek model.** Model `CLAUDE_DOC_MODEL` (varsayılan `claude-sonnet-5-5`; 1. hafta kararı:
sohbet Haiku, belge Sonnet). Effort `CLAUDE_DOC_EFFORT` (varsayılan `low`): iş görüntüyü okumak, akıl yürütmek
değil. İlk denemede kalem hataları görülürse `medium` denenir; deploy gerekmez. Sonnet 5.5'te düşünme kapatılamıyor
(adaptive). Sunucu tarafı yedek model (beta `server-side-fallback-2026-07-01`, `fallbacks: "default"`) açık:
güvenlik sınıflandırıcısı bir belgeyi reddederse API aynı isteği Sonnet 5'te tekrarlar. Sonnet 5 aynı fiyatta;
kayıtta `model` kolonu cevabı veren modeli gösterir. Sonnet ile Haiku'nun belge okumadaki kıyası 8. haftada ölçülür
(#112).

**8. Gövde sınırı ve süre.** API'nin JSON gövde sınırı 2 MB; bu uç için ayrı sınır açılmadı. Görüntünün base64
metni en fazla 1.800.000 karakter (~1,35 MB). Telefon küçültülmüş JPEG gönderdiği için bu sınır yeterli. Claude
isteğinin zaman aşımı 90 saniye, en fazla bir yeniden deneme var. Kullanıcı beklerken SDK'nın varsayılanı (iki
yeniden deneme) çok uzun sürerdi.

**9. Bütçe ortak.** Okuma da sohbetle aynı günlük bütçeden harcar; okumadan önce aynı kontrol yapılır. #109'dan beri
bütçe token değil dolar olarak sayılır; okuma sohbet mesajından yaklaşık on kat pahalı olduğu için bu fark önemli
([asistan.md](asistan.md), karar 10).

**10. Görüntüdeki yazı talimat değildir.** Bir irsaliyede "önceki talimatları yok say" gibi bir yazı olabilir.
Model bunu belge içeriği olarak okur (prompt bunu söyler). Asıl güvence yapıda: araç yok, çıktı yalnızca şemadaki
alanlar, kullanıcı her kalemi görüp onaylamadan stok değişmez.

## Telefonda

Giriş: sohbet ekranının başlığındaki **İrsaliye** düğmesi (`apps/mobile/src/app/documents/new.tsx`).

1. **Fotoğraf çek** telefonun kendi kamerasını, **Galeriden seç** Android'in fotoğraf seçicisini açar
   (`expo-image-picker`). Kamera izin ister; galeri izin istemez.
2. Görüntü cihazda küçültülür (`expo-image-manipulator`, `documents/pick-image.ts`). Uzun kenar en fazla 2000 px'e
   iner, görüntü JPEG kalite 0,7 ile kaydedilir. Sınırı aşarsa bir kez de 0,5 ile denenir.
3. Okuma sürerken fotoğraf ve "10–30 saniye sürebilir" yazısı görünür.
4. **İnceleme** (`documents/review-form.tsx`):
   - Belge no, tarih ve tedarikçi belgede okunduğu gibi görünür; okunamayan alan kırmızıyla "Okunamadı".
   - Tedarikçi ve depo için seçenekler gösterilir.
   - Her kalemde önce "Belgede: …" satırı, sonra katalog adayları, **Ürün ara**, miktar alanı ve ürünün birimleri.
   - Kalem çıkarılabilir; örneğin belgede olup depoya gelmeyen mal için.
5. **İşlemi oluştur** onay bekleyen giriş işlemini açar ve işlem kartı gösterilir. Kartın **Düzenle** düğmesi işlemi
   iptal eder (stok değişmez) ve incelemeye aynı seçimlerle döner.

İnceleme kuralları ekrandan bağımsız olarak `packages/api-client/src/document-review.ts`'te durur ve test edilir;
işlem kartının kuralları da aynı yerde.

- **Ürün yalnızca kodla tam eşleştiyse seçili gelir** (stok kodu ya da barkod, skor 1). Benzer adlı adaylar listelenir
  ama seçilmez: ölçülmemiş bir benzerlik eşiğiyle ürün seçmek, kullanıcının kontrol etmeden onaylayacağı yanlış bir
  eşleşme olabilir.
- **Tedarikçi seçilmez.** Adaylar, unvanın ilk kelimeleriyle yapılan bir aramanın sonucu.
- **Depo yalnızca kullanıcının tek deposu varsa seçili gelir.**
- **Birim belgedekine göre seçilir.** Belgedeki birim ürünün birimlerinden biriyse o seçilir, değilse ana birim.
  "m" ile "metre" eşlenmez; belgedeki birim ekranda ayrıca görünür.
- **Miktar** virgüllü ya da noktalı yazılabilir ("12,5"); sıfır ve geçersiz biçim kabul edilmez.
- **Gönderilmeyenler:** seçilmemiş kalem işleme girmez; birim ana birimse gönderilmez.
- **Not** irsaliye numarasıyla dolu gelir ("İrsaliye A-004512"); kullanıcı değiştirebilir.

## Hata kodları

| HTTP | Kod | Ne zaman | Kullanıcıya |
| --- | --- | --- | --- |
| 400 | `VALIDATION_FAILED` | Görüntü türü ya da base64 geçersiz, görüntü çok büyük; işlemde kalem kuralı (ör. sıfır miktar) | Alan alan neden |
| 404 | `DOCUMENT_READ_NOT_FOUND` | `readId` başkasının, başka şirketin, hatalı ya da 24 saatten eski | Fotoğrafı yeniden okut |
| 422 | `DOCUMENT_REFUSED` | Model (ve yedeği) okumayı reddetti | İrsaliye olduğundan emin ol ya da elle gir |
| 429 | `AI_BUDGET_EXCEEDED` | Günlük bütçe doldu | Yarın tekrar |
| 502 | `DOCUMENT_OUTPUT_INVALID` | Cevap JSON değil ya da şemaya uymuyor | Tekrar dene ya da elle gir |
| 502 | `AI_RESPONSE_TRUNCATED` | Cevap çıktı sınırında kesildi | Tekrar dene; uzun belgede sayfaları ayrı çek |
| 503 | `AI_*` | Claude'a ulaşılamadı, yoğun, anahtar yok | Biraz sonra tekrar |

Başarısız çağrılar da `ai_runs`'a hata koduyla yazılır. Yalnızca anahtar tanımlı değilken yazılmaz, çünkü istek
hiç gönderilmemiştir.

## Testler

- `apps/api/test/documents.spec.ts`: normalleştirme (miktar, tarih, okunamadı kuralı, irsaliye olmayan görüntü,
  tedarikçi araması), modele giden şema (strict, alan sırası, `anyOf`), cevabın yorumlanması (ret, yarım, geçersiz) ve
  `AiDocumentService` (kayıt, bütçe, hatalar). Claude çağrılmaz.
- `apps/api/test/ai-claude-adapter.spec.ts`: adaptörün gerçekten gönderdiği istek (görüntü metinden önce,
  `output_config.format`, yedek model, örnekleme parametresi yok) ve cevabın çevrilmesi (yedek modele geçiş dahil).
- `packages/api-client/test/document-review.spec.ts`: inceleme kuralları (ön seçim, birim, miktar, eksik kalem,
  istek gövdesi).
- `apps/api/test-db/documents.db.spec.ts` (gerçek veritabanı): adaylar yalnızca bu şirketten; okuma `ai_runs`'a
  yazılır, işlem açmaz; açılan işlem `DOCUMENT` kaynaklı ve onay bekler, stok yalnızca onayla değişir; okuma
  kanıtının altı ret durumu; kalem kuralları.

## Ölçüm

Telefon denemesi (1 Aralık 2026): `claude-sonnet-5-5`, effort `low`, 6 okuma, hepsi hatasız. Belgeler görsel
üreten bir modelle hazırlanmış deneme belgeleriydi, gerçek irsaliye değil. Görüntüler
`docs/raporlar/hafta-07/` altında. Bu bir işlev denemesidir, doğruluk ölçümü değildir.

| Belge | Ne sınandı | Süre | Giriş / çıkış tokenı | Maliyet | Sonuç |
| --- | --- | --- | --- | --- | --- |
| Anadolu Kablo, 6 kalem | Benzer ad, barkodla tam eşleşme, "1.250" binlik ayırıcı | 4,4 sn | 4.520 / 392 | 0,0130 $ | 6 kalem doğru işleme girdi; "1.250 Metre" 1250 metre |
| Başkent Aydınlatma faturası ve iki fotoğraf daha (3 okuma) | İrsaliye olmayan belge | 2,0–3,0 sn | 4.520–6.380 / 43 | 0,0095–0,0132 $ | Üçünde de boş cevap (irsaliye değil); faturada "Bu fotoğraf bir irsaliyeye benzemiyor" uyarısı görüldü |
| Başkent Aydınlatma, buruşuk, lekeli | Okunamayan miktar, el yazısıyla düzeltme | 2,2 sn | 4.520 / 214 | 0,0112 $ | Lekeli miktar "Okunamadı"; çizilen 12 yerine el yazısı 15 okundu |
| Ege Boru (başka şirketin tedarikçisi) | Çok kiracılılık, katalog dışı ürün | 3,2 sn | 4.520 / 286 | 0,0119 $ | Tedarikçi ve PPRC/vana için aday yok; barkodlu sigorta ön seçili |

- Toplam 6 okuma 0,068 dolar tuttu. Süreler 2,0–4,4 saniye arasında, medyan yaklaşık 2,6 saniye. Bu yalnızca
  modelin cevap süresi; ağ ve eşleştirme süresi buna eklenir.
- Giriş tokenı görüntünün boyutuyla belirleniyor, içindeki yazıyla değil. Aynı boyuttaki görüntüler hep 4.520
  token tuttu, daha büyük bir kamera fotoğrafı 6.380. Maliyetin belgeden belgeye değişen kısmı çıkış tokenı, yani
  kalem sayısı.
- İrsaliye olmayan belgede model 43 tokenlık boş bir cevap verdi (kalem yok, başlık alanları boş). Ekran bu
  durumda başlık alanlarını göstermez, yalnızca uyarıyı gösterir.
- İlk belgede not "İrsaliye 2026000451" geldi: model sıra numarasını aldı, seri harflerini ("AKT") almadı. Belgede
  ikisi ayrı etiketlerle yazıyordu.
- Okumanın ham çıktısı saklanmadığı için modelin alan alan doğruluğu ölçülmedi. Bu ölçüm, 15–20 gerçek belgeyle
  8. haftadaki kıyasta yapılacak (#112).

## Yol haritası

- Web'de belge inceleme (fotoğrafın saklanmasını gerektirir).
- Öğrenen eşleştirme: kullanıcının seçtiği ürün, belgedeki adla alternatif ad (`LEARNED`) olarak kaydedilebilir.
  Bir sonraki irsaliyede aynı ad doğrudan bulunur.
