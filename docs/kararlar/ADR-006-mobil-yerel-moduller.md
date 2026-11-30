# ADR-006: Mobil yerel modüller: kamera, görüntü seçme ve küçültme, bildirim

- **Durum:** Kabul edildi (30 Kasım 2026)
- **İlgili iş:** #103 (kullanan işler: #104 irsaliye, #106 push bildirimi, #108 barkod)

## Bağlam

7. haftanın üç işi telefonda yeni yetenek istiyor: irsaliyenin fotoğrafını çekmek ya da galeriden seçmek (#104), barkod okutmak (#108) ve push bildirimi almak (#106). Bunların hepsi yerel (native) modül. Yerel modül eklemek yeni bir development build demek. Build EAS'te bulutta alınıyor; ücretsiz planda kuyruk yavaş ve aylık build sayısı sınırlı (`docs/mobil-development-build.md`).

Proje kuralları ayrıca görüntünün cihazda küçültülmesini istiyor (uzun kenar en fazla ~2000 px; sunucuda CPU yoğun görüntü işleme yapılmaz).

1. hafta raporunun yığın tablosunda `expo-camera` ve `expo-notifications` vardı. Görüntü seçme ve küçültme için birer modül daha gerekiyor.

## Seçenekler

1. **Yalnızca `expo-camera`.** Fotoğraf da barkod da tek modülle. Eksi: kamera ekranı, deklanşör, önizleme ve "yeniden çek" akışı elle yazılır; galeriden seçim yok. Denemede ve kıyas deneyinde (#112) hazır görüntülerle çalışmak zorlaşır.
2. **`expo-camera` (barkod) + `expo-image-picker` (fotoğraf: sistem kamerası ve galeri) + `expo-image-manipulator` (küçültme).** Fotoğraf için telefonun kendi kamera uygulaması açılır; galeri de aynı modülde. Barkod için `expo-camera`'nın tarayıcısı kullanılır.
3. **Her modülü kendi işinde eklemek.** Üç ayrı build. Eksi: üç kez kuyruk beklemek ve aylık build hakkından üç kez harcamak.

## Karar

2. seçenek. Dört modül tek bir build'de eklenir:

| Modül | Sürüm | Ne için |
| --- | --- | --- |
| `expo-camera` | 57.0.6 | Barkod okutma (#108) |
| `expo-image-picker` | 57.0.22 | İrsaliye fotoğrafı: sistem kamerası ya da galeri (#104) |
| `expo-image-manipulator` | 57.0.23 | Fotoğrafı göndermeden önce cihazda küçültme (#104) |
| `expo-notifications` | 57.0.26 | Push bildirimi izni, cihaz token'ı, bildirime dokununca ekran açma (#106) |

Sürümler `npx expo install` ile Expo SDK 57'ye uygun seçildi. `npx expo install --check` mevcut beş paketin (`expo` 57.0.30, `expo-constants`, `expo-dev-client`, `expo-linking`, `expo-router`) SDK 57'nin son yama sürümlerinin gerisinde kaldığını gösterdi. Yeni modüller son yamaya göre seçildiği ve zaten yeni build alınacağı için bunlar da aynı build'de `npx expo install --fix` ile hizalandı (`expo` 57.0.34). Hepsi yama sürümü, SDK değişmedi.

- **İzin metinleri** `app.json`'daki eklenti ayarlarında Türkçe. Android izin penceresinin metnini kendisi üretir; bu metinler iOS içindir. Android izinlerini (`CAMERA`, Android 13+ için `POST_NOTIFICATIONS`) eklentiler kendisi ekler.
- **Mikrofon izni korunur.** `expo-image-picker` ve `expo-camera` eklentilerinde `microphonePermission: false` verilirse eklenti `RECORD_AUDIO` iznini manifestten **siler**; bu, sohbetteki ses tanımayı bozar. Bu yüzden iki eklentiye de ses tanımadaki mikrofon metni verildi.
- **Firebase dosyaları depoya girmez.** Depo herkese açık.
  - `google-services.json` (Android uygulamasının Firebase ayarı) EAS'te `GOOGLE_SERVICES_JSON` adlı dosya türünde ortam değişkeni. `app.config.js` derleme sırasında yolu buradan alır. `eas.json`'daki `development` profili `development` ortamını kullanır.
  - FCM V1 servis hesabı anahtarı yalnızca EAS kimlik bilgilerinde. Anahtarı API değil Expo'nun push servisi kullanır: API bildirimi Expo'ya gönderir, Expo FCM'e iletir (#106).
  - İkisi de `.gitignore`'da.

## Sonuçlar

- Bir yeni development build alınır ve telefona kurulur. Sonraki üç iş (#104, #106, #108) yeni build beklemeden, Metro üzerinden yalnızca JS olarak gelir.
- Uygulama boyutu büyür (kamera ve barkod tarayıcısı). Ölçülmedi; derleme sonrası APK boyutu not edilebilir.
- Önizleme ya da mağaza build'i (8. hafta) alınırken `GOOGLE_SERVICES_JSON` o ortama (`preview` / `production`) da eklenir.
- Bildirim simgesi ve rengi (`expo-notifications` eklentisinin `icon`, `color` ayarları) #106'da belirlenir. Değerler `docs/tasarim.md`'den alınır.
