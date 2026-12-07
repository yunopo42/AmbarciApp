// Uygulama yapılandırması: app.json'u temel alır ve Supabase'in herkese açık ayarlarını ekler.
// Yerelde depo kökündeki .env dosyasından yalnızca EXPO_PUBLIC_ ile başlayan değişkenler okunur;
// backend anahtarları (service role, veritabanı, Claude) uygulama paketine girmez.
// EAS'te değerler EAS ortam değişkenlerinden gelir.
//
// Firebase (push bildirimi, #103): google-services.json depo herkese açık olduğu için depoda durmaz. EAS'te
// GOOGLE_SERVICES_JSON adlı "file" türünde ortam değişkenidir; derleme sunucusunda değeri dosyanın yoludur.
// Tanımlı değilse (yerelde Metro) alan hiç eklenmez; development build'in Metro'dan aldığı JS bu dosyayı kullanmaz.
const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');

const rootEnvFile = path.join(__dirname, '../../.env');
if (existsSync(rootEnvFile)) {
  for (const [key, value] of Object.entries(parseEnv(readFileSync(rootEnvFile, 'utf8')))) {
    if (key.startsWith('EXPO_PUBLIC_')) {
      process.env[key] ??= value;
    }
  }
}

/** @param {import('expo/config').ConfigContext} context */
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
  },
  extra: {
    ...config.extra,
    // Uygulama bu değerleri expo-constants ile okur (src/lib/supabase.ts).
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
    // API adresi (src/lib/api.ts). Telefon "localhost"a ulaşamaz: Render adresi ya da bilgisayarın ağ adresi.
    apiUrl: process.env.EXPO_PUBLIC_API_URL,
    // Web panelinin adresi (gizlilik sayfası, #107). Herkese açık; yereldeki web denenirken değiştirilebilir.
    webUrl: process.env.EXPO_PUBLIC_WEB_URL ?? 'https://ambarci-app.vercel.app',
  },
});
