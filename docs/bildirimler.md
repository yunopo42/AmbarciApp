# Push bildirimleri ve outbox worker'ı (#106)

İki bildirim var:

1. **Kritik stok:** bir ürün bir depoda kritik eşiğin (`products.min_stock`) altına ilk düştüğünde şirketin aktif
   yöneticilerine gider. Bildirime dokununca ürün ekranı açılır; birden fazla ürün düştüyse stok listesi açılır.
2. **Onay hatırlatması:** sohbetten açılan öneri 10 dakikadır onay bekliyorsa, öneriyi açan kişiye bir kez gider.
   Dokununca önerinin açıldığı sohbet açılır.

Stok kodu bildirim göndermez, yalnızca olay yazar (mimari değişmez 8). Bildirimi, olayları okuyan worker gönderir.

```
Onay transaction'ı (OperationsService.confirm)
   └─ outbox_events: operation.applied { operationId, type, stock: [{ warehouseId, productId, before, after }] }
Sohbet önerisi (proposeFromChat, sohbetten ters kayıt)
   └─ outbox_events: operation.proposed { operationId, type }

API süreci içindeki worker (NotificationsRunner, 5 saniyede bir)
   └─ OutboxWorker: sıradaki olayı FOR UPDATE SKIP LOCKED ile kilitle
        ├─ operation.applied  → eşiği geçen satırlar (SQL, NUMERIC) → yöneticilerin cihazları → PushProvider (Expo)
        ├─ operation.proposed → pg-boss: 10. dakikaya "proposal-reminder" işi
        └─ başarı: processed_at; hata: attempts + 1, last_error, available_at ileri (1, 2, 4, 8 dk), en fazla 5 deneme

pg-boss işi (10. dakika)
   └─ öneri hâlâ onay bekliyor ve süresi dolmadı mı? → açan kişinin cihazları → PushProvider (Expo)

Expo push servisi → Firebase (Android) / APNs (iOS) → telefon
```

## Olaylar

| Olay | Kim yazar | Ne zaman | Yük |
| --- | --- | --- | --- |
| `operation.applied` | `OperationsService.confirm` | İşlem onaylanınca, aynı transaction'da (3. haftadan beri) | `operationId`, `type`, `stock`: depo-ürün başına `before` ve `after` (#106'dan beri) |
| `operation.proposed` | `OperationsService` (sohbet önerisi ve sohbetten ters kayıt) | Öneri açılınca, aynı transaction'da (#106) | `operationId`, `type` |

Olay, yazıldığı transaction'la birlikte vardır: işlem geri alınırsa (hata, yetersiz stok) olay da yazılmamış olur,
yani gerçekleşmemiş bir işlem için bildirim gitmez. Ekrandan ya da irsaliyeden açılan işlemler `operation.proposed`
yazmaz: süreleri dolmaz, hatırlatmaya gerek yok.

## Kararlar

1. **Eşik geçişi, o anki stok değil.** Kritik stok bildirimi, ürün eşiğin altına *ilk düştüğünde* gider: önceki
   miktar eşikte ya da üstünde, sonraki altında. Zaten altındayken biraz daha düşmesi yeniden bildirim göndermez;
   yoksa kritik ürünün her çıkışında yöneticiye bildirim giderdi. Önceki ve sonraki miktar onay transaction'ında
   hareketlerden SQL'le okunur ve olaya yazılır. Worker stoğu yeniden okumaz: arada başka işlem olmuş olabilir,
   hangi işlemin eşiği geçirdiği kaybolurdu. Karşılaştırma SQL'de NUMERIC ile yapılır (`CatalogRepository.findThresholdCrossings`,
   ADR-003); JS `number` yok. Eşik, ürünün o anki eşiğidir.
2. **Ters kayıt ve sayım da sayılır.** Stoğu düşüren her onay aynı olayı yazar. Bir girişin geri alınması ya da
   noksan çıkan sayım eşiği geçirirse bildirim gider (testte var).
3. **Bildirim tek gönderimde toplanır.** Bir işlem birden fazla ürünü eşiğin altına indirirse yöneticiye tek bildirim
   gider: ilk üç ürün adıyla, gerisi sayıyla.
4. **Aynı olay iki kez işlenmez.** Her olay kendi transaction'ında işlenir: satır `FOR UPDATE SKIP LOCKED` ile
   kilitlenir, bildirim gönderilir, `processed_at` yazılır. İkinci bir worker (ör. yerelde açık bir API) kilitli
   olayı atlar, işlenmiş olayı hiç almaz. Sınır: bildirim gittikten sonra, `processed_at` yazılmadan süreç ölürse
   olay yeniden işlenir ve bildirim ikinci kez gidebilir. Pencere tek bir COMMIT kadardır; teslim "en az bir kez".
