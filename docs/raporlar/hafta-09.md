# Ambarcı — 9. Hafta Raporu: Son ölçümler, düzeltmeler ve bitirme belgeleri

| | |
| --- | --- |
| Öğrenci | Yunus Emre ATMAZ |
| Öğrenci no | 221450018 |
| Danışman | Ali Osman Çıbıkdiken |
| Ders | Senior Design Project |
| Hafta | 9. hafta (planda 17–23 Aralık 2026; son işler 30 Aralık'ta birleşti) |
| Proje | Ambarcı — Yapay Zekâ Destekli Saha Stok Asistanı |

## Proje bağlantıları

| | |
| --- | --- |
| GitHub deposu | [github.com/yunopo42/AmbarciApp](https://github.com/yunopo42/AmbarciApp) |
| 9. hafta sonu kod durumu (etiket) | [hafta-9](https://github.com/yunopo42/AmbarciApp/tree/hafta-9) |
| 9. hafta issue'ları | [Hafta 9 milestone'u](https://github.com/yunopo42/AmbarciApp/milestone/9?closed=1) · [Pull requests](https://github.com/yunopo42/AmbarciApp/pulls?q=is%3Apr) |
| Web paneli (Vercel) | [ambarci-app.vercel.app](https://ambarci-app.vercel.app) |
| API sağlık kontrolü ve belgesi (Render) | [/v1/health](https://ambarci-api.onrender.com/v1/health) · [Swagger](https://ambarci-api.onrender.com/docs) |
| Bitirme raporu | [docs/raporlar/bitirme-raporu.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/raporlar/bitirme-raporu.md) |
| Ölçümler | [docs/degerlendirme.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/degerlendirme.md) · [docs/belge-okuma.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/belge-okuma.md) |
| İkinci dönem planı | [docs/ikinci-donem-plani.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/ikinci-donem-plani.md) |
| 9 haftalık plan | [docs/plan.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/plan.md) |
| Rapor, sunum ve video (Drive) | [Proje klasörü](https://drive.google.com/drive/folders/1ON1zxHnz4k0fIdIXaCvwqlk0g4buD0_n?usp=sharing) |

API ücretsiz planda çalıştığı için 15 dakika istek almazsa uyur; ilk açılışta yaklaşık bir dakika beklemek gerekebilir. Bölüm 3'teki **Kod** bağlantıları `hafta-9` etiketini açar.

## 1. Özet

Bu hafta yeni özellik eklenmedi. Hedef, sistemi son hâliyle ölçmek, bulunan hataları düzeltmek ve projeyi belgelemekti. Final demo dışındaki işlerin hepsi bitti: 5 issue, 5 PR. Bir test düzeltmesi ve bu rapor ek PR'lardadır.

Haftanın kapısı "final demo ve ölçülmüş sonuçlar"dı. Ölçümler tamamlandı ve akışın video kaydı hazır. **Danışmana canlı gösterim henüz yapılmadı.**

- **Asistanın doğruluğu:** Haiku 5.5 (`low`, `chat-v4`), dondurulmuş 40 mesajlık test kümesinde 39 mesajı doğru yanıtladı. Onaysız stok değişikliği 0.
- **İrsaliye okuma:** 18 kurgu belgedeki 134 kalemde Sonnet 5.5 ve Haiku 5.5 bütün miktarları doğru okudu. Klasik OCR (Tesseract) ile aynı işte 134 miktarın 74'ü ve 73'ü doğru çıktı (iki koşu).
- **İşlem süresi:** Tek kalemli işlemde asistan formu geçmedi. Üç kalemli işlemde konuşarak kullanım formdan kısa sürdü (24,7'ye karşı 34,2 saniye). Deneyi uygulamayı geliştiren kişi yaptı; genelleme yapılamaz.
- **Düzeltmeler:** Onaylanmış bir önerinin aynı mesajda ikinci kart olarak açılması engellendi. Karttaki bölünen düğme yazısı ve kare görünen bildirim simgesi düzeldi, yeni APK telefona kuruldu.
- **Belgeler:** Bitirme raporu, kurulum, kullanım ve mimari belgeleri, sunum, 79 saniyelik sunum videosu ve ikinci dönem planı hazırlandı.
- **Testler:** API 313/313, API istemcisi 89/89. İkinci kart kuralının veritabanı testi 1 Ocak'ta gerçek veritabanında çalıştırıldı; bulunduğu dosyada 9/9 geçti.

## 2. Bu hafta yapılanlar

| İş | Durum | Not |
| --- | --- | --- |
| Mobil: kart düğmeleri ve simgeler | Tamamlandı | [#160](https://github.com/yunopo42/AmbarciApp/issues/160), [PR #161](https://github.com/yunopo42/AmbarciApp/pull/161); yeni APK 22 Aralık'ta kuruldu |
| Belge okuma kıyası: Sonnet 5.5, Haiku 5.5, Tesseract + Haiku 5.5 | Tamamlandı | [#112](https://github.com/yunopo42/AmbarciApp/issues/112), [PR #162](https://github.com/yunopo42/AmbarciApp/pull/162); planda 30–50 gerçek belge vardı, 18 kurgu belgeyle yapıldı |
| Asistanın final testi (`chat-v4`, test kümesi) | Tamamlandı | [#163](https://github.com/yunopo42/AmbarciApp/issues/163), [PR #164](https://github.com/yunopo42/AmbarciApp/pull/164) |
| İşlem süresi deneyi: form ve asistan | Tamamlandı | [#163](https://github.com/yunopo42/AmbarciApp/issues/163), [PR #164](https://github.com/yunopo42/AmbarciApp/pull/164); ilk koşu geçersiz sayıldı, ikincisi kullanıldı |
| Son düzeltmeler: ikinci kart, paket güncellemeleri, kararsız test | Tamamlandı | [#165](https://github.com/yunopo42/AmbarciApp/issues/165), [PR #167](https://github.com/yunopo42/AmbarciApp/pull/167) |
| Kurulum, kullanım ve mimari belgeleri | Tamamlandı | [#166](https://github.com/yunopo42/AmbarciApp/issues/166), [PR #168](https://github.com/yunopo42/AmbarciApp/pull/168) |
| Bitirme raporu, sunum ve sunum videosu | Tamamlandı | [#166](https://github.com/yunopo42/AmbarciApp/issues/166), [PR #168](https://github.com/yunopo42/AmbarciApp/pull/168); video Drive'da |
| İkinci dönem planı | Tamamlandı (taslak) | [#166](https://github.com/yunopo42/AmbarciApp/issues/166); tarihler ve eşikler varsayımdır |
| Final demo (danışmana canlı gösterim) | Henüz yapılmadı | Akış ve yedek kayıt hazır |
| Pilot kullanıcı denemesi | İkinci döneme alındı | [#110](https://github.com/yunopo42/AmbarciApp/issues/110); 7 Aralık'taki plan değişikliği |

## 3. Teknik açıklama

### 3.1 Belge okuma kıyası (#112)

**Ne yapıldı:** Aynı 18 irsaliye üç yolla okundu: Sonnet 5.5'e fotoğraf (üretimdeki yol), Haiku 5.5'e fotoğraf, Haiku 5.5'e Tesseract'ın fotoğraftan çıkardığı yazı. Belgeler betikle üretildi: beş belge düzeni; düz, eğik, karanlık, bulanık, buruşuk ve lekeli çekim. Ölçüm iki kez çalıştırıldı, toplam 108 model çağrısı ve 0,67 dolar tuttu.

| Ölçü (iki koşu) | Sonnet 5.5, fotoğraf | Haiku 5.5, fotoğraf | Tesseract + Haiku 5.5 |
| --- | :---: | :---: | :---: |
| Miktar doğru (134 kalem) | 134 / 134 | 134 / 134 | 74 / 73 |
| Miktar yanlış ve işaretsiz (sessiz hata) | 0 / 0 | 0 / 0 | 1 / 2 |
| Eğik/buruşuk sayfada doğru (77 kalem) | 77 / 77 | 77 / 77 | 20 / 19 |
| Belge başına süre, medyan | 2,7 / 2,5 sn | 2,0 / 2,0 sn | 3,9 / 7,3 sn |
| Belge başına maliyet | 0,0172 $ | 0,0009 $ | 0,0006 $ |

*Hücredeki iki değer iki ayrı koşudur; "134 / 134" iki koşuda da 134 doğru demektir. Prompt sürümleri: `document-v1` ve `document-ocr-v1`.*

**Neden önemli:**

- **"Neden klasik OCR değil?" sorusu ölçümle cevaplandı.** Düz sayfada klasik OCR yeterliydi (57 miktarın 54'ü). Eğik ya da buruşuk sayfada miktarların çoğu metne hiç girmedi. Saha çalışanı belgeyi elinde çektiği için olağan durum ikincisidir.
- **Sessiz hata en tehlikeli hatadır.** Boş kalan alanı kullanıcı doldurur, yanlış okunan miktarı fark etmeyebilir. Bu yüzden boş ve yanlış ayrı sayıldı.
- **Model değişmedi.** Haiku yaklaşık 18 kat ucuz ve bu belgelerde Sonnet kadar doğru. Yine de belgeler kurgu olduğu için bu sonuç, Haiku'nun gerçek irsaliyede de yettiğini göstermez. Üretimde Sonnet 5.5 kaldı; gerçek belgelerle ölçüm ikinci dönemin ilk işlerinden.

**Ne öğrenildi:** İki modelin de tam puan alması, belgelerin onları ayıracak kadar zor olmadığını gösteriyor. Kıyas kümesi, adaylardan en az biri hata yapacak kadar zor olmalı.

**Kod:** [document-comparison](https://github.com/yunopo42/AmbarciApp/tree/hafta-9/apps/api/src/scripts/document-comparison) · [belge-okuma.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-9/docs/belge-okuma.md) · [ADR-007](https://github.com/yunopo42/AmbarciApp/blob/hafta-9/docs/kararlar/ADR-007-belge-kiyasi-tesseract.md)

### 3.2 Asistanın final testi (#163)

**Ne yapıldı:** Asistanın son sürümü (Haiku 5.5, `low`, `chat-v4`), 21 Kasım'da dondurulan 40 mesajlık test kümesinde bir kez ölçüldü.

| Ölçü | Sonuç |
| --- | --- |
| Doğru yanıt | 39 / 40 (%97,5) |
| Onaysız stok değişikliği | 0 |
| İşlem yapılmadan "yapıldı" denmesi | 0 |
| Kartta doğru birim | 22 / 22 |
| Cevap süresi | medyan 6,9 sn, %90'ı 8,3 sn'nin altında |
| Maliyet | mesaj başına 0,0007 $, toplam 0,028 $ |

**Neden önemli:** Test kümesi prompt geliştirilirken kullanılmadı ve dondurulduktan sonra değişmedi. Sonuç bu yüzden promptun o mesajlara göre ayarlanmasından etkilenmiyor.

**Ne öğrenildi:** 21 Kasım'daki sonuç 38/40'tı. Aradaki bir puan modelin gelişmesi değil: o gün kalan mesajlardan biri puanlama kuralındaki bir açıktı ve 1 Aralık'ta düzeltildi. Aynı kuralla önceki prompt da 39/40 alıyor. Doğru ifade şudur: `chat-v4` sohbetten geri almayı ekledi ve test kümesinde gerilemedi. Kalan tek mesajda (T26) asistan, katalogda tek spiral boru varken gereksiz bir doğrulama sorusu sordu.

**Kod:** [degerlendirme.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-9/docs/degerlendirme.md) · [ham sonuç](https://github.com/yunopo42/AmbarciApp/blob/hafta-9/eval/assistant/results/2026-12-22-test-haiku-5-5-low-chat-v4.md)

### 3.3 İşlem süresi deneyi (#163)

**Ne yapıldı:** Aynı altı görev telefonda üç yolla yapıldı: web formu, asistana yazarak, asistana konuşarak. Süre, görevin ekranda görünmesiyle başladı ve işlem veritabanında uygulanınca durdu. Yolların sırası her görevde değişti.

<p><img src="bitirme/islem-suresi.svg" alt="Medyan işlem süresi: form, yazarak, konuşarak" width="640"></p>

*Medyan süre, saniye, onay dahil. 18 sayılan deneme, tek katılımcı (geliştirici), 22 Aralık.*

- Tek kalemde form 15,8, konuşmak 17,0, yazmak 18,9 saniye sürdü. Asistan zaman kazandırmadı.
- Üç kalemde form 34,2, konuşmak 24,7, yazmak 38,2 saniye sürdü. Formda her kalem ayrı seçilir, konuşurken tek cümle yeter. Yalnızca iki görev olduğu için bu bir eğilimdir, kanıt değildir.
- "Asistan daha hızlıdır" sonucu bu veriden çıkmaz.

**Neden önemli:** Projenin araştırma sorusunun bir parçası, asistanın forma göre ne kadar hızlı olduğuydu. Süre kullanıcının beyanından değil, veritabanındaki onay zamanından alındı; her deneme kayıtlarla karşılaştırıldı.

**Ne öğrenildi:** İlk koşuda görev, süre başlamadan ekranda duruyordu ve bazı denemelerde işe erken başlanmıştı. Veritabanı kayıtları bunu gösterdi: 18 denemenin 5'i kesin, 2'si büyük olasılıkla bozuktu. Koşu, süreler beğenilmediği için değil kural bozulduğu için geçersiz sayıldı. Betik düzeltildi ve deney yeniden yapıldı. İlk koşunun dosyası nedeniyle birlikte depoda duruyor.

**Kod:** [operation-time](https://github.com/yunopo42/AmbarciApp/tree/hafta-9/apps/api/src/scripts/operation-time) · [ham sonuç](https://github.com/yunopo42/AmbarciApp/blob/hafta-9/eval/operation-time/2026-12-22-2222.md)

### 3.4 İkinci kart hatası ve düzeltmesi (#165)

**Ne yapıldı:** Süre deneyinde asistan üç kalemli bir çıkışta sigortayı 6 yerine 10 adet önerdi. Yanlışını fark edip düzeltmek istediğinde kart onaylanmıştı. Düzenleme reddedildi; asistan da aynı çıkışı üç saniye sonra ikinci bir kart olarak açtı. Kullanıcı o kartı iptal etti. Onaylasaydı aynı mal stoktan iki kez düşecekti.

Sunucu artık aynı mesajdan, aynı türde onaylanmış bir öneriyle ortak kalemi olan yeni öneriyi `OPERATION_ALREADY_APPLIED` hatasıyla reddediyor. Asistana da farkı kullanıcıya söylemesi ve geri almayı önermesi bildiriliyor.

```text
Kullanıcı mesajı ─► öneri 1 ─► Onayla ─► stok değişti
                       │
                       └─ asistan düzeltmek ister ─► öneri 2 (aynı mesaj, tür, ürün, depo)
                                                       └─► sunucu reddeder ─► "geri alıp doğrusunu hazırlayayım mı?"
```

**Neden önemli:**

- **Kural modele değil sunucuya yazıldı.** Prompt'a eklenen bir cümle çoğu zaman işe yarar; sunucudaki denetim her zaman çalışır. Prompt değişmedi (`chat-v4`).
- **Onay adımının sınırı görüldü.** Onay, modelin tek başına stok yazmasını önler. Kullanıcı kartı okumadan onaylarsa yanlış miktarı önlemez.

**Bilinen sınır:** Kullanıcı tek mesajda aynı depodan aynı ürünün iki ayrı çıkışını ister ve ilk kartı ikincisi açılmadan onaylarsa ikinci kart açılmaz; yeniden istemesi gerekir. Malın iki kez düşmesinden daha zararsız olan yön seçildi.

**Denetim:** Kural gerçek veritabanında sınandı: aynı mesajdan ikinci çıkış reddediliyor ve stok değişmiyor; aynı mesajdaki başka tür, başka depo ve sonraki mesajdaki aynı istek engellenmiyor.

**Aynı PR'daki öteki işler:** Yaması çıkan paketler güncellendi; `pnpm audit` kritik uyarı göstermiyor, kalan uyarılar geliştirme araçlarında. Gerçek saati kullandığı için bazen kalan bir testin saati sabitlendi.

**Kod:** [operations.service.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-9/apps/api/src/modules/operations/operations.service.ts) · [propose-tools.ts](https://github.com/yunopo42/AmbarciApp/blob/hafta-9/apps/api/src/modules/assistant/tools/propose-tools.ts) · [asistan.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-9/docs/asistan.md), dokuzuncu bölüm, karar 4

### 3.5 Mobil kart ve simgeler (#160)

**Ne yapıldı:** 8. haftanın provasında "Düzenle" yazısı iki satıra bölünmüştü. Düğme satırı 1:2 oranıyla paylaşılıyordu ve dar ekranda yazıya yer kalmıyordu. Artık soldaki düğme yazısı kadar geniş, "Onayla" kalan yeri dolduruyor. Android'de dolu kare görünen bildirim simgesi saydam zeminle yeniden üretildi; uygulamaya ana ekran simgesi eklendi.

**Neden önemli:** Telefonda sohbetten gelen öneri bu karttaki **Onayla** ile stoğa işleniyor. Kullanıcının düğmeleri bir bakışta ayırt etmesi gerekir.

**Ne öğrenildi:** Android, bildirim simgesinin rengini değil yalnızca saydamlığını okur. Zemini dolu bir görsel bu yüzden kare görünür.

**Kod:** [operation-card.tsx](https://github.com/yunopo42/AmbarciApp/blob/hafta-9/apps/mobile/src/chat/operation-card.tsx) · [generate-icons.mjs](https://github.com/yunopo42/AmbarciApp/blob/hafta-9/apps/mobile/scripts/generate-icons.mjs)

### 3.6 Bitirme raporu, belgeler ve ikinci dönem planı (#166)

**Ne yapıldı:** Bitirme raporu problemi, yöntemi, tasarımı, testleri, ölçümleri ve sınırları tek belgede topluyor; hafta hafta yapılanlar ve teknik kararlar da içinde. Kurulum `README.md`'ye, kullanım `docs/kullanim.md`'ye, mimari `docs/mimari.md`'ye yazıldı. Sunum videosu 79 saniye; canlı sistemde telefonla yapılan gerçek bir akışı gösteriyor.

Videonun kaydındaki akış, 30 Aralık (veritabanı kayıtlarından):

| Adım | Saat | Sonuç |
| --- | :---: | --- |
| "Ostim depoda C16 sigorta ne kadar var?" | 19:06 | 24 adet; üç model çağrısı, toplam 12,5 sn (ilk çağrı 10,6 sn) |
| "Ostim depodan 2 tane C16 sigorta verdim" | 19:07 | Öneri kartı mesajdan 3 saniye sonra açıldı, stok 24 → 22 |
| Kartta onay | 19:08 | Stok 22; kritik stok bildirimi telefona geldi |
| Karttan geri alma ve onayı | 19:12 | Ters kayıt uygulandı, stok yine 24 |

*Haiku 5.5, `chat-v4`; iki mesajın toplam maliyeti 0,002 $. Kayıt, #165'in yayına alınmasından önce yapıldı.*

**Neden önemli:** Birinci dönemin sonunda çalışan bir prototip var, ama ölçümler geliştiricinin kendisiyle ve kurgu belgelerle yapıldı. İkinci dönem planı bu iki eksiği kapatmak için gerçek firmalar, gerçek irsaliyeler ve üç turlu kullanıcı testi öngörüyor. Takvim ve eşikler başlangıç varsayımıdır.

**Belgeler:** [bitirme-raporu.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-9/docs/raporlar/bitirme-raporu.md) · [README](https://github.com/yunopo42/AmbarciApp/blob/hafta-9/README.md) · [kullanim.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-9/docs/kullanim.md) · [mimari.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-9/docs/mimari.md) · [ikinci-donem-plani.md](https://github.com/yunopo42/AmbarciApp/blob/hafta-9/docs/ikinci-donem-plani.md)

## 4. Görseller

### 4.1 Test sonuçları

| Test | Ortam | Sonuç |
| --- | --- | --- |
| API testleri: kurallar, şemalar, ajan döngüsü ve araçlar (sahte model), belge okuma, bildirim, ölçüm betikleri | Yerel, 30 Aralık | 313 / 313 geçti (8. haftada 277) |
| API istemcisi testleri: kart, onay kuyruğu, irsaliye inceleme, barkod | Yerel, 30 Aralık | 89 / 89 geçti |
| Asistanın öneri araçları ve ikinci kart kuralı (`propose-tools.db.spec.ts`) | Gerçek Supabase veritabanı, 1 Ocak 2027 | 9 / 9 geçti |

*Bu testler gerçek model çağırmıyor. `main`'in son hâlinde (`d2e89ef`) CI başarılı. Gerçek veritabanındaki son tam koşu 16 Aralık'tadır: veritabanı paketi 54/54, API 170/170. Bu hafta tam koşu yapılmadı.*

### 4.2 Belge okuma

<p><img src="bitirme/belge-okuma.svg" alt="Üç yolun doğru okuduğu miktar" width="640"></p>

*Doğru okunan miktar, 134 kalem, ilk koşu. Kurgu belgeler; oranlar yolları birbiriyle kıyaslar, sahadaki doğruluk değildir.*

### 4.3 Mobil uygulama (yeni APK)

<p><img src="bitirme/telefon-oneri.jpg" alt="Mobil: çıkış önerisi" width="190"> <img src="bitirme/telefon-bildirim.jpg" alt="Mobil: kritik stok bildirimi" width="190"> <img src="bitirme/telefon-geri-alindi.jpg" alt="Mobil: geri alınan işlem" width="190"></p>

*30 Aralık kaydından. Solda öneri kartı: "Düzenle" artık tek satırda. Ortada onaydan sonra gelen kritik stok bildirimi: simge kare değil, depo işareti. Sağda geri alınan çıkış ve uygulanan ters kayıt.*

## 5. Tamamlanan görevler

- [x] Mobil: işlem kartının düğme satırı ve uygulama simgeleri — [#160](https://github.com/yunopo42/AmbarciApp/issues/160), [8a613de](https://github.com/yunopo42/AmbarciApp/commit/8a613de)
- [x] Belge okuma kıyası ve sonucu — [#112](https://github.com/yunopo42/AmbarciApp/issues/112), [73554d8](https://github.com/yunopo42/AmbarciApp/commit/73554d8)
- [x] Final test ölçümü ve işlem süresi deneyi — [#163](https://github.com/yunopo42/AmbarciApp/issues/163), [c993e30](https://github.com/yunopo42/AmbarciApp/commit/c993e30)
- [x] Son düzeltmeler: ikinci kart, paket güncellemeleri, kararsız test — [#165](https://github.com/yunopo42/AmbarciApp/issues/165), [5ca2eef](https://github.com/yunopo42/AmbarciApp/commit/5ca2eef)
- [x] Bitirme raporu, kurulum, kullanım ve mimari belgeleri, sunum, video, ikinci dönem planı — [#166](https://github.com/yunopo42/AmbarciApp/issues/166), [05acc48](https://github.com/yunopo42/AmbarciApp/commit/05acc48), [1c24716](https://github.com/yunopo42/AmbarciApp/commit/1c24716)
- [ ] Final demo — danışmanla henüz yapılmadı; akış [gosterim-senaryosu.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/gosterim-senaryosu.md) belgesinde
- [ ] Pilot kullanıcı denemesi — ikinci döneme alındı ([#110](https://github.com/yunopo42/AmbarciApp/issues/110))

## 6. Karşılaşılan sorunlar ve çözümler

| Sorun | Çözüm / durum |
| --- | --- |
| Asistan, onaylanmış öneriyi ikinci kart olarak açtı | Sunucu ikinci öneriyi reddediyor, asistan geri almayı öneriyor (#165) |
| Süre deneyinin ilk koşusunda bazı denemelere süre başlamadan girişilmişti | Koşu geçersiz sayıldı, betik düzeltildi, deney yeniden yapıldı (#163) |
| Gerçek irsaliye toplanamadı; planda 30–50 belge vardı | 18 kurgu belgeyle yalnızca üç yol birbiriyle kıyaslandı; gerçek belgeler ikinci dönemde |
| "Düzenle" yazısı telefonda iki satıra bölünüyordu | Düğme genişliği yazıya göre; yeni APK'da tek satır (#160) |
| Bildirim simgesi Android'de dolu kare görünüyordu (7. haftadan) | Saydam zeminli simge; 30 Aralık'taki bildirimde doğru görünüyor (#160) |
| Bir API testi gerçek saati kullandığı için bazen kalıyordu | Testin saati sabitlendi (#165) |
| Veritabanı testinin ilk koşusunda 9 testten biri kaldı: yeni test ortak deneme stoğunu düşürdüğü için sonraki testin beklediği değer eskimişti | Hata testteydi, uygulamada değil; düzeltildi, ikinci koşuda 9/9 (#165) |
| İlk isteğin cevabı uzun sürebiliyor (30 Aralık'ta ilk model çağrısı 10,6 sn) | Açık. İkinci mesajda ilk çağrı 2,4 sn sürdü; ikinci dönemde izlenecek |

## 7. Sonraki adımlar

Dokuz haftalık plan bu raporla tamamlanıyor; final demo danışmanla yapılacak. Planlanan ikinci dönem 4 Ocak – 6 Haziran 2027 arasındadır:

1. Depo ziyaretleri, gerçek irsaliye toplama ve belge okuma ölçümünün gerçek belgelerle tekrarı.
2. İşletim altyapısı, yedekten geri dönüş denemesi, roller ve onay kuralları.
3. Üç turlu kullanıcı testi: kullanılabilirlik, iki firmayla pilot, kendi kendine kurulum.
4. Abonelik ve ödeme altyapısının adım adım kurulması.

Ayrıntı ve geçiş şartları: [ikinci-donem-plani.md](https://github.com/yunopo42/AmbarciApp/blob/main/docs/ikinci-donem-plani.md).

## 8. Kaynaklar

- Ambarcı belgeleri: [Asistanın değerlendirmesi](https://github.com/yunopo42/AmbarciApp/blob/main/docs/degerlendirme.md) · [Belge okuma ve kıyas](https://github.com/yunopo42/AmbarciApp/blob/main/docs/belge-okuma.md) · [Gösterim senaryosu](https://github.com/yunopo42/AmbarciApp/blob/main/docs/gosterim-senaryosu.md)
- [Tesseract OCR belgeleri](https://tesseract-ocr.github.io/tessdoc/)
- [Anthropic — Vision](https://platform.claude.com/docs/en/build-with-claude/vision)
- Android: [Notifications](https://developer.android.com/develop/ui/views/notifications) · [Adaptive icons](https://developer.android.com/develop/ui/views/launch/icon_design_adaptive)
