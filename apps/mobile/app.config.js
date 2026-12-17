// Uygulama yapılandırması: app.json'u temel alır ve Supabase'in herkese açık ayarlarını ekler.
// Yerelde depo kökündeki .env dosyasından yalnızca EXPO_PUBLIC_ ile başlayan değişkenler okunur;
// backend anahtarları (service role, veritabanı, Claude) uygulama paketine girmez.
// EAS'te değerler EAS ortam değişkenlerinden gelir.
//
// Firebase (push bildirimi, #103): google-services.json depo herkese açık olduğu için depoda durmaz. EAS'te
// GOOGLE_SERVICES_JSON adlı "file" türünde ortam değişkenidir; derleme sunucusunda değeri dosyanın yoludur.
// Tanımlı değilse (yerelde Metro) alan hiç eklenmez; development build'in Metro'dan aldığı JS bu dosyayı kullanmaz.
//
// Önizleme APK'sı (preview, #156): JS paketin içine gömülür ve değerler derleme anında EAS'in "preview" ortamından
// okunur. Değer eksikse uygulama açılışta durur (src/lib/supabase.ts); bu yüzden derleme sunucusunda eksik ya da
// HTTPS olmayan bir değer varsa derleme baştan durdurulur (assertStandaloneConfig).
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

/**
 * Yalnızca EAS derleme sunucusunda (EAS_BUILD) ve development dışındaki profillerde çalışır. Yerelde `eas build`
 * komutu yapılandırmayı okurken değerler henüz yüklenmemiş olabilir; orada durdurmak gereksiz yere engellerdi.
 */
function assertStandaloneConfig() {
  const profile = process.env.EAS_BUILD_PROFILE;
  if (process.env.EAS_BUILD !== 'true' || !profile || profile === 'development') {
    return;
  }
  const required = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY', 'EXPO_PUBLIC_API_URL'];
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(
      `"${profile}" derlemesi için EAS'in "${profile}" ortamında şu değişkenler eksik: ${missing.join(', ')}. ` +
        'docs/mobil-development-build.md, "Önizleme APK\'sı" bölümüne bakın.',
    );
  }
  // Paketlenmiş uygulama Android'in sürüm (release) derlemesidir; düz HTTP isteklerine izin vermez.
  for (const name of ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_API_URL']) {
    if (!process.env[name].startsWith('https://')) {
      throw new Error(`${name} "https://" ile başlamalı; bilgisayardaki API adresi önizleme APK'sında çalışmaz.`);
    }
  }
}

assertStandaloneConfig();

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