5. **Hata ve tekrar.** Expo'ya ulaşılamazsa olay işlenmemiş kalır, `attempts` artar, `last_error` yazılır ve bir
   sonraki deneme ileri atılır (1, 2, 4, 8 dakika). Beş denemeden sonra olay bir daha alınmaz; `last_error`'da nedeni
   kalır. Tek bir cihazın hatası (ör. mesaj çok büyük) olayı yeniden denetmez: aynı istekteki diğer cihazlara gitmiş
   bildirim tekrar gitmesin. Expo "cihaz kayıtlı değil" derse (uygulama silinmiş, izin kaldırılmış) token silinir.
6. **Eski olaylar bildirimsiz işlenir (karar, 1 Aralık).** 3. haftadan beri yazılan ama okunmayan olayların (canlıda
   50) yükünde önceki ve sonraki miktar yok. Eşik sorgusunda NULL ile karşılaştırma doğru dönmediği için bu olaylar
   hiç eşleşmez; worker ilk açılışta onları bildirim göndermeden işlenmiş sayar. Elle SQL gerekmedi; migration ile
   deploy arasında eski kodun yazdığı olaylar da aynı yoldan geçer. Seçenek olarak tek seferlik bir UPDATE vardı.
7. **Hatırlatma pg-boss'ta gecikmeli iş.** `operation.proposed` olayı işlenince pg-boss'a önerinin açılışından 10
   dakika sonraya bir iş kurulur. İşin kimliği işlemin kimliğidir: aynı öneri için ikinci iş kurulmaz. İş çalışınca
   önerinin hâlâ onay bekleyip beklemediği ve süresinin dolup dolmadığı veritabanından yeniden okunur; onaylanmış,
   iptal edilmiş ya da süresi dolmuş öneri için bildirim gitmez. Açan kişi şirketten çıkarıldıysa da gitmez. İş
   veritabanında durduğu için API yeniden başlasa (deploy) da kaybolmaz.
8. **pg-boss kendi şemasını kurar (karar, 1 Aralık).** Tablolar `pgboss` şemasındadır ve uygulama ilk açılışta
   kurulur; sürüm yükseltmelerini pg-boss kendisi yapar. Kurulum SQL'i canlıdan önce SQL Editor'de
   `BEGIN … ROLLBACK` ile denenir (aşağıda). Seçenek olarak SQL'i drizzle migration'ına koymak vardı; o zaman her pg-boss
   sürümünde migration'ı elle yazmak gerekirdi.
   - **pgboss tablolarında RLS yok, gerekmiyor.** Supabase SQL Editor denemede "RLS açılmamış tablo" uyarısı verir.
     İstemciler (anon, authenticated) bu tablolara iki yoldan ulaşamaz: Supabase'in Data API'si yalnızca yayınlanan
     şemaları (`public`) açar, `pgboss` yayınlanmaz; yeni şemada da istemci rollerinin kullanım (USAGE) yetkisi yoktur.
     Şema kurulunca bu yetki salt okunur bir sorguyla kontrol edilir. RLS açmak pg-boss'u değiştirmek olurdu; tablo
     sahibi (postgres) RLS'den zaten etkilenmez, yani koruma eklemezdi.
9. **Küçük bağlantı havuzu.** Supabase'in oturum havuzunda bağlantı sayısı sınırlı. API'nin havuzu 5, pg-boss 2
   bağlantı açar. pg-boss `pg` sürücüsünü kullanır; Supabase'in sertifikası Node'un güvendiği köklerde olmadığı için
   bağlantı postgres.js'teki gibi şifreli ama sertifika doğrulamasızdır (`pgBossConnection`).
10. **Dış servisler portta.** `PushProvider` (Expo, `adapters/expo-push.provider.ts`) ve `ReminderScheduler`
    (pg-boss, `adapters/pg-boss.queue.ts`). Testlerde ikisi de sahte sürümle değişir. Expo'ya istek `fetch` ile
    gider: Expo'nun sunucu SDK'sı eklenmedi.
11. **Token şirket üyeliğine bağlı (karar, 1 Aralık).** Ayrıntı: [veritabani.md](veritabani.md). Uygulama aktif şirket
    için kaydeder; bildirim başka bir şirketten geldiyse uygulama dokununca o şirkete geçer.
