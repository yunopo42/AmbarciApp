# Ambarcı

Ambarcı, saha çalışanının telefonda yazarak, konuşarak ya da irsaliye fotoğrafı çekerek stok işlemi hazırladığı, yöneticinin web panelinden yönettiği çok şirketli bir stok takip sistemidir. Yapay zekâ asistanı işlemi yalnızca önerir; stok, kullanıcı öneriyi onayladığında değişir.

Bitirme projesidir (Senior Design Project). Birinci dönemin sonucu: [bitirme raporu](docs/raporlar/bitirme-raporu.md). Sıradaki adım: [ikinci dönem planı](docs/ikinci-donem-plani.md).

## Canlı bağlantılar

| | |
| --- | --- |
| Web paneli (Vercel) | [ambarci-app.vercel.app](https://ambarci-app.vercel.app) |
| API belgesi (Swagger) | [ambarci-api.onrender.com/docs](https://ambarci-api.onrender.com/docs) |
| API sağlık kontrolü (Render) | [ambarci-api.onrender.com/v1/health](https://ambarci-api.onrender.com/v1/health) |

API ücretsiz planda çalışır ve 15 dakika istek almazsa uyur; ilk istekte yaklaşık bir dakika beklemek gerekebilir.

## Neler yapılabiliyor

- **Asistan:** Türkçe yazıyla ya da sesle stok sorma; giriş, çıkış, transfer, sayım, fire ve geri alma önerisi.
- **İşlem kartı ve onay:** Stoğun önce → sonra hâli görünür. Onay, tek veritabanı transaction'ıdır; aynı onay iki kez gelse de stok bir kez değişir.
- **İrsaliye ve barkod:** Fotoğraftan kalem okuma, ürün ve koli barkodu.
- **Web paneli:** Gösterge paneli, onay kuyruğu, ürünler, Excel/CSV içe aktarma, stok durumu, depolar, cariler, ekip ve depo yetkileri.
- **Bildirim:** Kritik stok ve onay hatırlatması.
- **Çok şirket:** Şirketlerin verisi API'de, veritabanı kısıtlarında ve satır düzeyi güvenlikte ayrılır.

Adım adım: [kullanım kılavuzu](docs/kullanim.md).

## Mimari özet

<img src="docs/raporlar/bitirme/mimari.svg" alt="Ambarcı mimarisi" width="820">

| Katman | Teknoloji |
| --- | --- |
| Mobil | Expo, Expo Router, TanStack Query |
| Web paneli | Next.js, Tailwind, shadcn/ui, TanStack Query ve Table |
| API ve worker | NestJS, REST `/v1`, OpenAPI, SSE, pg-boss |
| Veri | PostgreSQL ve Auth (Supabase), Drizzle ORM |
| Yapay zekâ | Claude Haiku 5.5 (sohbet), Claude Sonnet 5.5 (irsaliye) |

Tasarımın temel kuralı: asistanın stok yazan ya da işlem onaylayan bir aracı yoktur. Ayrıntı: [docs/mimari.md](docs/mimari.md).

## Ölçülen sonuçlar

| Ölçü | Sonuç |
| --- | --- |
| Asistanın doğruluğu, dondurulmuş test kümesi | 39 / 40 mesaj ([degerlendirme.md](docs/degerlendirme.md)) |
| Onaysız stok değişikliği, 754 mesaj | 0 |
| İrsaliyede doğru miktar, 18 kurgu belge | 134 / 134 kalem ([belge-okuma.md](docs/belge-okuma.md)) |

Belgeler kurguydu ve henüz gerçek kullanıcı denemesi yapılmadı; ikisi de ikinci dönemin işidir.

## Klasör yapısı

```text
apps/
  api/             NestJS API ve worker
  web/             Next.js yönetim paneli
  mobile/          Expo saha uygulaması
packages/
  shared/          Ortak Zod şemaları ve tipler
  db/              Drizzle şeması, migration'lar, RLS testleri, demo verisi
  api-client/      OpenAPI'den üretilen tipli istemci (pnpm gen:api; ADR-005)
eval/              Ölçüm kümeleri ve sonuçları
docs/              Belgeler (aşağıda)
.github/workflows/ CI: lint, typecheck, test, istemci güncelliği, build
render.yaml        Render (API) yapılandırması
```

## Belgeler

| Konu | Belge |
| --- | --- |
| Kullanım ve mimari | [kullanim.md](docs/kullanim.md) · [mimari.md](docs/mimari.md) |
| Stok işlemleri, onay ve geri alma | [stok-islemleri.md](docs/stok-islemleri.md) |
| Veritabanı ve şirketler arası izolasyon | [veritabani.md](docs/veritabani.md) |
| Ürün, birim, depo, cari | [katalog.md](docs/katalog.md) |
| Asistan ve değerlendirmesi | [asistan.md](docs/asistan.md) · [degerlendirme.md](docs/degerlendirme.md) |
| İrsaliye okuma, bildirimler, kişisel veriler | [belge-okuma.md](docs/belge-okuma.md) · [bildirimler.md](docs/bildirimler.md) · [kvkk.md](docs/kvkk.md) |
| Tasarım değerleri | [tasarim.md](docs/tasarim.md) |
| Yayın ve Android build | [yayin.md](docs/yayin.md) · [mobil-development-build.md](docs/mobil-development-build.md) |
| Karar kayıtları | [kararlar/](docs/kararlar) |
| Plan, raporlar, gösterim | [plan.md](docs/plan.md) · [raporlar/](docs/raporlar) · [gosterim-senaryosu.md](docs/gosterim-senaryosu.md) |

## Yerelde çalıştırma

Gerekenler: Node.js 24 (sürüm `.nvmrc` dosyasında) ve Corepack. pnpm sürümü kökteki `package.json` dosyasındaki `packageManager` alanından okunur.

1. pnpm'i Corepack ile etkinleştir ve bağımlılıkları kur:

   ```bash
   corepack enable
   ```

   ```bash
   pnpm install
   ```

2. Ortam değişkenlerini hazırla. Depo kökünde `.env.example` dosyasını `.env` adıyla kopyala:

   ```bash
   cp .env.example .env
   ```

   API depo kökündeki `.env` dosyasını okur. Web paneli bu dosyadan yalnızca `NEXT_PUBLIC_` ile başlayan değişkenleri alır. API'nin açılması için `SUPABASE_URL` ve `DATABASE_URL` dolu olmalıdır. `ANTHROPIC_API_KEY` boşsa API açılır, asistan kapalı kalır. Her değişkenin açıklaması `.env.example` içindedir. `.env` dosyası commit edilmez.

   > **Dikkat:** Yerel API canlı sistemle aynı veritabanına bağlanıyorsa `.env` içinde `WORKER_ENABLED=false` yaz. Yoksa yerel worker da gerçek bildirim gönderir.

3. Geliştirme sunucularını başlat:

   ```bash
   pnpm dev
   ```

   Bu komut önce `packages/shared` paketini derler, sonra onu izleme modunda tutarak API, web ve mobil (Metro) geliştirme sunucularını birlikte başlatır:

   | Uygulama | Adres |
   | --- | --- |
   | Web paneli | http://localhost:3000 |
   | API | http://localhost:3001/v1/health |
   | Swagger | http://localhost:3001/docs |

   Tek bir uygulamayı başlatmak için önce ortak paketleri (shared, db, api-client) derle, sonra uygulamayı filtreyle çalıştır:

   ```bash
   pnpm build:packages
   ```

   ```bash
   pnpm --filter @ambarci/api dev
   ```

   Web için `@ambarci/web`, mobil için `@ambarci/mobile` kullanılır.

### Diğer komutlar

Hepsi depo kökünden çalıştırılır ve CI'da da aynı sırayla çalışır.

```bash
pnpm lint
```

```bash
pnpm typecheck
```

```bash
pnpm test
```

```bash
pnpm build
```

API'de bir uç ya da DTO değiştiyse istemciyi yeniden üret ve üretilen dosyaları (`packages/api-client/openapi.json`, `packages/api-client/src/schema.ts`) aynı commit'e ekle. CI, istemci güncel değilse durur.

```bash
pnpm gen:api
```

### Veritabanı komutları

`.env` içindeki `DATABASE_URL` ile çalışır.

| Komut | Ne yapar |
| --- | --- |
| `pnpm db:check` | Veritabanına bağlanmayı dener |
| `pnpm db:generate` | `packages/db/schema` içindeki şemadan yeni migration üretir |
| `pnpm db:migrate` | Uygulanmamış migration'ları veritabanına uygular |
| `pnpm db:seed` | Demo verisini (ABC Elektrik, Kuzey Tesisat) ve ABC Elektrik'in açılış stoklarını (onaylanan açılış işlemleriyle) yükler; tekrar çalıştırmak kayıt ve stok çoğaltmaz |
| `pnpm db:test` | RLS izolasyon, seed ve API (şirket, davet, iki şirket izolasyonu, stok transaction'ı, eşzamanlı onay ve rollback, stok okuma ve onay önizlemesi) testlerini `.env`'deki gerçek veritabanında çalıştırır; testler kendi verisini geri alır ya da siler |
| `pnpm measure:latency` | Onay transaction'ının bu bilgisayardan süresini ve sorgu sayısını ölçer; sonuç `eval/gecikme/` altına yazılır |
| `pnpm measure:remote` | Aynı ölçümü çalışan bir API'ye (varsayılan Render) karşı yapar; `.env` içinde `MEASURE_EMAIL` ve `MEASURE_PASSWORD` ister |
| `pnpm measure:chat` | Çalışan API'de sohbet cevabının süresini ölçer; **gerçek model çağrısı yapar, ücretlidir** |
| `pnpm eval` | Asistanı etiketli mesaj kümesiyle ölçer ([degerlendirme.md](docs/degerlendirme.md)); **gerçek model çağrısı yapar, ücretlidir** |
| `pnpm measure:documents` | Belge okuma kıyası (#112); **gerçek model çağrısı yapar, ücretlidir**. `--generate`, `--estimate` ve `--tune-ocr` ücretsiz |
| `pnpm measure:operations` | İşlem süresi deneyi (#163): aynı görev formla ve asistanla; işlemleri kullanıcı telefonda yapar, betik süreyi tutar ve veritabanını yalnızca okur. `--list` bağlanmaz |

Demo şirketine giriş yapabilmek için önce Supabase panelinde (**Authentication → Users**) kendine bir kullanıcı oluştur, e-postasını `.env` dosyasındaki `SEED_ADMIN_EMAIL` satırına yaz ve `pnpm db:seed` komutunu yeniden çalıştır. Bu kullanıcı ABC Elektrik'e yönetici olarak bağlanır.

### Mobil uygulama

Mobil uygulama yerel modül kullandığı için Expo Go'da çalışmaz. Geliştirirken development build, gösterimde ve başkasına denetirken bilgisayar gerektirmeyen önizleme APK'sı kullanılır. İkisinin adımları: [docs/mobil-development-build.md](docs/mobil-development-build.md).

Web ve mobilde giriş yapabilmek için `.env` dosyasında `NEXT_PUBLIC_SUPABASE_*` ve `EXPO_PUBLIC_SUPABASE_*` değerleri dolu olmalı (`.env.example`) ve Supabase Auth'ta bir kullanıcı bulunmalı. Kullanıcıyı demo şirketine bağlamak için: [Veritabanı komutları](#veritabanı-komutları).

## Yayın

API Render'da, web paneli Vercel'de `main` dalından yayınlanır. Ortam değişkenlerinin hangi servise girildiği ve yayın adımları: [docs/yayin.md](docs/yayin.md).

## Haftalık raporlar

Haftalık ilerleme raporları [docs/raporlar/](docs/raporlar/) klasöründedir. Her hafta bir GitHub milestone'u, her görev bir issue olarak takip edilir: [milestone'lar](https://github.com/yunopo42/AmbarciApp/milestones), [issue'lar](https://github.com/yunopo42/AmbarciApp/issues).
