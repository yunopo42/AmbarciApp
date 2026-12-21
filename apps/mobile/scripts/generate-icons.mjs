// Mobil ikonlar (#134): web panelinin kullandığı lucide-react ikonlarından 1x, 2x ve 3x PNG üretir.
//
// Mobilde ikon paketi yok; react-native-svg gibi yerel modül eklemek yeni uygulama derlemesi isterdi. Bunun yerine
// ikonlar siyah çizgili, saydam zeminli PNG olarak depoya girer; uygulama `Image` ile gösterir ve rengini `tintColor`
// ile verir (components/icon.tsx). React Native ekranın piksel yoğunluğuna göre @2x / @3x dosyasını kendisi seçer.
//
// Yeni ikon: ICONS listesine lucide adını (https://lucide.dev/icons) ekle, sonra depo kökünden çalıştır:
//   node apps/mobile/scripts/generate-icons.mjs
// SVG'yi web paketindeki lucide-react ve react-dom üretir (aynı sürüm, aynı çizim); PNG'yi başsız Chrome çizer.
// Chrome'un yolu CHROME_PATH ile verilebilir.
//
// Betik uygulamanın simgelerini de üretir (#160; APP_ICONS). Yalnızca onlar için, ekran ikonlarını yeniden çizmeden:
//   node apps/mobile/scripts/generate-icons.mjs --app
// Bu dosyalar app.json'da tanımlıdır ve APK'ya gömülür; değişirse yeni uygulama derlemesi gerekir.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Üretilecek ikonlar: lucide adı (dosya adı da bu). */
const ICONS = [
  // Sekme çubuğu (#134)
  'message-square',
  'package',
  'user',
  // Asistan ekranı (#136): başlık, mesaj kutusu, işlem kartı ve işlem türleri (web'deki operation-icons.ts ile aynı)
  'building-2',
  'chevron-down',
  'history',
  'message-square-plus',
  'camera',
  'mic',
  'square',
  'arrow-up',
  'pencil',
  'check',
  'circle-check',
  'undo-2',
  'arrow-down-to-line',
  'arrow-up-from-line',
  'arrow-left-right',
  'clipboard-list',
  'trash-2',
  'package-open',
  // Stok ve Tara (#138)
  'search',
  'scan-barcode',
  'flashlight',
  'flashlight-off',
  'circle-alert',
  // İşlemler (#140)
  'clock',
  'chevron-right',
];

/** Ekrandaki boyut (pt). Sekme çubuğu maketi 22 px ikon kullanıyor; daha küçük gösterim 3x dosyadan küçültülür. */
const SIZE = 22;
const SCALES = [1, 2, 3];

/** Web panelindeki marka işareti (components/brand.tsx): `primary` zeminde beyaz depo. */
const BRAND = { name: 'warehouse', color: '#fff', background: '#1E3A8A' };

/** Uygulamanın simgeleri. `px` dosyanın, `glyph` içindeki işaretin kenarı. */
const APP_ICONS = [
  // Bildirim simgesi: Android yalnızca saydamlığı okur ve rengi kendisi verir; saydam olmayan simge dolu kare görünür.
  // 96 px, 24 dp'nin en yoğun ekrandaki boyutudur.
  { file: 'notification-icon.png', px: 96, glyph: 96 },
  // Android 8+ ana ekran simgesinin ön planı. Tuval 108 dp; telefon onu daire ya da yuvarlak kare keser ve yalnızca
  // ortadaki 66 dp'lik daire her telefonda görünür. İşaret 44 dp. Zemin rengi app.json'da (adaptiveIcon).
  { file: 'adaptive-icon.png', px: 1024, glyph: 417 },
  // Düz kare simge: Android 7 ve öncesi, iOS ve expo.dev'deki proje sayfası.
  { file: 'icon.png', px: 1024, glyph: 576, background: BRAND.background },
];

const here = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.resolve(here, '../assets');
const outDir = path.join(assetsDir, 'icons');
const webRequire = createRequire(path.resolve(here, '../../web/package.json'));
const { createElement } = webRequire('react');
const { renderToStaticMarkup } = webRequire('react-dom/server');
const lucide = webRequire('lucide-react');

const chrome =
  process.env.CHROME_PATH ??
  ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(
    (candidate) => existsSync(candidate),
  );
if (!chrome) {
  throw new Error('Chrome bulunamadı; yolunu CHROME_PATH ile verin.');
}

/** "message-square" → "MessageSquare" (lucide-react'in bileşen adı). */
function componentName(name) {
  return name
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

mkdirSync(outDir, { recursive: true });
const work = mkdtempSync(path.join(tmpdir(), 'ambarci-icons-'));

/** İkonu `px` × `px` PNG'nin ortasına `glyph` boyutunda çizer; zemin verilmezse saydamdır. */
function writePng({ name, px, glyph = px, color, background = 'transparent', file }) {
  const Icon = lucide[componentName(name)];
  if (!Icon) {
    throw new Error(`lucide-react'te "${name}" ikonu yok.`);
  }
  const svg = renderToStaticMarkup(createElement(Icon, { size: glyph, color, strokeWidth: 2 }));
  const html = path.join(work, `${name}-${px}.html`);
  writeFileSync(
    html,
    `<!doctype html><html><head><style>html,body{margin:0;background:${background};overflow:hidden}svg{display:block;margin:${(px - glyph) / 2}px}</style></head><body>${svg}</body></html>`,
  );
  execFileSync(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--default-background-color=00000000',
      '--force-device-scale-factor=1',
      `--window-size=${px},${px}`,
      `--screenshot=${file}`,
      pathToFileURL(html).href,
    ],
    { stdio: 'ignore' },
  );
  console.log(path.relative(process.cwd(), file));
}

try {
  for (const { file, ...icon } of APP_ICONS) {
    writePng({ name: BRAND.name, color: BRAND.color, ...icon, file: path.join(assetsDir, file) });
  }
  for (const name of process.argv.includes('--app') ? [] : ICONS) {
    for (const scale of SCALES) {
      const file = path.join(outDir, scale === 1 ? `${name}.png` : `${name}@${scale}x.png`);
      writePng({ name, px: SIZE * scale, color: '#000', file });
    }
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}