12. **Testlerde worker kapalı.** Testler canlı Supabase'i kullanır. Açık bir worker başka şirketlerin olaylarını
    işleyip gerçek bildirim gönderebilirdi. Bu yüzden `WORKER_ENABLED`, testte varsayılan olarak `false`; testler
    worker'ı kendi şirketleriyle sınırlı olarak doğrudan çağırır. Açılış stoğu betiği ve OpenAPI üretimi de worker'ı
    açmaz.

## Render uyku kısıtı

Render Free, 15 dakika istek almayan servisi uyutur; worker API ile aynı süreçte olduğu için uykuda olay işlenmez.

- **Kritik stok:** işlem onay isteğiyle gelir, yani servis o anda uyanıktır; olay birkaç saniye içinde işlenir.
- **Hatırlatma:** öneri bir sohbet isteğiyle açılır. Servis o istekten sonra en az 15 dakika uyanık kalır; hatırlatma
  bu yüzden 10. dakikada (süre 30 dakikada doluyor). Arada başka istek gelmezse de 10. dakika uyku başlamadan önce.
- Servis uyurken iş kaçmaz: olaylar ve pg-boss işleri veritabanında bekler. Servis uyanınca biriken olaylar sırayla
  işlenir; süresi dolmuş öneri için hatırlatma gitmez.
- Ücretli plana geçilirse (öğrenci kararı) servis uyumaz; kod değişmez.

## Mobil

- Girişten sonra izin hiç sorulmamışsa önce ne için istendiğini anlatan bir pencere çıkar ("İzin ver" / "Şimdi
  değil"). Sistem izin penceresi ancak "İzin ver"den sonra açılır. Pencere bir kez gösterilir. "Sorulmamış" kararı
  `canAskAgain`'e bakar, `status`'a değil: Android 13+ üzerinde izin hiç sorulmamışken `expo-notifications` "denied"
  döner. İlk sürüm "undetermined" beklediği için telefonda pencere hiç açılmadı (telefon denemesinde bulundu).
- İzin verilirse Expo token'ı alınır ve `PUT /v1/notifications/push-token` ile aktif şirket için kaydedilir (her
  açılışta ve şirket değişince: token değişebilir).
