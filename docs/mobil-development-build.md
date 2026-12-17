# Mobil: development build (Android)

Uygulama `expo-speech-recognition` gibi yerel modüller kullandığı için Expo Go'da çalışmaz;
kendi **development build**'imiz gerekir. Build bulutta (EAS Build) alınır, telefona APK olarak kurulur.
Bundan sonra günlük geliştirmede yalnızca bilgisayardaki Metro sunucusu çalışır; yeni build ancak
yerel bir modül eklendiğinde ya da `app.json` içindeki yerel ayarlar değiştiğinde gerekir.

Ayarlar `apps/mobile/eas.json` (profiller: `development`, `preview`) ve `apps/mobile/app.json` dosyalarındadır.
Bilgisayara bağlı olmadan açılan APK (`preview` profili) için [Önizleme APK'sı](#5-önizleme-apksı-preview) bölümüne bak.
`apps/mobile/app.config.js`, `app.json`'u temel alır ve Supabase adresiyle anon anahtarını depo kökündeki
`.env` dosyasından (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`) ekler. Development
build bu değerleri Metro'dan aldığı için build'e gömülmez; `.env` değişince yalnızca Metro yeniden başlatılır.

Yeni build gereken değişiklikler:

| Değişiklik | Neden |
| --- | --- |
| `expo-speech-recognition` (1. hafta) | Ses tanıma yerel modülü |
| `expo-secure-store` (#16) | Oturum token'larını Android Keystore'da saklayan yerel modül |
| `expo-camera`, `expo-image-picker`, `expo-image-manipulator`, `expo-notifications` (#103, ADR-006) | Barkod, irsaliye fotoğrafı ve cihazda küçültme, push bildirimi; Firebase ayarı (`google-services.json`) |

## 1. Bir kereye mahsus hazırlık

Komutları depo kökünden değil, `apps/mobile` klasöründen çalıştır.

```bash
npm install -g eas-cli
```

```bash
eas login
```

Expo hesabın yoksa önce [expo.dev](https://expo.dev) üzerinden ücretsiz hesap aç.

```bash
eas init
```

`eas init` EAS'ta `ambarci` projesini oluşturur ve kimliğini `app.json` dosyasına (`extra.eas.projectId`) yazar.
Bu değişiklik commit edilmelidir.

`eas whoami` projenin sahibi olan hesabı (`app.json` → `owner`: `yunopo42`) göstermeli. Başka bir Expo hesabıyla
giriş yapılmışsa `eas credentials` ve `eas build` yetki hatası verir; `eas logout` ve `eas login` ile doğru hesaba geç.

### Firebase (push bildirimi, #103)

Android'de push bildirimi Firebase Cloud Messaging (FCM) üzerinden gelir. Depo herkese açık olduğu için iki
Firebase dosyası da depoya girmez (`.gitignore`); depo klasörünün dışında, örneğin `C:\Users\<kullanıcı>\ambarci-gizli\`
altında durur.

1. [console.firebase.google.com](https://console.firebase.google.com)'da proje aç (Google Analytics gerekmez).
2. **Add app → Android**, paket adı `com.ambarci.app` (`app.json` ile aynı; Firebase'de sonradan değiştirilemez).
   SHA-1 alanı boş kalır. `google-services.json` dosyasını indir; Gradle'a SDK ekleme adımlarını atla (Expo yapar).
3. **Project settings → Service accounts → Generate new private key.** İnen JSON gizli anahtardır.
4. Servis hesabı anahtarını EAS'a yükle:

   ```bash
   eas credentials --platform android
   ```

   `development` → **Google Service Account** → **Manage your Google Service Account Key for Push Notifications (FCM V1)**
   → **Set up …** → **Upload a new service account key** → dosyanın yolu. **Push Notifications (Legacy)** seçilmez;
   Google eski FCM anahtarını kapattı. Yolda Türkçe karakter sorun çıkarırsa kısa yol (`dir /x`) kullanılır.
5. `google-services.json`'ı EAS'e dosya türünde ortam değişkeni olarak ekle:

   ```bash
   eas env:set --name GOOGLE_SERVICES_JSON --type file --value "<yol>\google-services.json" --environment development --visibility secret
   ```

   `app.config.js` derleme sırasında dosyanın yolunu bu değişkenden alır; `eas.json`'daki `development` profili
   `development` ortamını kullanır. Önizleme ya da mağaza build'i alınırken aynı değişken o ortama da eklenir.

6. Hizmet hesabının mesaj gönderme yetkisini kontrol et: [Google Cloud IAM](https://console.cloud.google.com/iam-admin/iam)
   sayfasında `firebase-adminsdk-…` hesabı **Firebase Cloud Messaging API Admin** rolüyle listede olmalı. Yoksa **Grant
   access** ile eklenir. Adı benzeyen "Firebase Cloud Messaging Admin" farklı bir roldür; Owner ya da Editor verilmez.

Kontrol: `eas credentials --platform android` özetinde "Push Notifications (FCM V1)" altında anahtar görünür;
`eas env:list development` çıktısında `GOOGLE_SERVICES_JSON` vardır.

## 2. Build al

```bash
eas build --profile development --platform android
```

- İlk build'de "Generate a new Android Keystore?" sorusuna **Yes** de; imza anahtarını EAS saklar.
- Build bulutta kuyruğa girer; ücretsiz planda sıra beklemek gerekebilir. Terminali kapatabilirsin,
  durum [expo.dev](https://expo.dev) üzerindeki proje sayfasında da görünür.
- Ücretsiz planda aylık build sayısı sınırlıdır; gereksiz build alma.
- EAS'in hazır imajındaki pnpm sürümü projeninkinden eski olduğu için pnpm sürümü `eas.json` içinde
  (`"pnpm"`) sabitlenir. Bu değer kökteki `package.json` dosyasındaki `packageManager` sürümüyle aynı
  olmalı; pnpm güncellenirse ikisi birlikte güncellenir. `"corepack": true` ile EAS pnpm 12'yi kuramadı (issue #7).

## 3. Telefona kur

1. Build bitince terminalde bir QR kod ve bağlantı çıkar. Telefonun kamerasıyla QR kodu okut
   (ya da bağlantıyı telefonda aç) ve **Install** ile APK dosyasını indir.
2. Android "bu kaynaktan uygulama yüklemeye izin ver" diye sorarsa tarayıcı için izin ver.
3. İndirilen dosyayı açıp kur. Uygulama listesinde **Ambarcı** görünmeli.

## 4. Uygulamayı çalıştır

1. Telefon ve bilgisayar aynı Wi-Fi ağında olsun.
2. Bilgisayarın Wi-Fi adresini bul: `ipconfig` çıktısında **Wi-Fi** bağdaştırıcısının **IPv4 Address**
   satırı (örn. `192.168.0.10`). Bilgisayarda VirtualBox veya Hyper-V gibi sanal ağ bağdaştırıcıları
   varsa Expo yanlış adresi seçebilir; bu yüzden adresi Metro'ya açıkça ver.
3. Depo kökünden, PowerShell'de Metro'yu başlat (adresi kendi Wi-Fi adresinle değiştir):

   ```powershell
   $env:REACT_NATIVE_PACKAGER_HOSTNAME = "192.168.0.10"
   pnpm --filter @ambarci/mobile dev
   ```

   Windows Güvenlik Duvarı Node.js için izin sorarsa bağlı olduğun ağın türü için izin ver
   (ev Wi-Fi'ı Windows'ta "Genel" ağ olarak görünebilir).
4. Telefonda Ambarcı'yı aç. Açılış ekranında geliştirme sunucusu listelenirse üzerine dokun. Listede yoksa
   adres alanına `http://<Wi-Fi adresi>:8081` yazıp **Connect**'e bas ya da **Scan QR Code** ile
   terminaldeki QR kodu okut.
5. Giriş yapınca asistanla sohbet ekranı açılır; stok listesi başlıktaki **Stok** düğmesindedir. Ses tanıma
   sohbet ekranındaki **Konuş** düğmesindedir (1. haftanın deneme ekranı #58'de kaldırıldı).

### Uygulamanın API adresi

Mobil uygulama stok, ürün ve sohbet bilgisini API'den alır; adres depo kökündeki `.env` dosyasında
`EXPO_PUBLIC_API_URL` satırıdır. Telefon bilgisayardaki `localhost`'a ulaşamaz:

- **Render'daki API:** `EXPO_PUBLIC_API_URL=https://ambarci-api.onrender.com`. `main`'e birleşmiş uçlarla çalışır.
- **Bilgisayardaki API** (henüz birleşmemiş bir değişikliği denerken): `EXPO_PUBLIC_API_URL=http://<Wi-Fi adresi>:3001`.
  API'yi `pnpm dev` ya da `pnpm --filter @ambarci/api dev` ile başlat; API bütün ağ arayüzlerini dinler.
  Telefonun tarayıcısında `http://<Wi-Fi adresi>:3001/v1/health` açılabiliyorsa uygulama da bağlanır.

Değer build'e gömülmez, Metro'dan gelir: `.env` değişince Metro'yu yeniden başlatmak yeter.

Sohbet, API'nin çalıştığı yerde `ANTHROPIC_API_KEY` tanımlıysa çalışır (Render'da Environment, bilgisayarda `.env`).
Her mesaj gerçek bir model çağrısıdır ve ücretlidir; Anthropic konsolundaki aylık harcama sınırı geçerlidir.

Aynı ağda bağlanamıyorsan (okul ağı, misafir ağı gibi) tünel kullan:

```bash
pnpm --filter @ambarci/mobile exec expo start --tunnel
```

## 5. Önizleme APK'sı (preview)

Development build açılmak için bilgisayardaki Metro'ya bağlanır. **Önizleme APK'sı** (#156) ise JS kodunu kendi
içinde taşır: telefon tek başına Render'daki API'ye ve Supabase'e bağlanır, bilgisayar gerekmez. Gösterimde ve
başkasına denetirken bu kullanılır.

| | Development build | Önizleme APK'sı |
| --- | --- | --- |
| Profil (`eas.json`) | `development` | `preview` |
| JS kodu | Metro'dan gelir | APK'nın içinde |
| Ayarlar (`EXPO_PUBLIC_…`) | Bilgisayardaki kök `.env` | EAS'in `preview` ortamı, derleme anında gömülür |
| API | `.env`'deki adres (Render ya da bilgisayar) | Yalnızca HTTPS: Render |
| Kod değişince | Metro yeniden yükler | Yeni build gerekir |

İkisinin paket adı aynıdır (`com.ambarci.app`) ve aynı imza anahtarıyla imzalanır. Bu yüzden telefona biri kurulunca
diğerinin yerine geçer. Ayrı paket adı Firebase'de ikinci bir Android uygulaması ve ikinci bir `google-services.json`
isterdi; gösterim haftasında bu kurulum eklenmedi. Metro ile geliştirmeye dönmek için development build'in APK'sı
expo.dev'deki proje sayfasından yeniden kurulur.

### Bir kereye mahsus: `preview` ortamının değişkenleri

Development build'in değerleri bilgisayardan geldiği için EAS'te yalnızca `GOOGLE_SERVICES_JSON` vardı. Önizleme
APK'sı için dört değişken EAS'in `preview` ortamına girilir. Komutlar `apps/mobile` klasöründen, PowerShell'de
çalıştırılır; Supabase değerleri kök `.env`'den okunur, ekrana yazılmaz.

```powershell
eas env:set --name EXPO_PUBLIC_SUPABASE_URL --value ((Select-String -Path ..\..\.env -Pattern '^EXPO_PUBLIC_SUPABASE_URL=(.*)$').Matches[0].Groups[1].Value.Trim('"')) --environment preview --visibility plaintext --non-interactive
```

```powershell
eas env:set --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value ((Select-String -Path ..\..\.env -Pattern '^EXPO_PUBLIC_SUPABASE_ANON_KEY=(.*)$').Matches[0].Groups[1].Value.Trim('"')) --environment preview --visibility sensitive --non-interactive
```

```powershell
eas env:set --name EXPO_PUBLIC_API_URL --value "https://ambarci-api.onrender.com" --environment preview --visibility plaintext --non-interactive
```

```powershell
eas env:set --name GOOGLE_SERVICES_JSON --type file --value "<yol>\google-services.json" --environment preview --visibility secret --non-interactive
```

- `EXPO_PUBLIC_` önekli değerler APK'ya gömülür ve APK'yı açan herkes okuyabilir. Anon anahtarı zaten herkese açık
  olacak biçimde tasarlanmıştır (yetkiyi RLS ve API verir); `sensitive` yalnızca EAS ekranında ve günlüklerde gizler.
  Backend anahtarları (service role, veritabanı, Claude) bu ortama girilmez.
- `EXPO_PUBLIC_WEB_URL` girilmezse gizlilik bağlantısı `https://ambarci-app.vercel.app` adresine gider.
- Kontrol: `eas env:list preview` çıktısında dört değişken görünür.

`app.config.js` derleme sunucusunda (`EAS_BUILD`) ve development dışındaki profillerde bu değerleri denetler: biri
eksikse ya da Supabase veya API adresi `https://` ile başlamıyorsa derleme "Read app config" adımında Türkçe bir
mesajla durur. Kontrol olmasa APK kurulur ama açılışta kapanırdı (`src/lib/supabase.ts`) ya da düz HTTP isteği
Android'in sürüm derlemesinde engellenirdi.

### Ortak paketler sunucuda derlenir

Mobil uygulama `@ambarci/shared` ve `@ambarci/api-client` paketlerini derlenmiş `dist/` klasörlerinden okur. Bu
klasörler depoya girmez (`.gitignore`); bilgisayarda `pnpm build:packages` üretir. Development build'de JS
bilgisayardaki Metro'dan geldiği için sorun görünmez. Önizleme APK'sında ise JS derleme sunucusunda paketlenir:
`apps/mobile/package.json` içindeki `eas-build-post-install` betiğini EAS, bağımlılıkları kurduktan sonra kendiliğinden
çalıştırır ve iki paketi derler. Betik olmadan ilk önizleme build'i "Bundle JavaScript" adımında "`@ambarci/api-client`
çözülemedi" diye durdu (17 Aralık 2026). Mobilin kullandığı yeni bir ortak paket eklenirse bu betiğe de eklenir.

### Build al ve kur

```powershell
eas build --profile preview --platform android
```

Kurulum [3. adımdaki](#3-telefona-kur) gibidir. Telefonda development build varsa önizleme APK'sı onun yerine
geçer; "Uygulama yüklenmedi" denirse eski uygulamayı kaldırıp yeniden dene (imzalar farklı olabilir).

Denemede bakılacaklar: giriş, Stok, Tara (barkod), İşlemler ve Hesap ekranları; bildirim izni. Asistana gönderilen
her mesaj gerçek bir model çağrısıdır ve ücretlidir. Render ücretsiz planda 15 dakika istek gelmezse uyur; uykudayken
ilk istek sunucunun açılmasını bekler. Gösterimden önce uygulamayı bir kez açmak sunucuyu uyandırır.

## Ses tanıma için telefonda gerekenler

- İlk kullanımda Android mikrofon izni sorar. Bu pencerenin metnini Android kendisi üretir ve telefonun
  dilinde gösterir; `app.json` içindeki Türkçe izin metinleri iOS içindir.
- Android 13 ve üzerinde **Speech Recognition & Synthesis** (Google) uygulaması, Android 12 ve altında
  **Google** uygulaması kurulu ve etkin olmalı. Deneme ekranı "ses tanıma servisi bulunamadı" derse
  buna bak.
- Varsayılan ayarda tanıma, telefonun ses tanıma servisine bırakılır ve servis internet kullanabilir.
  Denemede internet durumunu tabloya not et.

## Sorun giderme

| Belirti | Bakılacak yer |
| --- | --- |
| Build "Failed to install pnpm" ya da "Install dependencies" adımında duruyor | `eas.json` içindeki `pnpm` sürümü kökteki `package.json` (`packageManager`) ile aynı mı? Node sürümü (`node`) 24 mü? |
| Uygulama açılıyor ama sunucuyu bulamıyor | Telefonun tarayıcısında `http://<Wi-Fi adresi>:8081/status` adresini aç. `packager-status:running` görünmüyorsa sorun ağdadır: aynı Wi-Fi mi, güvenlik duvarı Node.js'e izin veriyor mu, Metro `REACT_NATIVE_PACKAGER_HOSTNAME` ile doğru adreste mi? Misafir ağlarında cihazlar birbirini görmeyebilir; o zaman `--tunnel`. |
| "Mikrofon izni verilmedi" | Telefon ayarları > Uygulamalar > Ambarcı > İzinler > Mikrofon. |
| Yeni modül eklendikten sonra ses tanıma "mikrofon izni" hatası veriyor | `expo-camera` ya da `expo-image-picker` eklentisinde `microphonePermission: false` verilmiş olabilir; bu ayar `RECORD_AUDIO` iznini manifestten siler (ADR-006). |
| Build "google-services.json" ya da "Could not find google-services" hatasıyla duruyor | `eas env:list development` çıktısında `GOOGLE_SERVICES_JSON` var mı; `eas.json`'daki profilde `"environment": "development"` duruyor mu? |
| Push bildirimi gelmiyor, API günlüğünde "Expo … kabul etti. Bilet: …" var | Biletin makbuzunu sor (`docs/bildirimler.md`, Sınırlar). `PERMISSION_DENIED` ve `cloudmessaging.messages.create` yazıyorsa hizmet hesabının rolü eksik (Firebase kurulumu, 6. adım). Rol verildikten sonra yeni build gerekmez. 3 Aralık'ta #106 denemesinde görüldü. |
| Önizleme build'i "Read app config" adımında "…ortamında şu değişkenler eksik" ya da "https:// ile başlamalı" diye duruyor | `eas env:list preview`: dört değişken var mı, API adresi `https://ambarci-api.onrender.com` mi? (Önizleme APK'sı, değişkenler) |
| Önizleme build'i "Bundle JavaScript" adımında "While trying to resolve module `@ambarci/…`" diye duruyor | Ortak paket derlenmemiş: `apps/mobile/package.json`'da `eas-build-post-install` betiği var mı, paket o betikte mi? (Önizleme APK'sı, ortak paketler) |
| Önizleme APK'sı açılıyor ama giriş ya da liste "sunucuya ulaşılamadı" diyor | Render uykudan açılıyor olabilir; bir dakika sonra yeniden dene. Telefonun tarayıcısında `https://ambarci-api.onrender.com/v1/health` açılıyor mu? |
| Hata: `language-not-supported` | Telefonun ses tanıma servisinde Türkçe yok; Google uygulamasını güncelle. |
| Hata: `network` | İnternet bağlantısını kontrol et. |
