// Belge okuma kıyasının (#112) deneme irsaliyeleri: 18 kurgu belge. Firma adları, vergi numaraları ve adresler uydurmadır
// ("Örnek", "Kurgu", "Numune"); hiçbir gerçek firmanın belgesi değildir. Belgeyi de doğru cevabı da aynı tanımdan
// üretiyoruz: etiketleme hatası olmaz. Bedeli docs/belge-okuma.md'de yazılı: gerçek irsaliye değil, el yazısı da bir
// yazı tipi.

/** Belgenin düzeni (render.ts). */
export type SampleLayout =
  /** Klasik matbu sevk irsaliyesi: çizgili tablo. */
  | 'table'
  /** e-İrsaliye çıktısına benzeyen, küçük yazılı ve sık satırlı düzen. */
  | 'dense'
  /** Nokta vuruşlu yazıcı: eşit aralıklı yazı, çizgisiz tablo. */
  | 'dotmatrix'
  /** Koçanlı irsaliye: başlıklar matbu, kalemler el yazısı benzeri yazı tipiyle. */
  | 'pad'
  /** Dar teslim fişi: miktar ve birim aynı hücrede. */
  | 'receipt';

/** Fotoğraf koşulu (render.ts); birden fazlası birlikte uygulanabilir. */
export type PhotoEffect = 'tilt' | 'dark' | 'blur' | 'crumple';

export type SampleColumn = 'code' | 'name' | 'ordered' | 'quantity' | 'unit' | 'price' | 'amount';

export interface SampleItem {
  code?: string;
  name: string;
  /** Doğru miktar, işlem şemasının biçiminde ("1250", "12.5"). */
  quantity: string;
  /** Belgede yazan biçim ("1.250", "12,5"); verilmezse quantity. */
  printedQuantity?: string;
  unit?: string;
  /** Sipariş miktarı sütunu (sevk miktarıyla karıştırılmamalı). */
  ordered?: string;
  price?: string;
  amount?: string;
  /** Bu alanlar lekeyle tamamen kapalı: belgede hiç yazmaz, doğru cevap boş + okunamadı. */
  stained?: readonly ('name' | 'quantity')[];
  /** Üstü çizilmiş ilk miktar; doğru olan, yanına elle yazılan `quantity`. */
  strikeout?: string;
}

export interface SampleDocument {
  id: string;
  layout: SampleLayout;
  effects: readonly PhotoEffect[];
  /** Raporda görünen, ne sınandığını söyleyen kısa açıklama. */
  description: string;
  supplier: string;
  documentNumber: string;
  /** YYYY-AA-GG; belgede GG.AA.YYYY yazılır. */
  documentDate: string;
  columns: readonly SampleColumn[];
  /** Kalem olmayan satırlar: ara toplam, KDV… Kalem diye çıkarılırsa hatadır. */
  totals?: readonly (readonly [label: string, value: string])[];
  items: readonly SampleItem[];
}

const BASIC: readonly SampleColumn[] = ['name', 'quantity', 'unit'];
const WITH_CODE: readonly SampleColumn[] = ['code', 'name', 'quantity', 'unit'];

