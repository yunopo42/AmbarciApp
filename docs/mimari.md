# Mimari

Sistemin nasıl kurulduğunun kısa özeti. Her bölümün ayrıntısı kendi belgesindedir.

<img src="raporlar/bitirme/mimari.svg" alt="Ambarcı mimarisi" width="820">

Mobil uygulama ve web paneli aynı REST API'yi kullanır. Veritabanına ve Claude'a yalnızca API bağlanır. Worker ayrı bir servis değildir, API ile aynı süreçte çalışır.

## Paketler

| Klasör | Görevi |
| --- | --- |
| `apps/api` | NestJS API ve worker |
| `apps/web` | Next.js yönetici paneli |
| `apps/mobile` | Expo saha uygulaması (Android) |
| `packages/shared` | Ortak Zod şemaları; API ve istemciler aynı kuralla doğrular |
| `packages/db` | Drizzle şeması, 10 migration, RLS testleri, demo verisi |
| `packages/api-client` | OpenAPI'den üretilen istemci; web ve mobilin ortak mantığı (işlem kartı, sohbet akışı, irsaliye inceleme) |

## API modülleri

API modüler monolittir. Bir modül başka modülün tablosuna doğrudan erişmez, servisini çağırır.

| Modül | Görevi | Belge |
| --- | --- | --- |
| `auth`, `organizations`, `account` | Oturum doğrulama, şirket, davet, rol, depo yetkisi, hesap silme | [veritabani.md](veritabani.md), [kvkk.md](kvkk.md) |
| `catalog`, `product-import` | Ürün, birim, cari; Excel/CSV içe aktarma | [katalog.md](katalog.md) |
| `inventory`, `operations`, `stock` | Depo, stok, işlemin açılması, onayı, geri alınması | [stok-islemleri.md](stok-islemleri.md) |
| `assistant`, `ai` | Ajan döngüsü ve araçlar; Claude çağrısı, bütçe, kayıt | [asistan.md](asistan.md) |
| `documents` | İrsaliye okuma ve ürün eşleştirme | [belge-okuma.md](belge-okuma.md) |
| `events`, `notifications` | Outbox okuma, bildirim ve hatırlatma | [bildirimler.md](bildirimler.md) |
| `audit`, `health` | Denetim kaydı, sağlık kontrolü | — |

## Bir mesajdan stok değişimine

<img src="raporlar/bitirme/oneri-ve-onay.svg" alt="Öneri ve onay sınırı" width="820">

1. Telefon mesajı `POST /v1/conversations/{id}/messages` ile gönderir, cevap SSE ile akar.
2. Ajan döngüsü modele mesajı ve 12 aracı verir. Model okuma araçlarıyla ürünü ve stoğu bulur. Bir mesajda en fazla 5 araç turu olur.
3. Model bir `propose_*` aracı çağırır. Sunucu girdiyi denetler ve `PENDING_CONFIRMATION` durumunda bir işlem yazar. Stok aynı kalır.
4. Telefon işlem kartını gösterir. Kullanıcı **Onayla**'ya basınca istek asistandan geçmeden `POST /v1/operations/{id}/confirm` ucuna gider.
5. API tek transaction'da işlemi ve stok satırlarını kilitler, yetkiyi ve miktarı yeniden denetler; hareketleri, stoğu, denetim kaydını ve olayı birlikte yazar.
6. Worker olayı okur, gerekiyorsa bildirim gönderir.

## Değişmeyen kurallar

- Asistanın stok yazan ya da işlem onaylayan bir aracı yoktur.
- Stok yalnızca onay ucunda, tek transaction'da değişir. Aynı onay iki kez gelse de stok bir kez değişir.
- Onaylanmış işlem silinmez; bağlı bir ters kayıtla geri alınır.
- Miktar ve para `NUMERIC` türüyle, SQL'de hesaplanır ([ADR-003](kararlar/ADR-003-ondalik-hesap-sql.md)).
- Şirkete ait her satır `organization_id` taşır. Şirket ve kullanıcı kimliği oturumdan alınır, model girdisinden alınmaz.
- Claude ve veritabanı anahtarları yalnızca API'dedir.

## Yayın

| Parça | Nerede | Not |
| --- | --- | --- |
| Web | Vercel | `main` dalından otomatik |
| API ve worker | Render | `main` dalından otomatik; ücretsiz planda 15 dakika sonra uyur |
| Veritabanı ve giriş | Supabase | Migration'lar elle uygulanır |
| Android APK'sı | EAS Build | `preview` profili, elle başlatılır |

Adımlar ve ortam değişkenleri: [yayin.md](yayin.md), [mobil-development-build.md](mobil-development-build.md). Teknoloji seçimlerinin gerekçeleri: [teknik-arastirma.md](teknik-arastirma.md) ve [kararlar/](kararlar).