- İzin verilmezse uygulama eskisi gibi çalışır; bildirim gelmez.
- Hesap ekranında "Bu telefona bildirim gönder" anahtarı var (#148). Anahtar gerçek durumu gösterir: izin verilmiş ve
  telefon API'de kayıtlıysa açıktır. Kapatınca kayıt `DELETE` ile bütün şirketlerden silinir ve bu hesap için açılışta
  yeniden yapılmaz (tercih yalnızca telefonda durur). Açınca gerekiyorsa izin istenir ve aktif şirket için kayıt yapılır;
  diğer şirketlerin kaydı o şirkete geçilince yapılır. İzin daha önce reddedildiyse telefonun ayarları açılır, dönünce
  kayıt kendiliğinden tamamlanır.
- Çıkışta `DELETE /v1/notifications/push-token` ile bu telefonun kaydı kullanıcının bütün şirketlerinden silinir.
  Ağ yoksa kayıt kalır; aynı telefonda başka biri giriş yapınca kayıt ona geçer. Silme isteği en fazla 5 saniye
  beklenir (#148): sunucu uykudaysa istek yine de gönderilmiş olur, kullanıcı uyanmasını beklemeden çıkar.
- Android bildirimi için Firebase anahtarı EAS'te durur (#103, `GOOGLE_SERVICES_JSON`); uygulama açılışta `default`
  adlı Android kanalını kurar, API bu kanala gönderir.

## Kurulum (canlı)

1. **Migration denemesi:** `0009_push_tokens.sql`'in içeriği Supabase SQL Editor'de `BEGIN; … ROLLBACK;` içinde
   çalıştırılır. Hata yoksa gerçek migration (`pnpm db:migrate`).
2. **pg-boss denemesi:** pg-boss'un kurulum SQL'i de aynı biçimde `BEGIN; … ROLLBACK;` ile denenir. SQL
   `getConstructionPlans('pgboss')` ile üretilir; şema uygulama ilk açıldığında kurulur.
3. Render'da yeni değişken gerekmez (`WORKER_ENABLED` tanımsızsa açık). Expo hesabında "push security" açıksa
   `EXPO_ACCESS_TOKEN` eklenir.
4. Yerelde `pnpm dev` worker'ı da açar ve Render'la aynı veritabanındaki olayları işler; istenmiyorsa `.env`'de
   `WORKER_ENABLED=false`.

## Testler

| Test | Ortam | Ne doğrular |
| --- | --- | --- |
| `apps/api/test/notifications.spec.ts` | CI | Bildirim metinleri ve verisi, Expo adaptörü (sahte fetch: 100'lük gruplar, "kayıtlı değil" token'ı, servis hatası), token şeması, ayarlar, pg-boss bağlantı ayarı, tekrar beklemesi |
| `apps/api/test-db/notifications.db.spec.ts` | Gerçek veritabanı | Olay yükünde önceki/sonraki miktar; eşik geçişi ve geçmeme (altındayken düşüş, artış, tam eşik); ters kayıt ve sayımla geçiş; aynı olay iki kez (iki worker aynı anda); başka şirketin yöneticisine, çalışana ve pasif yöneticiye gitmemesi; "kayıtlı değil" token'ın silinmesi; gönderim hatasında bekleme ve tek gönderim; eski biçimdeki olay; hatırlatmanın 10. dakikaya kurulması ve sohbetiyle gitmesi; onaylanmış, iptal edilmiş, süresi dolmuş öneri için gitmemesi; token uçları |
| `apps/api/test-db/propose-tools.db.spec.ts` | Gerçek veritabanı | Sohbet önerisinin transaction'ında tek bir `operation.proposed` olayı |

### Telefon denemesi (3 Aralık)

Birleşmeden önce, telefondaki uygulama bilgisayardaki API'ye bağlanarak, demo şirketinde (ABC Elektrik) yönetici
hesabıyla denendi ([ekran](raporlar/hafta-07/bildirimler.jpg)):

- **Kritik stok:** Ostim'de C16 sigorta 24 → 23 (eşik 24). Olay 6 saniyede işlendi, bildirim geldi, Expo makbuzu `ok`.
  Geri almalarda (23 → 24) bildirim gitmedi.
- **Hatırlatma:** sekiz pg-boss işi, 10. dakikadan en geç 15 saniye sonra çalıştı. Onaylanmış altı öneri için bildirim
  gitmedi; bekleyen iki öneri için birer bildirim geldi.
- **Dokunma:** kritik stok bildirimi (uygulama kapalıyken) ürün ekranını, hatırlatma önerinin sohbetini açtı.
- **Çıkış ve giriş:** çıkışta token silindi; yeniden girişte izin penceresi çıkmadan yeniden kaydedildi.
- **Bulunan üç hata:**
  1. İzin penceresi açılmıyordu (yukarıda, Mobil).
  2. Bildirim ilk iki denemede gelmedi: Expo kabul etti ama Firebase, hizmet hesabının mesaj gönderme rolü olmadığı için
     403 ile reddetti ([mobil-development-build.md](mobil-development-build.md)).
  3. Uygulama kapalıyken dokununca hedef ekran kayboluyordu: şirket yüklenmeden işlenen dokunma "başka şirket" sanılıp
     atılıyordu. Artık şirket yüklenene kadar bekletiliyor.

Denenmeyenler: birden fazla şirketi olan kullanıcıda başka şirketin bildirimine dokunma, iOS, Render'daki worker.

## Sınırlar

- **Bildirim simgesi APK'ya gömülüdür.** Android simgenin yalnızca saydamlığını okur; simge tanımlı olmadığı için
  21 Aralık 2026'dan önceki APK'larda dolu bir kare görünür. Simge ve rengi `app.json`'daki `expo-notifications`
  ayarında (#160); değişiklik yeni build ister.
- **Teslim "en az bir kez".** Karar 4'teki pencerede bildirim iki kez gidebilir.
- **Expo makbuzları kendiliğinden okunmuyor.** Expo isteği kabul ettiğinde bir "bilet" döner; bildirimin Firebase'e
  ulaşıp ulaşmadığı ayrı bir "makbuz" isteğiyle öğrenilir. Worker makbuzu sorgulamaz: Firebase tarafındaki bir hata
  olayı yeniden denetmez. Bilet kimliği API günlüğüne yazılır; gelmeyen bir bildirimin nedeni elle sorulabilir:
  `POST https://exp.host/--/api/v2/push/getReceipts`, gövde `{ "ids": ["<bilet>"] }`. Anahtar istemez.
- **Gecikme yeniden ölçülmedi.** Onay transaction'ına bir sorgu eklendi ([veritabani.md](veritabani.md)).
- **pg-boss otomatik testte çalışmıyor.** Testler `ReminderScheduler`'ı sahte sürümle değiştirir; pg-boss'un kendisi
  yalnızca telefon denemesinde doğrulandı.
- **Çıkış ağ yokken yapılırsa** token kaydı kalır (yukarıda).
