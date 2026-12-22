# Ambarcı

Ambarcı, saha çalışanlarının mobil uygulamadaki yapay zekâ asistanıyla yazarak veya konuşarak stok işlemi yapacağı, yöneticilerin ise web panelinden yöneteceği çok şirketli bir stok takip sistemidir. Asistan işlemi yalnızca önerecek; stok, kullanıcı öneriyi onayladığında değişecek. Proje bir bitirme projesidir (Senior Design Project) ve [9 haftalık plana](docs/plan.md) göre geliştirilmektedir.

**Durum:** Geliştirme aşamasında. Monorepo iskeleti, CI, web ve API yayını, mobil development build, veritabanı ve şirketler arası izolasyon, kimlik doğrulama, stok işlemlerinin API'si (onay transaction'ı) ve web'de ürün, depo, cari yönetimi ile stok işlem fişleri (özet ve onay), depo bazında stok ve hareket geçmişi hazırdır. Ürünler Excel/CSV ile içe aktarılabiliyor; mobilde stok listesi ve ürün detayı da var. Asistan 4. haftada gelecek.

## Canlı bağlantılar

| | |
| --- | --- |
| Web paneli (Vercel) | [ambarci-app.vercel.app](https://ambarci-app.vercel.app) |
| API sağlık kontrolü (Render) | [ambarci-api.onrender.com/v1/health](https://ambarci-api.onrender.com/v1/health) |
| API belgesi (Swagger) | [ambarci-api.onrender.com/docs](https://ambarci-api.onrender.com/docs) |

Web panelinde giriş, şirket ve üye yönetimi; ürün, depo ve cari ekranları; stok işlem fişleri, depo bazında stok ve hareket geçmişi vardır. API ücretsiz planda çalıştığı için 15 dakika istek almazsa uyur; ilk istekte yaklaşık bir dakika beklemek gerekebilir.

## Mimari özet

Hedeflenen yapıda mobil uygulama ve web paneli aynı REST API'yi (`/v1`) kullanacak; API veriyi Supabase üzerindeki PostgreSQL'de tutacak ve asistan için Claude API'yi çağıracak. İstek ve cevap şemaları `packages/shared` içindeki Zod şemalarından türetilir; API ve istemciler aynı tipleri kullanır.

```text
Mobil (Expo) ──┐
               ├── REST /v1 ──> API (NestJS) ──> PostgreSQL (Supabase)
Web (Next.js) ─┘                    └──────────> Claude API
```

Tasarımın temel kuralları:

- Asistan yalnızca okuma ve öneri araçlarını çağırabilecek; stok yazan bir aracı olmayacak. Öneri, onay bekleyen bir işlem kaydı oluşturacak. *(Henüz kodlanmadı.)*
- Stok yalnızca kullanıcı onayladığında, onay uç noktasında tek bir veritabanı transaction'ıyla değişir. Ekrandan açılan işlem de önce onay bekler. Ayrıntı: [docs/stok-islemleri.md](docs/stok-islemleri.md).
- Şirket verisi birbirinden ayrılır. API'de aktif şirket `X-Organization-Id` başlığıyla gelir ve kullanıcının üyeliğiyle doğrulanır, her sorgu şirket kimliğiyle süzülür; veritabanında ayrıca RLS politikaları ve bileşik yabancı anahtarlar var. Ayrıntı: [docs/veritabani.md](docs/veritabani.md).

| Katman | Teknoloji | Durum |
| --- | --- | --- |
| Mobil | Expo, Expo Router, TanStack Query | Giriş, şirket seçimi, stok listesi (depo filtresi, arama, kritik stok) ve ürün detayı (depolara göre stok, birimler, son hareketler); tasarım değerleri `src/theme.ts`'te; ses tanıma deneme ekranı; development build |
| Web paneli | Next.js, Tailwind, shadcn/ui, TanStack Query, TanStack Table | Giriş, şirket, davet, üyeler; ürün (birim ve alternatif adlarıyla), depo ve cari yönetimi (arama ve sayfalamalı tablolar); Excel/CSV ile ürün içe aktarma (önizleme, şablon); stok işlem fişleri (giriş, çıkış, transfer, sayım, fire; önce → sonra özeti ve onay), depo bazında stok, ürün hareket geçmişi; tasarım değerleri `docs/tasarim.md`'den; API'yi OpenAPI'den üretilen tipli istemciyle çağırır; Vercel'de yayında |
| API | NestJS, REST `/v1`, Swagger | Sağlık kontrolü, Supabase JWT doğrulaması; şirket oluşturma, davet kodu, üyeler ve depo yetkisi (şirket ve rol guard'larıyla); ürün, birim, alternatif ad, depo ve cari yönetimi; ürün içe aktarma (1.000 satıra kadar, başlangıç stoku onay bekleyen açılış işlemiyle); stok işlemleri: açma, önizleme, onay bekleyenlerin listesi, onay (giriş, çıkış, transfer, sayım, fire, açılış; hareketli ortalama maliyet), iptal; depo bazında stok ve hareket geçmişi; Render'da yayında |
| Ortak şemalar | Zod | Sağlık, hata, kullanıcı, şirket, katalog ve stok işlemi şemaları; API ve web formları aynı şemayla doğrular |
| Veritabanı | PostgreSQL (Supabase), Drizzle ORM | Şirket, depo, katalog, stok, işlem, hareket, sayım, denetim ve outbox tabloları (16 tablo), RLS politikaları ve iki şirketli izolasyon testi |
| Kimlik doğrulama | Supabase Auth | Web ve mobilde e-posta + şifreyle giriş/çıkış; API token'ı doğrular. Hesap açma web'de; ardından şirket kurulur ya da davet koduyla katılınır |
| Asistan | Claude API | Planlandı (4. hafta) |

Ayrıntılı mimari ve teknoloji seçimlerinin gerekçeleri: [docs/teknik-arastirma.md](docs/teknik-arastirma.md).

## Klasör yapısı

```text
apps/
  api/             NestJS API
  web/             Next.js yönetim paneli
  mobile/          Expo saha uygulaması
packages/
  shared/          Ortak Zod şemaları ve tipler
  db/              Drizzle şeması, migration'lar ve RLS testleri
  api-client/      OpenAPI'den üretilen tipli istemci (pnpm gen:api; ADR-005)
eval/              Deneme ve değerlendirme sonuçları
docs/
  plan.md          9 haftalık plan
  raporlar/        Haftalık raporlar
  kararlar/        Mimari karar kayıtları (ADR)
  tasarim.md       Ekran tasarımları ve tasarım değerleri (renk, yazı, boşluk)
  tasarim/         Ekran görselleri (Google Stitch)
  katalog.md       Ürün, birim, depo ve cari yönetiminin kuralları
  stok-islemleri.md  Onay transaction'ı, kilit sırası, maliyet hesabı, hata kodları
  veritabani.md    Şema, kısıtlar ve şirketler arası izolasyon
  yayin.md         Render ve Vercel yayın adımları
  mobil-development-build.md
.github/workflows/ CI: lint, typecheck, test, build
render.yaml        Render (API) yapılandırması
```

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

   API depo kökündeki `.env` dosyasını okur. Web paneli bu dosyadan yalnızca `NEXT_PUBLIC_` ile başlayan değişkenleri alır. Uygulamalar şu an yalnızca `NEXT_PUBLIC_API_URL` ve `WEB_ORIGIN` değişkenlerini kullanıyor; örnek dosyadaki yerel değerler olduğu gibi çalışır. `DATABASE_URL` yalnızca veritabanı komutlarında kullanılıyor (aşağıda). Supabase ve Claude değişkenleri ilgili işler bitince uygulamalarda kullanılmaya başlanacak. `.env` dosyası commit edilmez.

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

   Tek bir uygulamayı başlatmak için önce ortak paketleri (shared, db) derle, sonra uygulamayı filtreyle çalıştır:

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
| `pnpm db:test` | RLS izolasyon, seed ve API (şirket, davet, iki şirket izolasyonu, stok transaction'ı, eşzamanlı onay ve rollback, stok okuma ve onay önizlemesi) testlerini gerçek veritabanında çalıştırır; testler kendi verisini geri alır ya da siler |
| `pnpm measure:latency` | Onay transaction'ının bu bilgisayardan süresini ve sorgu sayısını ölçer; sonuç `eval/gecikme/` altına yazılır |
| `pnpm measure:remote` | Aynı ölçümü çalışan bir API'ye (varsayılan Render) karşı yapar; `.env` içinde `MEASURE_EMAIL` ve `MEASURE_PASSWORD` ister |
| `pnpm measure:documents` | Belge okuma kıyası (#112); **gerçek model çağrısı yapar, ücretlidir**. `--generate`, `--estimate` ve `--tune-ocr` ücretsiz |
| `pnpm measure:operations` | İşlem süresi deneyi (#163): aynı görev formla ve asistanla; işlemleri kullanıcı telefonda yapar, betik süreyi tutar ve veritabanını yalnızca okur. `--list` bağlanmaz |

Demo şirketine giriş yapabilmek için önce Supabase panelinde (**Authentication → Users**) kendine bir kullanıcı oluştur, e-postasını `.env` dosyasındaki `SEED_ADMIN_EMAIL` satırına yaz ve `pnpm db:seed` komutunu yeniden çalıştır. Bu kullanıcı ABC Elektrik'e yönetici olarak bağlanır.

### Mobil uygulama

Mobil uygulama yerel modül kullandığı için Expo Go'da çalışmaz; telefona kurulan bir development build gerekir. Build alma, telefona kurma ve Metro'ya bağlanma adımları: [docs/mobil-development-build.md](docs/mobil-development-build.md).

Web ve mobilde giriş yapabilmek için `.env` dosyasında `NEXT_PUBLIC_SUPABASE_*` ve `EXPO_PUBLIC_SUPABASE_*` değerleri dolu olmalı (`.env.example`) ve Supabase Auth'ta bir kullanıcı bulunmalı. Kullanıcıyı demo şirketine bağlamak için: [Veritabanı komutları](#veritabanı-komutları).

## Yayın

API Render'da, web paneli Vercel'de `main` dalından yayınlanır. Ortam değişkenlerinin hangi servise girildiği ve yayın adımları: [docs/yayin.md](docs/yayin.md).

## Haftalık raporlar

Haftalık ilerleme raporları [docs/raporlar/](docs/raporlar/) klasöründedir. Her hafta bir GitHub milestone'u, her görev bir issue olarak takip edilir: [milestone'lar](https://github.com/yunopo42/AmbarciApp/milestones), [issue'lar](https://github.com/yunopo42/AmbarciApp/issues).
