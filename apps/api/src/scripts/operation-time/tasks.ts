// İşlem süresi deneyinin (#163) görevleri ve sırası. Aynı görev üç yolla yapılır: web'deki işlem formu, asistana yazarak,
// asistana konuşarak. Yöntem docs/degerlendirme.md'de ("İşlem süresi deneyi").

export const ARM_IDS = ['form', 'text', 'voice'] as const;
export type ArmId = (typeof ARM_IDS)[number];

export interface Arm {
  title: string;
  /** İşlemin veritabanındaki kaynağı: yanlış yolla yapılan deneme böyle yakalanır. */
  source: 'SCREEN' | 'CHAT';
  /** Kronometre başlamadan önce telefonda açık olması gereken ekran. */
  ready: string;
  /** Görevle birlikte, süre başlayınca gösterilir. */
  steps: string;
}

export const ARMS: Record<ArmId, Arm> = {
  form: {
    title: 'Form',
    source: 'SCREEN',
    ready: 'Telefonun TARAYICISINDA web panelinin Gösterge paneli sayfasını aç. Formu henüz açma.',
    steps: 'Yeni stok işlemi → formu doldur → Özeti gör → Onayla ve stoğa işle',
  },
  text: {
    title: 'Asistan, yazarak',
    source: 'CHAT',
    ready: 'Ambarcı UYGULAMASINDA Asistan sekmesini aç, sağ üstten yeni sohbet başlat. Henüz yazma.',
    steps: 'İsteğini klavyeyle yaz (mikrofon yok) → Gönder → kartı oku → Onayla',
  },
  voice: {
    title: 'Asistan, konuşarak',
    source: 'CHAT',
    ready: 'Ambarcı UYGULAMASINDA Asistan sekmesini aç, sağ üstten yeni sohbet başlat. Henüz konuşma.',
    steps: 'Mikrofona bas, isteğini söyle → Gönder → kartı oku → Onayla',
  },
};

export interface TaskItem {
  sku: string;
  /** Kullanıcıya gösterilen ad: katalogdaki adın kendisi, asistana söylenecek cümle değil. */
  name: string;
  /** Ana birimde, sondaki sıfırlar olmadan. Sayıya çevrilmez (ADR-003). */
  quantity: string;
  unit: string;
}

export interface Task {
  id: string;
  type: 'STOCK_IN' | 'STOCK_OUT' | 'TRANSFER';
  warehouse: string;
  targetWarehouse: string | null;
  items: readonly TaskItem[];
}

const MAIN = 'Merkez Depo';
const VEHICLE = 'Servis Aracı 1';
const BOX: TaskItem = { sku: 'BUA-SVA', name: 'Sıva altı buat', quantity: '20', unit: 'adet' };
const SOCKET: TaskItem = { sku: 'PRZ-TOP-B', name: 'Topraklı priz, beyaz', quantity: '5', unit: 'adet' };
const THREE_ITEMS: readonly TaskItem[] = [
  { sku: 'LED-AMP-9', name: 'LED ampul 9 W E27', quantity: '10', unit: 'adet' },
  { sku: 'SGR-C25', name: 'Otomatik sigorta C25 1 kutup', quantity: '6', unit: 'adet' },
  { sku: 'KBL-NYM-315', name: 'NYM kablo 3x1,5 mm²', quantity: '50', unit: 'metre' },
];

/**
 * Görevler çift çift birbirini götürür (çıkış–giriş, gidiş–dönüş): her yol altı görevi de yapınca stok başladığı yere
 * döner. Girişte maliyet girilmez, o yüzden ortalama maliyet de değişmez (ADR-003).
 */
export const TASKS: readonly Task[] = [
  { id: 'G1', type: 'STOCK_OUT', warehouse: MAIN, targetWarehouse: null, items: [BOX] },
  { id: 'G2', type: 'TRANSFER', warehouse: MAIN, targetWarehouse: VEHICLE, items: [SOCKET] },
  { id: 'G3', type: 'STOCK_OUT', warehouse: MAIN, targetWarehouse: null, items: THREE_ITEMS },
  { id: 'G4', type: 'STOCK_IN', warehouse: MAIN, targetWarehouse: null, items: [BOX] },
  { id: 'G5', type: 'TRANSFER', warehouse: VEHICLE, targetWarehouse: MAIN, items: [SOCKET] },
  { id: 'G6', type: 'STOCK_IN', warehouse: MAIN, targetWarehouse: null, items: THREE_ITEMS },
];

/**
 * Üç yolun altı sıralaması, her görevde biri: her yol iki kez birinci, iki kez ikinci, iki kez üçüncü yapılır. Eş
 * görevler (G1–G4, G2–G5, G3–G6) ters sırayla yapılır; tekrarın kazandırdığı hız aynı türün içinde de dengelenir.
 */
const ORDERS: readonly (readonly ArmId[])[] = [
  ['form', 'text', 'voice'],
  ['text', 'voice', 'form'],
  ['voice', 'form', 'text'],
  ['voice', 'text', 'form'],
  ['form', 'voice', 'text'],
  ['text', 'form', 'voice'],
];

/** Isınma: iki arayüzü de bir kez kullandırır, sonuca girmez, birbirini götürür. */
const PRACTICE: readonly PlannedTrial[] = [
  {
    key: 'A1-form',
    practice: true,
    arm: 'form',
    task: { id: 'A1', type: 'STOCK_OUT', warehouse: MAIN, targetWarehouse: null, items: [{ ...BOX, quantity: '1' }] },
  },
  {
    key: 'A2-text',
    practice: true,
    arm: 'text',
    task: { id: 'A2', type: 'STOCK_IN', warehouse: MAIN, targetWarehouse: null, items: [{ ...BOX, quantity: '1' }] },
  },
];

export interface PlannedTrial {
  key: string;
  practice: boolean;
  arm: ArmId;
  task: Task;
}

export function plannedTrials(): PlannedTrial[] {
  return [
    ...PRACTICE,
    ...TASKS.flatMap((task, index) =>
      (ORDERS[index] ?? ARM_IDS).map((arm): PlannedTrial => ({ key: `${task.id}-${arm}`, practice: false, arm, task })),
    ),
  ];
}

const TYPE_LABELS: Record<Task['type'], string> = { STOCK_IN: 'Giriş', STOCK_OUT: 'Çıkış', TRANSFER: 'Transfer' };

/** Görev cümle değil alan alan gösterilir: hazır cümle asistana, hazır alan sırası forma avantaj olurdu. */
export function describeTask(task: Task): string {
  return [
    `Tür    : ${TYPE_LABELS[task.type]}`,
    `Depo   : ${task.warehouse}${task.targetWarehouse ? ` → ${task.targetWarehouse}` : ''}`,
    ...task.items.map((item, index) => `${index === 0 ? 'Kalem  :' : '        '} ${item.name}: ${item.quantity} ${item.unit}`),
  ].join('\n');
}

export function taskTitle(task: Task): string {
  return `${TYPE_LABELS[task.type]}, ${task.items.length} kalem`;
}