export const SAMPLE_DOCUMENTS: readonly SampleDocument[] = [
  {
    id: 'B01',
    layout: 'table',
    effects: [],
    description: 'Matbu irsaliye, düz tarama',
    supplier: 'Örnek Elektrik Malzemeleri San. ve Tic. Ltd. Şti.',
    documentNumber: 'A-004512',
    documentDate: '2026-12-01',
    columns: WITH_CODE,
    items: [
      { code: 'SGT-C16', name: 'C16 Otomatik Sigorta 1P', quantity: '48', unit: 'Adet' },
      { code: 'SGT-C25', name: 'C25 Otomatik Sigorta 1P', quantity: '24', unit: 'Adet' },
      { code: 'KKR-40', name: 'Kaçak Akım Rölesi 2x40A 30mA', quantity: '10', unit: 'Adet' },
      { code: 'PRZ-TKL', name: 'Topraklı Priz Beyaz', quantity: '120', unit: 'Adet' },
      { code: 'ANH-IKL', name: 'İkili Anahtar Beyaz', quantity: '60', unit: 'Adet' },
      { code: 'BNT-SYH', name: 'İzole Bant Siyah 19mm', quantity: '5', unit: 'Paket' },
    ],
  },
  {
    id: 'B02',
    layout: 'dense',
    effects: [],
    description: 'e-İrsaliye benzeri çıktı, 12 kalem, küçük yazı',
    supplier: 'Kurgu Kablo ve Aydınlatma A.Ş.',
    documentNumber: 'KRG2026000001187',
    documentDate: '2026-12-02',
    columns: WITH_CODE,
    items: [
      { code: '8690000100012', name: 'NYM 3x1,5 mm² Kablo', quantity: '300', unit: 'Metre' },
      { code: '8690000100029', name: 'NYM 3x2,5 mm² Kablo', quantity: '500', unit: 'Metre' },
      { code: '8690000100036', name: 'NYAF 1x2,5 mm² Mavi', quantity: '200', unit: 'Metre' },
      { code: '8690000100043', name: 'NYAF 1x2,5 mm² Kahverengi', quantity: '200', unit: 'Metre' },
      { code: '8690000100050', name: 'LED Ampul 9W E27 Beyaz', quantity: '100', unit: 'Adet' },
      { code: '8690000100067', name: 'LED Ampul 9W E27 Günışığı', quantity: '80', unit: 'Adet' },
      { code: '8690000100074', name: 'LED Panel 60x60 40W', quantity: '16', unit: 'Adet' },
      { code: '8690000100081', name: 'Etanj Armatür 2x36W', quantity: '12', unit: 'Adet' },
      { code: '8690000100098', name: 'Kablo Kanalı 40x25', quantity: '50', unit: 'Boy' },
      { code: '8690000100104', name: 'Spiral Boru 16mm', quantity: '4', unit: 'Top' },
      { code: '8690000100111', name: 'Dübel 8mm (100\'lü)', quantity: '20', unit: 'Kutu' },
      { code: '8690000100128', name: 'Kroşe 10mm', quantity: '15', unit: 'Paket' },
    ],
  },
  {
    id: 'B03',
    layout: 'table',
    effects: [],
    description: 'Fiyat, tutar ve KDV satırları var',
    supplier: 'Numune Tesisat Ticaret Ltd. Şti.',
    documentNumber: 'B-000871',
    documentDate: '2026-12-03',
    columns: ['name', 'quantity', 'unit', 'price', 'amount'],
    totals: [
      ['Ara Toplam', '14.310,00'],
      ['İskonto %5', '715,50'],
      ['KDV %20', '2.718,90'],
      ['Genel Toplam', '16.313,40'],
    ],
    items: [
      { name: 'PPRC Boru 20mm', quantity: '40', unit: 'Boy', price: '62,00', amount: '2.480,00' },
      { name: 'PPRC Dirsek 20mm 90°', quantity: '150', unit: 'Adet', price: '7,20', amount: '1.080,00' },
      { name: 'Küresel Vana 1/2"', quantity: '30', unit: 'Adet', price: '145,00', amount: '4.350,00' },
      { name: 'Sifon Körüklü 32mm', quantity: '25', unit: 'Adet', price: '96,00', amount: '2.400,00' },
      { name: 'Teflon Bant 12mm', quantity: '10', unit: 'Kutu', price: '400,00', amount: '4.000,00' },
    ],
  },
  {
    id: 'B04',
    layout: 'dotmatrix',
    effects: [],
    description: 'Nokta vuruşlu çıktı, sipariş ve sevk miktarı ayrı sütunda',
    supplier: 'Taslak Hırdavat Pazarlama Ltd. Şti.',
    documentNumber: '118204',
    documentDate: '2026-12-04',
    columns: ['code', 'name', 'ordered', 'quantity', 'unit'],
    items: [
      { code: 'VD-0412', name: 'SUNTA VİDASI 4x12', ordered: '50', quantity: '50', unit: 'PKT' },
      { code: 'VD-0440', name: 'SUNTA VİDASI 4x40', ordered: '50', quantity: '35', unit: 'PKT' },
      { code: 'MT-0810', name: 'MATKAP UCU 8x110 SDS', ordered: '24', quantity: '24', unit: 'AD' },
      { code: 'MT-1016', name: 'MATKAP UCU 10x160 SDS', ordered: '24', quantity: '12', unit: 'AD' },
      { code: 'SL-2800', name: 'ŞEFFAF SİLİKON 280ML', ordered: '48', quantity: '36', unit: 'AD' },
      { code: 'KP-0750', name: 'MONTAJ KÖPÜĞÜ 750ML', ordered: '36', quantity: '36', unit: 'AD' },
      { code: 'EL-0009', name: 'İŞ ELDİVENİ NO 9', ordered: '100', quantity: '80', unit: 'ÇFT' },
      { code: 'KS-1150', name: 'KESİCİ TAŞ 115x1,0', ordered: '200', quantity: '175', unit: 'AD' },
    ],
  },
  {
    id: 'B05',
    layout: 'table',
    effects: ['tilt'],
    description: 'Eğik çekim, binlik ayırıcılı miktarlar',
    supplier: 'Örnek Bağlantı Elemanları A.Ş.',
    documentNumber: 'ORN-2026-0933',
    documentDate: '2026-12-05',
    columns: WITH_CODE,
    items: [
      { code: 'CV-M8', name: 'Civata M8x30 Galvaniz', quantity: '1250', printedQuantity: '1.250', unit: 'Adet' },
      { code: 'SM-M8', name: 'Somun M8 Galvaniz', quantity: '2500', printedQuantity: '2.500', unit: 'Adet' },
      { code: 'PL-M8', name: 'Düz Pul M8', quantity: '5000', printedQuantity: '5.000', unit: 'Adet' },
      { code: 'TJ-M10', name: 'Tij M10 1 Metre', quantity: '75', unit: 'Boy' },
      { code: 'CD-M10', name: 'Çelik Dübel M10x80', quantity: '400', unit: 'Adet' },
    ],
  },
  {
    id: 'B06',
    layout: 'dense',
    effects: ['tilt'],
    description: 'Eğik çekim, ondalıklı miktarlar',
    supplier: 'Deneme Kablo San. ve Tic. A.Ş.',
    documentNumber: 'DNM2026000000412',
    documentDate: '2026-12-06',
    columns: WITH_CODE,
    items: [
      { code: 'BK-16', name: 'Bakır Şerit 16mm', quantity: '12.5', printedQuantity: '12,5', unit: 'Kg' },
      { code: 'LT-SN60', name: 'Lehim Teli Sn60 1mm', quantity: '2.25', printedQuantity: '2,25', unit: 'Kg' },
      { code: 'TK-50', name: 'Topraklama İletkeni 50 mm²', quantity: '137.5', printedQuantity: '137,5', unit: 'Metre' },
      { code: 'NYY-4x10', name: 'NYY 4x10 mm² Kablo', quantity: '86', unit: 'Metre' },
      { code: 'NYY-4x16', name: 'NYY 4x16 mm² Kablo', quantity: '64.5', printedQuantity: '64,5', unit: 'Metre' },
      { code: 'KP-10', name: 'Kablo Pabucu 10 mm²', quantity: '200', unit: 'Adet' },
      { code: 'KP-16', name: 'Kablo Pabucu 16 mm²', quantity: '150', unit: 'Adet' },
    ],
  },
  {
    id: 'B07',
    layout: 'receipt',
    effects: ['tilt'],
    description: 'Dar teslim fişi, miktar ve birim aynı hücrede',
    supplier: 'Kurgu Yapı Market',
    documentNumber: '20261207-031',
    documentDate: '2026-12-07',
    columns: BASIC,
    items: [
      { name: 'Çimento 42,5R 50kg', quantity: '30', unit: 'Torba' },
      { name: 'Alçı Saten 25kg', quantity: '18', unit: 'Torba' },
      { name: 'Tavan Boyası 15L', quantity: '6', unit: 'Kova' },
      { name: 'Rulo Fırça 25cm', quantity: '12', unit: 'Adet' },
    ],
  },
  {
    id: 'B08',
    layout: 'table',
    effects: ['dark'],
    description: 'Düşük ışık ve gölge',
    supplier: 'Numune Elektrik Dağıtım Ltd. Şti.',
    documentNumber: 'NED-10458',
    documentDate: '2026-12-08',
    columns: WITH_CODE,
    items: [
      { code: 'KNT-9A', name: 'Kontaktör 9A 220V', quantity: '14', unit: 'Adet' },
      { code: 'KNT-18A', name: 'Kontaktör 18A 220V', quantity: '8', unit: 'Adet' },
      { code: 'TRM-10', name: 'Termik Röle 7-10A', quantity: '9', unit: 'Adet' },
      { code: 'ZMR-ON', name: 'Zaman Rölesi 0-60sn', quantity: '6', unit: 'Adet' },
      { code: 'PNO-24', name: 'Sıva Altı Pano 24 Modül', quantity: '7', unit: 'Adet' },
      { code: 'KLM-RAY', name: 'Ray Klemens 2,5 mm²', quantity: '350', unit: 'Adet' },
    ],
  },
  {
    id: 'B09',
    layout: 'dotmatrix',
    effects: ['dark'],
    description: 'Nokta vuruşlu çıktı, düşük ışık, 10 kalem',
    supplier: 'Örnek Tesisat Malzemeleri A.Ş.',
    documentNumber: '207731',
    documentDate: '2026-12-09',
    columns: WITH_CODE,
    items: [
      { code: 'BT-075', name: 'PVC BORU 75MM 3MT', quantity: '45', unit: 'AD' },
      { code: 'BT-100', name: 'PVC BORU 100MM 3MT', quantity: '60', unit: 'AD' },
      { code: 'DR-100', name: 'PVC DİRSEK 100MM 45', quantity: '85', unit: 'AD' },
      { code: 'TE-100', name: 'PVC TE 100/100', quantity: '40', unit: 'AD' },
      { code: 'YS-075', name: 'YER SÜZGECİ 10x10', quantity: '32', unit: 'AD' },
      { code: 'CT-012', name: 'CONTA 1/2 KLİNGRİT', quantity: '500', unit: 'AD' },
      { code: 'KL-100', name: 'BORU KELEPÇESİ 100MM', quantity: '110', unit: 'AD' },
      { code: 'YP-250', name: 'PVC YAPIŞTIRICI 250GR', quantity: '18', unit: 'KUTU' },
      { code: 'FL-050', name: 'FLEXİBLE HORTUM 50CM', quantity: '96', unit: 'AD' },
      { code: 'BT-RZR', name: 'REZERVUAR İÇ TAKIM', quantity: '15', unit: 'TK' },
    ],
  },
  {
    id: 'B10',
    layout: 'dense',
    effects: ['dark', 'tilt'],
    description: 'Eğik ve karanlık, birbirine benzeyen ürün adları',
    supplier: 'Kurgu Kablo ve Aydınlatma A.Ş.',
    documentNumber: 'KRG2026000001243',
    documentDate: '2026-12-10',
    columns: WITH_CODE,
    items: [
      { code: '8690000200019', name: 'NYM 2x1,5 mm² Kablo', quantity: '100', unit: 'Metre' },
      { code: '8690000200026', name: 'NYM 2x2,5 mm² Kablo', quantity: '150', unit: 'Metre' },
      { code: '8690000200033', name: 'NYM 3x1,5 mm² Kablo', quantity: '250', unit: 'Metre' },
      { code: '8690000200040', name: 'NYM 3x2,5 mm² Kablo', quantity: '450', unit: 'Metre' },
      { code: '8690000200057', name: 'NYM 3x4 mm² Kablo', quantity: '75', unit: 'Metre' },
      { code: '8690000200064', name: 'NYM 4x2,5 mm² Kablo', quantity: '60', unit: 'Metre' },
      { code: '8690000200071', name: 'NYM 4x4 mm² Kablo', quantity: '55', unit: 'Metre' },
      { code: '8690000200088', name: 'NYM 5x2,5 mm² Kablo', quantity: '40', unit: 'Metre' },
      { code: '8690000200095', name: 'NYM 5x4 mm² Kablo', quantity: '35', unit: 'Metre' },
    ],
  },
  {
    id: 'B11',
    layout: 'table',
    effects: ['blur'],
    description: 'Netlik kaymış fotoğraf',
    supplier: 'Taslak Aydınlatma Ltd. Şti.',
    documentNumber: 'TA-3390',
    documentDate: '2026-12-11',
    columns: WITH_CODE,
    items: [
      { code: 'PRJ-50', name: 'LED Projektör 50W', quantity: '22', unit: 'Adet' },
      { code: 'PRJ-100', name: 'LED Projektör 100W', quantity: '13', unit: 'Adet' },
      { code: 'SRT-5M', name: 'Şerit LED 5 Metre', quantity: '38', unit: 'Rulo' },
      { code: 'TRF-60', name: 'LED Trafo 12V 5A', quantity: '27', unit: 'Adet' },
      { code: 'SPT-7W', name: 'Spot Armatür 7W', quantity: '64', unit: 'Adet' },
    ],
  },
  {
    id: 'B12',
    layout: 'table',
    effects: ['crumple', 'tilt'],
    description: 'Buruşuk kâğıt, aynı ürün iki satırda',
    supplier: 'Deneme Elektrik Toptan Ltd. Şti.',
    documentNumber: 'DET-7725',
    documentDate: '2026-12-12',
    columns: BASIC,
    items: [
      { name: 'Grup Priz 3\'lü 2 Metre', quantity: '20', unit: 'Adet' },
      { name: 'Uzatma Kablosu 10 Metre', quantity: '15', unit: 'Adet' },
      { name: 'Grup Priz 3\'lü 2 Metre', quantity: '35', unit: 'Adet' },
      { name: 'Sıva Üstü Buat 80x80', quantity: '90', unit: 'Adet' },
      { name: 'Kablo Bağı 200mm', quantity: '25', unit: 'Paket' },
      { name: 'Fiş Erkek Topraklı', quantity: '70', unit: 'Adet' },
    ],
  },
  {
    id: 'B13',
    layout: 'pad',
    effects: [],
    description: 'Koçanlı irsaliye, el yazısı benzeri yazı',
    supplier: 'Örnek Nalburiye',
    documentNumber: '001874',
    documentDate: '2026-12-14',
    columns: BASIC,
    items: [
      { name: 'Kablo kanalı 25x16', quantity: '30', unit: 'boy' },
      { name: 'Priz kasası', quantity: '100', unit: 'ad' },
      { name: 'Alçı', quantity: '4', unit: 'torba' },
      { name: 'C16 sigorta', quantity: '24', unit: 'ad' },
      { name: 'İzole bant', quantity: '3', unit: 'pkt' },
    ],
  },
  {
    id: 'B14',
    layout: 'pad',
    effects: ['tilt', 'dark'],
    description: 'El yazısı benzeri yazı, eğik ve karanlık',
    supplier: 'Numune Nalburiye',
    documentNumber: '002216',
    documentDate: '2026-12-15',
    columns: BASIC,
    items: [
      { name: '3x2,5 NYM kablo', quantity: '150', unit: 'm' },
      { name: 'Çiftli priz', quantity: '18', unit: 'ad' },
      { name: 'Şerit LED', quantity: '7', unit: 'rulo' },
      { name: 'Küçük buat', quantity: '65', unit: 'ad' },
    ],
  },
  {
    id: 'B15',
    layout: 'table',
    effects: ['tilt'],
    description: 'Lekeli: bir kalemin miktarı kapalı',
    supplier: 'Kurgu Aydınlatma A.Ş.',
    documentNumber: 'KA-55021',
    documentDate: '2026-12-16',
    columns: WITH_CODE,
    items: [
      { code: 'AVZ-01', name: 'Avize Duyu E27', quantity: '140', unit: 'Adet' },
      { code: 'AVZ-02', name: 'Avize Duyu E14', quantity: '95', unit: 'Adet' },
      { code: 'SNS-01', name: 'Hareket Sensörü 360°', quantity: '16', unit: 'Adet', stained: ['quantity'] },
      { code: 'DMR-01', name: 'Dimmer Anahtar 400W', quantity: '28', unit: 'Adet' },
      { code: 'ZLL-01', name: 'Kapı Zili Kablosuz', quantity: '11', unit: 'Adet' },
    ],
  },
  {
    id: 'B16',
    layout: 'dense',
    effects: ['tilt'],
    description: 'Lekeli: bir kalemin adı, bir kalemin miktarı kapalı',
    supplier: 'Deneme Kablo San. ve Tic. A.Ş.',
    documentNumber: 'DNM2026000000498',
    documentDate: '2026-12-17',
    columns: BASIC,
    items: [
      { name: 'CAT6 UTP Kablo', quantity: '305', unit: 'Metre' },
      { name: 'RJ45 Konnektör', quantity: '200', unit: 'Adet' },
      { name: 'Patch Panel 24 Port', quantity: '4', unit: 'Adet', stained: ['name'] },
      { name: 'Data Prizi İkili', quantity: '45', unit: 'Adet' },
      { name: 'TV Anten Kablosu RG6', quantity: '180', unit: 'Metre', stained: ['quantity'] },
      { name: 'Diafon Kablosu 6x0,5', quantity: '220', unit: 'Metre' },
      { name: 'Yangın Kablosu 2x1,5', quantity: '130', unit: 'Metre' },
    ],
  },
  {
    id: 'B17',
    layout: 'table',
    effects: ['crumple'],
    description: 'Elle düzeltilmiş miktar, birim sütunu yok',
    supplier: 'Taslak Elektrik Ticaret',
    documentNumber: 'TE-0619',
    documentDate: '2026-12-18',
    columns: ['code', 'name', 'quantity'],
    items: [
      { code: 'SYC-1F', name: 'Monofaze Sayaç Panosu', quantity: '5' },
      { code: 'SYC-3F', name: 'Trifaze Sayaç Panosu', quantity: '15', strikeout: '12' },
      { code: 'NTR-07', name: 'Nötr Barası 7 Delik', quantity: '42' },
      { code: 'TPR-1M', name: 'Topraklama Çubuğu 1,5m', quantity: '8', strikeout: '10' },
      { code: 'KSP-20', name: 'Kesit Pense 20cm', quantity: '6' },
    ],
  },
  {
    id: 'B18',
    layout: 'dense',
    effects: ['tilt'],
    description: 'Uzun belge: 25 kalem',
    supplier: 'Örnek Elektrik Malzemeleri San. ve Tic. Ltd. Şti.',
    documentNumber: 'ORE2026000003306',
    documentDate: '2026-12-19',
    columns: WITH_CODE,
    items: [
      { code: 'E-1001', name: 'B10 Otomatik Sigorta 1P', quantity: '36', unit: 'Adet' },
      { code: 'E-1002', name: 'B16 Otomatik Sigorta 1P', quantity: '72', unit: 'Adet' },
      { code: 'E-1003', name: 'C10 Otomatik Sigorta 1P', quantity: '54', unit: 'Adet' },
      { code: 'E-1004', name: 'C16 Otomatik Sigorta 1P', quantity: '96', unit: 'Adet' },
      { code: 'E-1005', name: 'C20 Otomatik Sigorta 1P', quantity: '48', unit: 'Adet' },
      { code: 'E-1006', name: 'C32 Otomatik Sigorta 3P', quantity: '18', unit: 'Adet' },
      { code: 'E-1007', name: 'C63 Otomatik Sigorta 3P', quantity: '9', unit: 'Adet' },
      { code: 'E-1101', name: 'Tekli Anahtar Beyaz', quantity: '130', unit: 'Adet' },
      { code: 'E-1102', name: 'İkili Anahtar Beyaz', quantity: '85', unit: 'Adet' },
      { code: 'E-1103', name: 'Komütatör Anahtar Beyaz', quantity: '55', unit: 'Adet' },
      { code: 'E-1104', name: 'Vavien Anahtar Beyaz', quantity: '65', unit: 'Adet' },
      { code: 'E-1105', name: 'Topraklı Priz Beyaz', quantity: '210', unit: 'Adet' },
      { code: 'E-1106', name: 'Çocuk Korumalı Priz Beyaz', quantity: '115', unit: 'Adet' },
      { code: 'E-1201', name: 'Çerçeve Tekli Beyaz', quantity: '400', unit: 'Adet' },
      { code: 'E-1202', name: 'Çerçeve İkili Beyaz', quantity: '160', unit: 'Adet' },
      { code: 'E-1203', name: 'Çerçeve Üçlü Beyaz', quantity: '70', unit: 'Adet' },
      { code: 'E-1301', name: 'Kasa Derin Sıva Altı', quantity: '500', unit: 'Adet' },
      { code: 'E-1302', name: 'Buat Kare 100x100', quantity: '45', unit: 'Adet' },
      { code: 'E-1401', name: 'Spiral Boru 16mm', quantity: '12', unit: 'Top' },
      { code: 'E-1402', name: 'Spiral Boru 20mm', quantity: '8', unit: 'Top' },
      { code: 'E-1403', name: 'Halojen Free Boru 20mm', quantity: '90', unit: 'Boy' },
      { code: 'E-1501', name: 'Klemens 2,5 mm² 12\'li', quantity: '34', unit: 'Adet' },
      { code: 'E-1502', name: 'Klemens 6 mm² 12\'li', quantity: '26', unit: 'Adet' },
      { code: 'E-1601', name: 'Kablo Bağı 100mm', quantity: '14', unit: 'Paket' },
      { code: 'E-1602', name: 'Kablo Bağı 300mm', quantity: '19', unit: 'Paket' },
    ],
  },
];
