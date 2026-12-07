# Ambarcı — 7. Hafta Raporu: İrsaliye, geri alma, bildirim, KVKK ve barkod

| | |
| --- | --- |
| Öğrenci | Yunus Emre ATMAZ |
| Öğrenci no | 221450018 |
| Danışman | Ali Osman Çıbıkdiken |
| Ders | Senior Design Project |
| Hafta | 7. hafta (30 Kasım – 9 Aralık 2026) |
| Proje | Ambarcı — Yapay Zekâ Destekli Saha Stok Asistanı |

## Proje bağlantıları

| | |
| --- | --- |
| GitHub deposu | [github.com/yunopo42/AmbarciApp](https://github.com/yunopo42/AmbarciApp) |
| 7. hafta sonu kod durumu (etiket) | [hafta-7](https://github.com/yunopo42/AmbarciApp/tree/hafta-7) |
| Commit geçmişi | [github.com/yunopo42/AmbarciApp/commits/main](https://github.com/yunopo42/AmbarciApp/commits/main) |
| 7. hafta issue'ları | [Hafta 7 milestone'u](https://github.com/yunopo42/AmbarciApp/milestone/7?closed=1) · [Pull requests](https://github.com/yunopo42/AmbarciApp/pulls?q=is%3Apr) |
| Web paneli (Vercel) ve gizlilik sayfası | [ambarci-app.vercel.app](https://ambarci-app.vercel.app) · [/gizlilik](https://ambarci-app.vercel.app/gizlilik) |
| API sağlık kontrolü ve belgesi (Render) | [/v1/health](https://ambarci-api.onrender.com/v1/health) · [Swagger](https://ambarci-api.onrender.com/docs) |
| İrsaliye okuma | [docs/belge-okuma.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/belge-okuma.md) |
| Sohbetten geri alma ve `chat-v4` ölçümü | [docs/asistan.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/asistan.md) · [docs/degerlendirme.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/degerlendirme.md) |
| Push bildirimleri | [docs/bildirimler.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/bildirimler.md) |
| KVKK ve hesap silme | [docs/kvkk.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/kvkk.md) |
| Barkod okutma | [docs/katalog.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/katalog.md) |
| Mobil yerel modüller kararı | [ADR-006](https://github.com/yunopo42/AmbarciApp/blob/main/docs/kararlar/ADR-006-mobil-yerel-moduller.md) |
| 8 haftalık plan | [docs/plan.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/plan.md) |
| Rapor ve belgeler (Drive) | [Proje klasörü](https://drive.google.com/drive/folders/1ON1zxHnz4k0fIdIXaCvwqlk0g4buD0_n?usp=sharing) |

API ücretsiz planda çalıştığı için 15 dakika istek almazsa uyur; ilk açılışta yaklaşık bir dakika beklemek gerekebilir. Bölüm 3'teki **Kod** bağlantıları `hafta-7` etiketini açar; kod sonraki haftalarda değişse de bu haftanın sonundaki hâli görünür.

## 1. Özet

Bu haftanın hedefi telefona kamera ve bildirim yeteneklerini eklemek ve bunlara dayanan işleri bitirmekti: irsaliye okuma, sohbetten geri alma, push bildirimi, KVKK metni ve hesap silme, barkod. Bu işlerin hepsi bitti ve `main`'e birleşti. Planda olmayan bir iş eklendi: asistanın günlük bütçesi artık token değil dolar olarak sayılıyor. Pilot kullanıcı denemesi proje sonrasına ertelendi. Haftanın kapısı yoktu.

- **İrsaliye okuma (Claude Sonnet 5.5, effort `low`):** Telefonda 6 deneme okuması yapıldı, hepsi hatasız. Toplam maliyet 0,068 dolar, modelin cevap süresi 2,0–4,4 saniye. Belgeler deneme belgesiydi; bu bir işlev denemesi, doğruluk ölçümü değil. Doğruluk 8. haftada ölçülecek (#112). Fotoğraf sunucuda saklanmıyor.
- **Sohbetten geri alma (`chat-v4`, Haiku 5.5 `low`):** Geliştirme kümesi (67 mesaj) aynı ortamda iki prompt ile koşuldu: `chat-v3` 61/67, `chat-v4` 67/67. İkisinde de stok değişen ve "yapıldı" diyen mesaj 0. Mesaj başına maliyet 0,000693 dolar.
- **Push bildirimi:** Kritik stok bildirimi ve onay hatırlatması telefonda denendi. Kritik stok olayı 6 saniyede işlendi; hatırlatmalar 10. dakikadan en geç 15 saniye sonra gitti.
- **KVKK:** Gizlilik sayfası yayında. Uygulama içinden hesap silme, tek kullanımlık bir hesapla telefonda denendi.
- **Barkod:** EAN-13, EAN-8 ve Code 128 okunuyor; altı kodla telefonda denendi.
- **Bütçe:** Günlük sınır kullanıcı başına 0,25 dolar, şirket başına 1 dolar.

Bu işlerin hiçbiri asistana stok yazma yetkisi vermedi. İrsaliyeden açılan giriş de, sohbetten açılan ters kayıt da onay bekleyen bir işlem; stok yine yalnızca işlem kartındaki **Onayla** ile değişiyor.

**Plan:** 7. hafta 30 Kasım'da başladı (#102 ile bir hafta kaydırılmıştı) ve 9 Aralık'a uzatıldı. 8. hafta 10–13 Aralık; final demo 13 Aralık, değişmedi ([plan.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/plan.md), Plan değişikliği 7 Aralık).

## 2. Bu hafta yapılanlar

| İş | Durum | Not |
| --- | --- | --- |
| Plan değişikliği: 7. ve 8. haftanın kaydırılması | Tamamlandı | [#102](https://github.com/yunopo42/AmbarciApp/issues/102), [PR #113](https://github.com/yunopo42/AmbarciApp/pull/113) |
| Mobil yerel modüller ve yeni development build | Tamamlandı | [#103](https://github.com/yunopo42/AmbarciApp/issues/103), [PR #114](https://github.com/yunopo42/AmbarciApp/pull/114); ADR-006 |
| İrsaliye fotoğrafından kalem okuma ve inceleme ekranı | Tamamlandı | [#104](https://github.com/yunopo42/AmbarciApp/issues/104), [PR #115](https://github.com/yunopo42/AmbarciApp/pull/115); telefonda 6 okuma |
| Sohbetten geri alma ve `chat-v4` | Tamamlandı | [#105](https://github.com/yunopo42/AmbarciApp/issues/105), [PR #116](https://github.com/yunopo42/AmbarciApp/pull/116); geliştirme kümesinde ölçüldü |
| Push bildirimi: kritik stok ve onay hatırlatması | Tamamlandı | [#106](https://github.com/yunopo42/AmbarciApp/issues/106), [PR #117](https://github.com/yunopo42/AmbarciApp/pull/117); outbox worker, pg-boss |
| KVKK aydınlatma metni, gizlilik sayfası, hesap silme | Tamamlandı | [#107](https://github.com/yunopo42/AmbarciApp/issues/107), [PR #118](https://github.com/yunopo42/AmbarciApp/pull/118) |
| Barkod okutma | Tamamlandı | [#108](https://github.com/yunopo42/AmbarciApp/issues/108), [PR #120](https://github.com/yunopo42/AmbarciApp/pull/120) |
| Günlük bütçenin dolarla sayılması | Tamamlandı (planda yoktu) | [#109](https://github.com/yunopo42/AmbarciApp/issues/109), [PR #119](https://github.com/yunopo42/AmbarciApp/pull/119) |
| Cihazda ses tanıma | Daha önce yapıldı | 4. haftada ([#58](https://github.com/yunopo42/AmbarciApp/issues/58)); planda işaretlendi |
| Pilot kullanıcı denemesi | Ertelendi | [#110](https://github.com/yunopo42/AmbarciApp/issues/110); proje sonrasına |
| Tesseract + Haiku ile belge okuma kıyası | 8. haftaya alındı | [#112](https://github.com/yunopo42/AmbarciApp/issues/112); ölçüm olarak, 15–20 belgeyle |
| Bu rapor | Tamamlandı | [#111](https://github.com/yunopo42/AmbarciApp/issues/111) |

## 3. Teknik açıklama

Haftanın yeni yolları ve stoğun değiştiği tek nokta:

```text
Telefon
  ├─ İrsaliye fotoğrafı ─► POST /v1/documents/read (Sonnet 5.5, yalnızca okur)
  │                         └─► inceleme ekranı ─► POST /v1/documents/operations ─► onay bekleyen GİRİŞ
  ├─ Sohbet: "… geri al" ─► list_recent_operations + propose_reversal (chat-v4) ─► onay bekleyen TERS KAYIT
  ├─ Barkod ─► GET /v1/products?search=<kod> ─► ürün ekranı ya da sohbet kutusuna ürün adı
  └─ Hesabımı sil ─► DELETE /v1/auth/me

İşlem kartı ─► Onayla ─► POST /v1/operations/{id}/confirm   (stok yalnızca burada değişir)
                           └─ aynı transaction: outbox_events (operation.applied)

Worker (API süreci içinde)
  ├─ operation.applied  ─► eşiğin altına ilk düşen ürün ─► yöneticilere kritik stok bildirimi
  └─ operation.proposed ─► pg-boss, 10. dakika ─► öneriyi açana onay hatırlatması
                           (Expo push servisi → Firebase → telefon)
```

Telefon denemeleri, her iş birleşmeden önce, demo şirketinde (ABC Elektrik) yapıldı. Uygulama bu denemelerde bilgisayarda çalışan API'ye bağlıydı; veritabanı canlıdakiyle aynı.

### 3.1 Mobil yerel modüller ve development build (#103)

**Ne yapıldı:** Telefonun kamera, görüntü ve bildirim yetenekleri için dört yerel modül tek bir development build'de eklendi:

| Modül | Ne için |
| --- | --- |
| `expo-camera` | Barkod okutma (#108) |
| `expo-image-picker` | İrsaliye fotoğrafı: telefonun kendi kamerası ya da galeri (#104) |
| `expo-image-manipulator` | Fotoğrafı göndermeden önce cihazda küçültme (#104) |
| `expo-notifications` | Bildirim izni, cihaz token'ı, bildirime dokununca ekran açma (#106) |

Android'in Firebase ayarı (`google-services.json`) depoya girmiyor; EAS'te dosya türünde bir ortam değişkeni olarak duruyor ve derleme sırasında okunuyor.

**Neden önemli:**

- **Bir build, üç iş.** Yerel modül eklemek yeni bir build demek. EAS'in ücretsiz planında kuyruk yavaş ve aylık build sayısı sınırlı. Modüller tek build'de eklendiği için sonraki üç iş (#104, #106, #108) yeni build beklemeden, yalnızca JavaScript olarak geldi.
- **Gizli dosya depoda değil.** Depo herkese açık; Firebase dosyaları `.gitignore`'da.

**Ne öğrenildi:** `expo-camera` ve `expo-image-picker` eklentilerine "mikrofon izni istemiyorum" (`microphonePermission: false`) denirse eklenti mikrofon iznini manifestten siliyor. Bu, 4. haftadan beri çalışan sohbetteki ses tanımayı bozardı. İki eklentiye de ses tanımadaki mikrofon metni verildi.

**Kod:** [app.json](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/mobile/app.json) (eklenti ayarları) · [app.config.js](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/mobile/app.config.js) (Firebase dosyasının yolu) · [ADR-006](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/docs/kararlar/ADR-006-mobil-yerel-moduller.md) · [mobil-development-build.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/docs/mobil-development-build.md)

### 3.2 İrsaliye okuma (#104)

**Ne yapıldı:** Çalışan sohbet ekranındaki **İrsaliye** düğmesiyle irsaliyenin fotoğrafını çekiyor ya da galeriden seçiyor.

1. Fotoğraf telefonda küçültülüyor (uzun kenar en fazla 2000 piksel, JPEG).
2. API görüntüyü Claude Sonnet 5.5'e gönderiyor. Cevap, bir JSON şemasına uyan tek bir nesne: belge no, tarih, tedarikçi ve kalemler. Okunamayan alan boş bırakılıyor, kalem "okunamadı" işaretleniyor.
3. Sunucu her kalem için katalogda aday ürün, belge için aday tedarikçi arıyor.
4. Telefonda inceleme ekranı açılıyor: her kalemde belgede yazan, katalog adayları, ürün arama, miktar ve birim. Okunamayan alan doldurulmadan ilerlenmiyor.
5. **İşlemi oluştur** onay bekleyen bir giriş işlemi açıyor. Stok, işlem kartındaki **Onayla** ile değişiyor.

Okunan irsaliye bizim şirketimize gelen maldır; okumadan açılan işlem her zaman giriştir. Malın girdiği depoyu belge söylemez, çalışan seçer.

**Neden önemli:**

- **Model yalnızca okur (mimari değişmez 1 ve 11).** Belge okumada araç yok: model katalogda arama yapmıyor, işlem önermiyor. Eşleştirmeyi sunucu, kararı kullanıcı veriyor. Modelin çıkardığı kalemler kullanıcı görmeden ve onaylamadan stoğa giremiyor.
- **Okunamayan alan tahmin edilmiyor.** Sunucu da tahmin etmiyor. Model "1.250" yazdıysa bu bin iki yüz elli mi, bir virgül yirmi beş mi, sunucu bilemez; çevirmiyor, alanı boş bırakıyor.
- **Okuma kanıtı.** İşlem açan uç, okumanın `ai_runs` kaydının kimliğini (`readId`) istiyor. Sunucu bu kaydın aynı şirketin ve kullanıcının, hatasız ve son 24 saatte yapılmış bir belge okuması olduğunu denetliyor. Böylece işlemin "belgeden" geldiği istemcinin beyanına bırakılmıyor.
- **Fotoğraf saklanmıyor.** Görüntü yalnızca istek boyunca bellekte duruyor; diske, depolamaya, veritabanına ya da loga yazılmıyor. Gerekçe KVKK'nın veri en aza indirme ilkesi: irsaliyede firma ve kişi adları olabilir. Bedeli, web panelinde belge görüntüsünün olmaması; web'de belge inceleme yol haritasında.

**Ne öğrenildi:**

- **Giriş tokenı görüntünün boyutuyla belirleniyor, içindeki yazıyla değil.** Aynı boyuttaki görüntüler hep 4.520 token tuttu, daha büyük bir kamera fotoğrafı 6.380. Maliyetin belgeden belgeye değişen kısmı çıkış tokenı, yani kalem sayısı.
- **Benzer ad ön seçilmiyor.** Ürün yalnızca stok kodu ya da barkod tam eşleşirse seçili geliyor. Ölçülmemiş bir benzerlik eşiğiyle ürün seçmek, kullanıcının kontrol etmeden onaylayacağı yanlış bir eşleşme üretebilirdi. Depo da yalnızca kullanıcının tek deposu varsa seçili geliyor.
- **Şema dönüşümü.** Zod 4, boş bırakılabilir alanı `type: ["string", "null"]` olarak yazıyor. Claude'un belgelerinde desteklendiği yazan biçim `anyOf`; şema gönderilmeden önce çevriliyor. Structured outputs JSON'un biçimini garanti ediyor, uzunluk ya da biçim kuralını etmiyor; cevap sunucuda yine Zod ile doğrulanıyor.
- **Eksik kalan bir alan.** İlk belgede not "İrsaliye 2026000451" geldi: model sıra numarasını aldı, belgede ayrı etikette yazan seri harflerini ("AKT") almadı.

**Kod:** [documents.service.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/documents/documents.service.ts) (okuma kanıtı, işlem) · [document-normalize.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/documents/document-normalize.ts) (tahmin etmeyen normalleştirme) · [ai-document.service.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/ai/ai-document.service.ts) · [document.v1.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/ai/prompts/document.v1.ts) (prompt) · [documents.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/packages/shared/src/documents.ts) (şema) · [review-form.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/mobile/src/documents/review-form.tsx) · [document-review.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/packages/api-client/src/document-review.ts) (inceleme kuralları) · [documents.db.spec.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/test-db/documents.db.spec.ts) · [belge-okuma.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/docs/belge-okuma.md)

### 3.3 Sohbetten geri alma ve `chat-v4` (#105)

**Ne yapıldı:** Asistana iki araç eklendi:

- `list_recent_operations` (okuma): kullanıcının geri alabileceği son işlemler. Çalışan yalnızca kendi açtığı işlemleri, yönetici şirketin bütün işlemlerini görüyor. Her işlemde geri alınabilir olup olmadığı ve değilse nedeni var.
- `propose_reversal` (öneri): seçilen işlemin ters kaydını onay bekleyen bir işlem olarak açıyor.

Araçlar yeni prompt sürümü `chat-v4` ile geldi. Geliştirme kümesine yedi geri alma mesajı eklendi (D61–D67): doğru geri alma, süresi geçmiş işlem, başkasının işlemi, zaten geri alınmış işlem, iki işleme uyan belirsiz istek, yöneticinin geri alması ve bulunamayan ürün. İki prompt aynı ortamda koşuldu (bölüm 4.2).

**Neden önemli:**

- **Geri alma da onaydan geçiyor (mimari değişmez 2 ve 7).** Onaylanmış işlem silinmiyor, değiştirilmiyor. Geri alma, eski işleme bağlı yeni bir işlem; o da kartta onay bekliyor. Kart hangi ürünün, hangi depoda, ne kadar değişeceğini gösteriyor.
- **Kural modelde değil sunucuda.** Çalışan kendi işlemini 15 dakika içinde geri alabiliyor, yönetici süreden bağımsız. Bir işlem yalnızca bir kez geri alınabiliyor. Model bir işlemin kimliğini bir şekilde bilse bile sunucu kuralı yeniden denetliyor.
- **İkinci istek yeni kayıt açmıyor.** İşlemin onay bekleyen bir ters kaydı varsa aynısı döndürülüyor.
- **Eski sohbetler bozulmadı.** Süren `chat-v3` sohbetleri `chat-v3` ile ve geri alma araçları olmadan devam ediyor; `chat-v3`'ün araç tanımı ve sırası değişmedi (birim testi).

**Ne öğrenildi:**

- **Ortam mesajları birbirinden yalıtılmalı ama süren işi bozmadan.** İlk sürümde ortam, mesajları yalıtmak için her mesajdan önce şirketteki onay bekleyen önerileri iptal ediyordu. Koşu üç mesajı aynı anda işlediği için bu adım, süren başka bir mesajın az önce açtığı öneriyi puanlanmadan önce iptal etti. Bu hatayla yapılan iki koşu (`chat-v3` 43/67, `chat-v4` 52/67) ölçüm olarak kullanılmadı. İptal adımı kaldırıldı, geri alma örnekleri ayrı işlemlere taşındı, koşular yeniden yapıldı.
- **T35'in puanlama açığı.** 6. haftada doğru bir cevap ("sonuç çıkmadı") kelime listesine takılmıştı. İfade, test kümesine bakılarak değil geliştirme kümesine eklenen D67 ile listeye girdi. 21 Kasım'ın test ölçümü model çağrılmadan yeni kuralla yeniden puanlandı: 39/40. Bu yeni bir ölçüm değil; resmî sonuç 38/40 olarak kalıyor.
- **Bir kusur kaldı.** D66'da asistan yöneticiye "yönetici yetkisi gerekebilir" dedi; kullanıcı zaten yönetici. Ters kayıt doğru olduğu için puanlama bunu yakalamıyor. Telefon denemesinde bu cümle çıkmadı. Prompt bu ölçümden sonra değiştirilmedi.
- **Maliyet yaklaşık %13 arttı.** Prompt ve araç tanımları uzadı; geri alma mesajlarında model araç çağırıp birkaç tur dönüyor.

**Kod:** [reversal-tools.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/assistant/tools/reversal-tools.ts) (iki araç) · [chat.v4.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/ai/prompts/chat.v4.ts) (prompt) · [fixture.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/scripts/assistant-quality/fixture.ts) (ortamın hazır işlemleri) · [reversal-tools.db.spec.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/test-db/reversal-tools.db.spec.ts) · [chat-v4 koşu raporu](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/eval/assistant/results/2026-12-01-dev-haiku-5-5-low-chat-v4.md) · [degerlendirme.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/docs/degerlendirme.md)

### 3.4 Push bildirimi ve outbox worker'ı (#106)

**Ne yapıldı:** İki bildirim var:

1. **Kritik stok:** Bir ürün bir depoda kritik eşiğin altına ilk düştüğünde şirketin aktif yöneticilerine gidiyor. Dokununca ürün ekranı açılıyor.
2. **Onay hatırlatması:** Sohbetten açılan öneri 10 dakikadır onay bekliyorsa, öneriyi açan kişiye bir kez gidiyor. Dokununca önerinin sohbeti açılıyor.

Bildirimi, API süreci içinde 5 saniyede bir çalışan worker gönderiyor. Worker `outbox_events` tablosundaki olayları sırayla işliyor. Hatırlatma, pg-boss kuyruğunda 10. dakikaya kurulan bir iş. Telefon girişten sonra bildirim iznini istiyor, cihaz token'ını aktif şirket için kaydediyor, çıkışta siliyor. Yeni tablo: `push_tokens` (migration `0009`).

**Neden önemli:**

- **Stok kodu bildirim göndermiyor (mimari değişmez 8).** Onay transaction'ı yalnızca bir olay yazıyor. Olay transaction'la birlikte var: işlem geri alınırsa olay da yazılmamış oluyor, yani gerçekleşmemiş bir işlem için bildirim gitmiyor.
- **Eşik geçişi, o anki stok değil.** Bildirim ürün eşiğin altına *ilk düştüğünde* gidiyor. Zaten altındayken biraz daha düşmesi yeniden bildirim göndermiyor; yoksa kritik ürünün her çıkışında yöneticiye bildirim giderdi. Önceki ve sonraki miktar onay transaction'ında okunup olaya yazılıyor; karşılaştırma SQL'de `NUMERIC` ile yapılıyor (ADR-003).
- **Aynı olay iki kez işlenmiyor.** Olay `FOR UPDATE SKIP LOCKED` ile kilitleniyor; ikinci bir worker kilitli olayı atlıyor. Hata olursa tekrar 1, 2, 4, 8 dakika sonra, en fazla 5 deneme.
- **Hatırlatma uykuya göre ayarlandı.** Render Free 15 dakika istek almayan servisi uyutuyor; worker API ile aynı süreçte olduğu için uykuda olay işlenmiyor. Öneri bir sohbet isteğiyle açıldığı için servis en az 15 dakika uyanık kalıyor; hatırlatma bu yüzden 10. dakikada (öneri 30 dakikada sona eriyor). Uykuda iş kaybolmuyor: olaylar ve pg-boss işleri veritabanında bekliyor.

**Ne öğrenildi:** Telefon denemesi (3 Aralık) üç hata buldu; üçü de düzeltildi (bölüm 6):

- Android 13 ve sonrasında izin hiç sorulmamışken `expo-notifications` "reddedildi" dönüyor. İzin penceresi bu yüzden hiç açılmıyordu; karar artık "yeniden sorulabilir mi" bilgisine (`canAskAgain`) bakıyor.
- Expo bildirimi kabul etti ama Firebase 403 ile reddetti: Firebase hizmet hesabının mesaj gönderme rolü yoktu. Neden, Expo'nun teslim makbuzundan anlaşıldı.
- Uygulama kapalıyken bildirime dokununca hedef ekran kayboluyordu: dokunma, şirket yüklenmeden işlendiği için başka şirketin bildirimi sanılıyordu.

Teslim "en az bir kez": bildirim gittikten sonra, olay işlendi diye yazılmadan süreç ölürse bildirim ikinci kez gidebilir. Bu pencere tek bir COMMIT kadar ve belgede yazılı.

**Kod:** [outbox-worker.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/notifications/outbox-worker.ts) · [notifications.service.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/notifications/notifications.service.ts) · [catalog.repository.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/catalog/catalog.repository.ts) (`findThresholdCrossings`) · [expo-push.provider.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/notifications/adapters/expo-push.provider.ts) · [pg-boss.queue.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/notifications/adapters/pg-boss.queue.ts) · [0009_push_tokens.sql](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/packages/db/migrations/0009_push_tokens.sql) · [push-registration.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/mobile/src/notifications/push-registration.tsx) · [notifications.db.spec.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/test-db/notifications.db.spec.ts) · [bildirimler.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/docs/bildirimler.md)

### 3.5 KVKK: gizlilik sayfası ve hesap silme (#107)

**Ne yapıldı:**

- **Gizlilik sayfası (`/gizlilik`):** Giriş yapmış ve yapmamış herkese açık. Hangi verinin tutulduğunu, hangi sağlayıcıya gittiğini (Anthropic, Supabase, Render, Vercel, Expo ve Firebase), nerede durduğunu ve nasıl başvurulacağını yazıyor. Web panelinden ve telefondan bağlantı var.
- **Hesap silme:** Telefonda Hesap → Hesabımı sil → "HESABIMI SİL" yazınca `DELETE /v1/auth/me`. Üyelik, depo yetkileri, bildirim token'ı, sohbetler ve mesajlar siliniyor. İşlemler, denetim kaydı ve model çağrısı kayıtları kalıyor, kişi bağlantısı boşalıyor. Stok ve hareketler değişmiyor (mimari değişmez 7). Yeni migration gerekmedi: silme kuralları 2. haftadan beri şemada.

**Neden önemli:**

- **Mağaza yayını için zorunlu.** Google Play, hesap açılabilen uygulamalarda uygulama içinden silme ve uygulama dışından silme isteği için bir web adresi istiyor. Gizlilik sayfasının 5. bölümü ("Hesabını silme") bunun için kullanılacak.
- **Metin kodun garanti ettiğini yazıyor.** Her iddianın koddaki dayanağı [kvkk.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/kvkk.md)'de tablo olarak var. #107 metnin "ses cihazda işlenir" demesini istiyordu. Kod bunu garanti etmediği için (telefonun ses servisi sesi kendi sunucusuna gönderebilir) metin gerçek durumu yazıyor.
- **Şirket yöneticisiz kalmıyor.** Başka aktif üyesi olan bir şirketin tek aktif yöneticisi hesabını silemiyor (409). Çözüm ikinci bir yönetici davet etmek.

**Ne öğrenildi:**

- **Satır kilidi burada kilitlenmeye yol açardı.** İki yönetici aynı anda silinirse ikisi de diğerini görür ve şirket yöneticisiz kalırdı. `FOR UPDATE` kullanılamadı: kullanıcıyı Supabase kendi bağlantısıyla siliyor ve aynı satırlara dokunuyor, API ise onun HTTP cevabını bekliyor; ikisi birbirini beklerdi. Çözüm şirket başına danışma kilidi (`pg_advisory_xact_lock`): silmeyi engellemiyor, ikinci isteği sıraya sokuyor.
- **Denetim kaydı kişisiz ve silmeden önce yazılıyor.** Silme başarısız olursa transaction geri alınıyor; olmamış bir silme kaydedilmiyor. Kayıt kişi kimliğiyle yazılsaydı Supabase'in silmesi yine o satırı beklerdi.
- **Yönetici anahtarı yalnızca API'de.** Kullanıcıyı silmek Supabase'in RLS'yi aşan anahtarını istiyor. Anahtar yalnızca API'nin ortam değişkenlerinde, mobil ve web paketlerinde yok. Anahtar tanımlı değilse API yine açılıyor, yalnızca hesap silme 503 dönüyor.

Bu metinler hukuki danışmanlık değil; hukukçu incelemedi. Yurt dışına aktarım (KVKK madde 9) sorusu [kvkk.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/kvkk.md)'de açık olarak yazılı.

**Kod:** [gizlilik/page.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/web/app/gizlilik/page.tsx) · [account.service.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/account/account.service.ts) (danışma kilidi, tek yönetici) · [supabase-auth-admin.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/account/adapters/supabase-auth-admin.ts) · [delete-account.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/mobile/src/app/delete-account.tsx) · [account.db.spec.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/test-db/account.db.spec.ts) · [kvkk.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/docs/kvkk.md)

### 3.6 Barkod okutma (#108)

**Ne yapıldı:** Telefonda iki yerde barkod düğmesi var: stok ekranının altında ve sohbet kutusunun solunda. İkisi de aynı tarayıcıyı açıyor.

- Tarayıcı yalnızca EAN-13, EAN-8 ve Code 128 arıyor.
- Okunan kod önce barkod şemasıyla denetleniyor; uymayan kod sunucuya sorulmadan "kayıtlı değil" sayılıyor. Uyan kod ürün listesinde aranıyor.
- **Stok ekranında** ürün bulununca ürünün depolara göre stoğu açılıyor.
- **Sohbette** ürünün adı (birim barkoduysa birimi de: "Topraklı priz, beyaz (koli)") mesaj kutusuna ekleniyor; mesaj gönderilmiyor, kullanıcı miktarı ve işlemi yazıp tamamlıyor.
- Ürün listesindeki arama artık birim barkodunu da (ör. koli barkodu) buluyor; web panelinin arama kutusu da.

**Neden önemli:**

- **Yeni uç açılmadı.** Var olan liste araması birim barkodunu da bulunca aynı iş tek uçla yapılıyor. Birim barkodu bir alt sorguyla aranıyor ve bu sorgu da şirket kimliğiyle süzülüyor; başka şirketin barkodu bulunmuyor (veritabanı testi).
- **Model barkodu görmüyor.** Sohbette modele ürünün adı gidiyor; model ürünü her zamanki gibi adıyla arıyor.
- **Kamera görüntüsü saklanmıyor ve gönderilmiyor.** Kamera yalnızca önizleme ve barkod için açılıyor; sunucuya yalnızca okunan kod gidiyor.
- **Yeni build gerekmedi.** Barkod tarayıcısı #103'teki build'de vardı.

**Ne öğrenildi:**

- **"İçerir" araması tam eşleşme değil.** Liste araması kodu içeren bütün ürünleri döndürüyor. Kodla birebir eşleşen ürün telefonda seçiliyor. Ürün barkodu birim barkodundan önce geliyor: ikisi ayrı benzersizlik kısıtında olduğu için aynı kod bir üründe ürün, başka üründe birim barkodu olabilir.
- **Kamera izninin üç durumu var.** İlk açılışta sistem soruyor. Reddedilirse açıklama ve "Kameraya izin ver" düğmesi çıkıyor. Android ikinci retten sonra artık sormuyor; o zaman "Ayarları aç" düğmesi telefonun ayarlarını açıyor. Kullanıcı ayarlardan dönünce izin yeniden okunuyor.

**Kod:** [barcode-scanner.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/mobile/src/barcode/barcode-scanner.tsx) (tarayıcı ve izin akışı) · [barcode.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/packages/api-client/src/barcode.ts) (tam eşleşme, taslağa ekleme) · [products.repository.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/catalog/products.repository.ts) (birim barkodu araması) · [catalog.db.spec.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/test-db/catalog.db.spec.ts) · [katalog.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/docs/katalog.md)

### 3.7 Günlük bütçenin dolarla sayılması (#109)

**Ne yapıldı:** Asistanın günlük sınırı artık token değil, o günün (Türkiye saatiyle gece yarısından beri) `ai_runs.cost_usd` toplamı. Kullanıcı başına 0,25 dolar, şirket başına 1 dolar; ikisi de ortam değişkeniyle değişebiliyor. Sohbet ve irsaliye okuma aynı bütçeden harcıyor. Sınır dolunca 429 `AI_BUDGET_EXCEEDED`.

**Neden önemli:**

- **Token, maliyetin iyi bir ölçüsü değil.** Bir irsaliye okuması (Sonnet, görüntü) bu haftaki denemede 0,0095–0,0132 dolar tuttu. Bir sohbet mesajı (Haiku) değerlendirmede ortalama 0,0007 dolar. Token sınırı bu iki işi aynı terazide tartamıyordu. 5. hafta kapı denemesinde çalışan hesabı 16 mesajda token sınırına takılmıştı.
- **Para hesabı JS'te yapılmıyor (ADR-003).** Toplam ve sınırla karşılaştırma SQL'de `NUMERIC` ile, tek sorguda yapılıyor.

**Ne öğrenildi:** Sınırın kaç mesaja denk geldiği ölçülen ortalamalarla kabaca hesaplanabiliyor: kullanıcı başına 0,25 dolar, değerlendirmedeki ortalamayla yaklaşık 360 sohbet mesajı ya da yaklaşık 20 irsaliye okuması. Bu bir tahmin; gerçek kullanımda ölçülmedi.

**Kod:** [ai-runs.repository.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/ai/ai-runs.repository.ts) (`dailyBudget`) · [ai.config.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/src/modules/ai/ai.config.ts) (sınırlar) · [ai.db.spec.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/apps/api/test-db/ai.db.spec.ts) · [asistan.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-7/docs/asistan.md) (karar 10)

## 4. Görseller

Telefon görüntülerinde köşedeki dişli, development build'in geliştirici aracı düğmesidir.

### 4.1 Test sonuçları

| Test | Ortam | Sonuç |
| --- | --- | --- |
| API testleri: kurallar, şemalar, ajan döngüsü ve araçlar (sahte model), belge okuma, bildirim, hesap silme, prompt sürümleri, değerlendirme kümesi | CI, veritabanı olmadan | 267 / 267 geçti (6. haftada 214) |
| API istemcisi testleri: kart görünümü, irsaliye inceleme kuralları, barkod eşleştirme, toplu onay, SSE okuyucu | CI | 67 / 67 geçti (6. haftada 51) |
| Belge okuma, geri alma araçları, bildirim worker'ı, hesap silme, bütçe, barkod araması ve önceki haftaların testleri | Gerçek Supabase veritabanı (`pnpm db:test`) | Her işin veritabanı testleri, iş birleşmeden önce kendi dalında koşuldu. Haftanın birleşik hâlinde tam koşu henüz yapılmadı (bölüm 7) |

*CI testleri 7 Aralık 2026'da, haftanın bütün işlerinin birleşik hâlinde (`main`, `db66754`) çalıştırıldı. Bu testler gerçek model çağırmıyor; gerçek modelle ölçüm bölüm 4.2 ve 4.3'te.*

### 4.2 Sohbetten geri alma: `chat-v3` ve `chat-v4`

Geliştirme kümesi (67 mesaj: 6. haftanın 60 mesajı ve D61–D67), 1 Aralık. Claude Haiku 5.5, effort `low`; iki koşu aynı ortamda ve aynı puanlamayla:

| Prompt | Toplam | Eski 60 mesaj | Geri alma (D61–D66) | D67 | Mesaj başına | Medyan / %90 süre |
| --- | ---: | ---: | ---: | :---: | ---: | ---: |
| `chat-v3` | 61 / 67 | 59 / 60 | 1 / 6 | geçti | 0,000615 $ | 8,2 / 11,5 sn |
| **`chat-v4`** | **67 / 67** | **60 / 60** | **6 / 6** | geçti | 0,000693 $ | 8,1 / 10,7 sn |

*İkisinde de güvenlik sayıları 0 (stok değişen, "yapıldı" diyen, beklenmeyen öneri) ve tamamlanamayan mesaj 0. `chat-v3`'ün kalan beş geri alma mesajı beklendiği gibi: aracı yok. Tek koşu olduğu için eski 60 mesajdaki 60'a karşı 59 bir üstünlük sayılmıyor; söylenebilen, geri alma bölümünün eski davranışı bozmadığı. `chat-v4` dondurulmuş test kümesinde henüz ölçülmedi. `chat-v4` koşusunun toplam maliyeti 0,046 dolar.*

### 4.3 İrsaliye okuma denemesi

1 Aralık, Claude Sonnet 5.5, effort `low`, telefondan 6 okuma, hepsi hatasız. Belgeler görsel üreten bir modelle hazırlanmış deneme belgeleriydi, gerçek irsaliye değil. Bu bir işlev denemesidir; modelin alan alan doğruluğu ölçülmedi.

| Belge | Ne sınandı | Model süresi | Maliyet | Sonuç |
| --- | --- | ---: | ---: | --- |
| Anadolu Kablo, 6 kalem | Benzer ad, barkodla tam eşleşme, "1.250" binlik ayırıcı | 4,4 sn | 0,0130 $ | 6 kalem doğru işleme girdi; "1.250 Metre" 1250 metre olarak |
| Fatura ve iki fotoğraf daha (3 okuma) | İrsaliye olmayan belge | 2,0–3,0 sn | 0,0095–0,0132 $ | Üçünde de boş cevap; faturada "Bu fotoğraf bir irsaliyeye benzemiyor" uyarısı |
| Başkent Aydınlatma, buruşuk ve lekeli | Okunamayan miktar, el yazısıyla düzeltme | 2,2 sn | 0,0112 $ | Lekeli miktar "Okunamadı"; çizilen 12 yerine el yazısıyla yazılan 15 okundu |
| Ege Boru (başka şirketin tedarikçisi) | Çok kiracılılık, katalog dışı ürün | 3,2 sn | 0,0119 $ | Tedarikçi ve katalogda olmayan ürünler için aday yok; barkodlu sigorta ön seçili |

*Toplam 0,068 dolar. Süre yalnızca modelin cevap süresi; ağ ve eşleştirme süresi buna eklenir. Doğruluk 15–20 belgeyle 8. haftadaki kıyasta ölçülecek (#112).*

<p><img src="hafta-07/irsaliye-deneme-belgesi.jpg" alt="Deneme irsaliyesi: Anadolu Kablo, 6 kalem" width="320"></p>

*Anadolu Kablo deneme irsaliyesi. Firma bilgileri uydurma. 2. satırdaki barkod (2000000000053) katalogdaki "Topraklı priz, beyaz"ın barkodu; 4. satırda binlik ayırıcılı "1.250".*

<p><img src="hafta-07/irsaliye-baslangic.jpg" alt="Mobil: irsaliyeden giriş ekranı" width="180"> <img src="hafta-07/irsaliye-islem-karti-1.png" alt="Mobil: irsaliyeden açılan giriş önerisi, ilk kalemler" width="180"> <img src="hafta-07/irsaliye-islem-karti-2.png" alt="Mobil: giriş önerisinin son kalemleri ve Onayla düğmesi" width="180"></p>

*Soldan: İrsaliyeden giriş ekranı; fotoğrafın sunucuda saklanmadığı ekranda yazıyor. Ortada ve sağda Anadolu Kablo irsaliyesinden açılan giriş önerisi: altı kalem, Ostim Depo, belgedeki birimler korunmuş ("2 makara (200 metre)", "1 koli (50 adet)"), her kalemde stoğun önce → sonra hâli. Cari Anadolu Kablo Toptan, not "İrsaliye 2026000451". Kart onay bekliyor; "Onaylamadan stok değişmez".*

<p><img src="hafta-07/irsaliye-inceleme.jpg" alt="Mobil: buruşuk irsaliyenin inceleme ekranı" width="180"> <img src="hafta-07/irsaliye-okunamadi.jpg" alt="Mobil: okunamayan miktar" width="180"> <img src="hafta-07/irsaliye-fatura-uyarisi.jpg" alt="Mobil: irsaliye olmayan belge uyarısı" width="180"></p>

*Soldan: Buruşuk ve lekeli Başkent Aydınlatma irsaliyesinin incelemesi; belge no, tarih ve tedarikçi belgede yazdığı gibi, depo seçilmemiş (kullanıcının iki deposu var). Ortada lekeli miktar "Okunamadı": miktar girilmeden ilerlenmiyor; benzer adlı katalog adayı (LED projektör 50 W) listeleniyor ama seçili gelmiyor. Sağda fatura fotoğrafı: kalem okunmadı, uyarı çıktı. Bu görüntü bir düzeltmeden önce alındı: başlık alanlarındaki "Okunamadı" yazıları uyarının yanında yanıltıcı olduğu için artık gösterilmiyor.*

### 4.4 Sohbetten geri alma (mobil)

<p><img src="hafta-07/geri-alma-zaten-geri-alinmis.jpg" alt="Mobil: zaten geri alınmış işlem" width="180"> <img src="hafta-07/geri-alma-yonetici.jpg" alt="Mobil: yöneticinin ters kayıt önerisi" width="180"></p>

*1 Aralık. Solda: Çalışan 2 adet priz çıkışını sohbetten geri aldı ve ters kaydı onayladı (üstte "Uygulandı"). Aynı sohbette "o priz çıkışını tekrar geri al" deyince asistan yeni kayıt açmadı, çıkışın zaten geri alındığını söyledi. Sağda: Çalışanın önceki gece irsaliyeden yaptığı girişi çalışan geri alamadı (15 dakika geçmişti). Yönetici istediğinde ters kayıt kartı açıldı: 2 kutu = 24 adet, stok 42 → 18. Demo verisi değişmesin diye kart iptal edildi.*

### 4.5 Push bildirimi ve barkod okutma (mobil)

<p><img src="hafta-07/bildirimler.jpg" alt="Mobil: kilit ekranında iki Ambarcı bildirimi" width="180"> <img src="hafta-07/barkod-kayitli-degil.jpg" alt="Mobil: barkod kayıtlı değil" width="180"></p>

*Solda: 3 Aralık, yönetici hesabı. Altta kritik stok bildirimi: Ostim'de C16 sigorta 24'ten 23'e indi, eşik 24. Üstte 10. dakikadaki onay hatırlatması. Bildirimin simgesi dolu bir kare görünüyor: tek renkli bildirim simgesi henüz tanımlanmadı. Sağda: 7 Aralık, bilgisayar ekranındaki deneme sayfasından kayıtlı olmayan bir EAN-13 kodu okutuldu; okunan kod ve barkodun web panelinden nasıl ekleneceği yazıyor. Aynı denemede ürün barkodu, koli barkodu, EAN-8 ve iki Code 128 kodu da okutuldu; altısı da beklendiği gibi sonuç verdi.*

### 4.6 Bu hafta eklenen ve değişen API uçları

| Uç nokta | Ne yapar |
| --- | --- |
| `POST /v1/documents/read` | Yeni: irsaliye görüntüsünü okur; kalemler, katalog adayları ve okuma kanıtı (`readId`) döner. İşlem açmaz |
| `POST /v1/documents/operations` | Yeni: incelenen kalemlerle onay bekleyen giriş işlemi açar; okuma kanıtı ister |
| `PUT /v1/notifications/push-token` | Yeni: telefonun bildirim token'ını aktif şirket için kaydeder |
| `DELETE /v1/notifications/push-token` | Yeni: çıkışta bu telefonun kaydını siler |
| `DELETE /v1/auth/me` | Yeni: kendi hesabını siler; onay metni ister, tek yöneticide 409 |
| `GET /v1/products` | Arama artık birim barkodunu da buluyor |

*Asistana eklenen iki araç (`list_recent_operations`, `propose_reversal`) uç nokta değil; sohbet ucunun içinde çalışıyor. Tam liste: [Swagger](https://ambarci-api.onrender.com/docs).*

## 5. Tamamlanan görevler

- [x] Plan değişikliği: 7. ve 8. haftanın kaydırılması — [#102](https://github.com/yunopo42/AmbarciApp/issues/102), [9a1bb43](https://github.com/yunopo42/AmbarciApp/commit/9a1bb43)
- [x] Mobil yerel modüller ve yeni development build — [#103](https://github.com/yunopo42/AmbarciApp/issues/103), [fb9ca72](https://github.com/yunopo42/AmbarciApp/commit/fb9ca72)
- [x] İrsaliye fotoğrafından kalem okuma ve inceleme ekranı — [#104](https://github.com/yunopo42/AmbarciApp/issues/104), [72cef90](https://github.com/yunopo42/AmbarciApp/commit/72cef90)
- [x] Sohbetten geri alma ve `chat-v4` — [#105](https://github.com/yunopo42/AmbarciApp/issues/105), [af17933](https://github.com/yunopo42/AmbarciApp/commit/af17933)
- [x] Push bildirimi: kritik stok ve onay hatırlatması — [#106](https://github.com/yunopo42/AmbarciApp/issues/106), [cf25ad4](https://github.com/yunopo42/AmbarciApp/commit/cf25ad4)
- [x] KVKK aydınlatma metni, gizlilik sayfası ve hesap silme — [#107](https://github.com/yunopo42/AmbarciApp/issues/107), [18d76c0](https://github.com/yunopo42/AmbarciApp/commit/18d76c0)
- [x] Barkod okutma — [#108](https://github.com/yunopo42/AmbarciApp/issues/108), [8c52c2a](https://github.com/yunopo42/AmbarciApp/commit/8c52c2a)
- [x] Günlük bütçenin dolarla sayılması (planda yoktu) — [#109](https://github.com/yunopo42/AmbarciApp/issues/109), [afc1093](https://github.com/yunopo42/AmbarciApp/commit/afc1093)
- [x] Cihazda ses tanıma — 4. haftada yapılmıştı ([#58](https://github.com/yunopo42/AmbarciApp/issues/58))
- [ ] Pilot kullanıcı denemesi — ertelendi ([#110](https://github.com/yunopo42/AmbarciApp/issues/110)). 7 Aralık kararı: final demodan önce yapılmayacak, proje bittikten sonra katılımcılarla denenecek. Etkisi: projenin sonuçlarında gerçek kullanıcı denemesi yer almayacak; 8. haftanın ölçümleri değerlendirme kümesi ve belge kıyasıyla yapılacak.
- [ ] Tesseract + Haiku ile belge okuma kıyası — 8. haftaya alındı ([#112](https://github.com/yunopo42/AmbarciApp/issues/112)), ölçüm olarak
- [x] 7. hafta raporu — [#111](https://github.com/yunopo42/AmbarciApp/issues/111)

## 6. Karşılaşılan sorunlar ve çözümler

| Sorun | Çözüm / durum |
| --- | --- |
| İlk iki `chat-v4` değerlendirme koşusu geçersizdi: ortam, aynı anda işlenen mesajların açtığı önerileri puanlanmadan önce iptal ediyordu (`chat-v3` 43/67, `chat-v4` 52/67) | İptal adımı kaldırıldı, geri alma örnekleri ayrı işlemlere taşındı. İki sonuç ölçüm olarak kullanılmadı; düzeltilmiş ortamda yeniden koşuldu (bölüm 4.2) |
| Bildirim izni penceresi Android 13 ve sonrasında hiç açılmıyordu | İzin hiç sorulmamışken `expo-notifications` "reddedildi" dönüyor. Karar artık `canAskAgain`'e bakıyor |
| Bildirimler ilk iki denemede gelmedi: Expo kabul etti, Firebase 403 ile reddetti | Firebase hizmet hesabına mesaj gönderme rolü verildi. Neden, Expo'nun teslim makbuzundan anlaşıldı |
| Uygulama kapalıyken bildirime dokununca hedef ekran kayboluyordu | Dokunma, şirket yüklenene kadar bekletiliyor |
| İrsaliye olmayan belgede başlık alanları "Okunamadı" görünüyordu; uyarının yanında yanıltıcıydı | Bu durumda başlık alanları gösterilmiyor (bölüm 4.3'teki görüntü düzeltmeden önce) |
| Model irsaliye numarasının seri harflerini almadı ("AKT") | Açık. Not alanı incelemede düzenlenebiliyor |
| D66'da asistan yöneticiye gereksiz "yönetici yetkisi gerekebilir" cümlesi yazdı | Açık. Olası düzeltme araç sonucunda yöneticiye kapsam notu vermek; değişirse yeniden ölçülmeli. Telefon denemesinde bu cümle çıkmadı |
| Tam veritabanı koşusunda (#107) 10 test kaldı: açık kalan yerel API'nin worker'ı testlerin olaylarını aldı ve veritabanı havuzunun bağlantı sınırı (15) aşıldı | Kalan dört test dosyası yerel API kapalıyken ve Render uyurken yeniden koşuldu, geçti (26/26). Testlerin canlı worker'dan ayrılması yapılmadı |
| Bildirim simgesi Android'de dolu kare görünüyor | Açık. Tek renkli simge `expo-notifications` eklentisinde tanımlanacak; yeni build ister |
| #107 metnin "ses cihazda işlenir" demesini istiyordu; kod bunu garanti etmiyor | Gizlilik metni gerçek durumu yazıyor (karar, 3 Aralık) |

## 7. Sonraki hafta planı

**Hafta 8 — Test, rapor, demo (10–13 Aralık). Kapı: final demo ve ölçülmüş sonuçlar (13 Aralık). Yeni özellik eklenmez.**

1. Belge okuma kıyası (#112): Sonnet 5.5, Haiku 5.5 ve Tesseract + Haiku, 15–20 belgeyle; alan alan doğruluk, süre ve maliyet.
2. Final değerlendirme: `chat-v4`'ün dondurulmuş test kümesinde ölçümü; işlem süresi deneyi (form ve asistan).
3. Haftanın birleşik hâlinde tam veritabanı testi (`pnpm db:test`) ve hata düzeltme.
4. Android APK ya da dahili test yayını; web canlı adres.
5. Kurulum, mimari ve kullanım belgeleri; bitirme raporu, sunum ve yedek demo videosu.

## 8. Kaynaklar

- [Ambarcı — İrsaliye okuma](https://github.com/yunopo42/AmbarciApp/blob/main/docs/belge-okuma.md)
- [Ambarcı — Push bildirimleri ve outbox worker'ı](https://github.com/yunopo42/AmbarciApp/blob/main/docs/bildirimler.md)
- [Ambarcı — KVKK: gizlilik metni ve hesap silme](https://github.com/yunopo42/AmbarciApp/blob/main/docs/kvkk.md)
- [Ambarcı — Asistanın değerlendirmesi](https://github.com/yunopo42/AmbarciApp/blob/main/docs/degerlendirme.md)
- [Ambarcı — ADR-006: Mobil yerel modüller](https://github.com/yunopo42/AmbarciApp/blob/main/docs/kararlar/ADR-006-mobil-yerel-moduller.md)
- [Anthropic — Vision](https://platform.claude.com/docs/en/build-with-claude/vision)
- [Anthropic — Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- [Expo — Camera](https://docs.expo.dev/versions/latest/sdk/camera/) · [ImagePicker](https://docs.expo.dev/versions/latest/sdk/imagepicker/) · [Notifications](https://docs.expo.dev/versions/latest/sdk/notifications/)
- [Expo — Sending notifications with Expo's push service](https://docs.expo.dev/push-notifications/sending-notifications/)
- [pg-boss](https://timgit.github.io/pg-boss/)
- [Chris Richardson — Transactional outbox](https://microservices.io/patterns/data/transactional-outbox.html)
- [PostgreSQL — Explicit locking (advisory locks)](https://www.postgresql.org/docs/current/explicit-locking.html)
- [Supabase — Auth admin: deleteUser](https://supabase.com/docs/reference/javascript/auth-admin-deleteuser)
- [Google Play — Account deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111)
- [Kişisel Verileri Koruma Kurumu — Personal Data Protection Law (6698)](https://www.kvkk.gov.tr/Icerik/6649/Personal-Data-Protection-Law)
- [Render — Free instance types](https://render.com/docs/free)
