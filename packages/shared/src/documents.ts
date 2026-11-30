import { z } from 'zod';

import { operationItemInputSchema } from './operations.js';

// İrsaliye okuma (7. hafta, #104). Çalışan irsaliyenin fotoğrafını gönderir; Claude kalemleri yapılandırılmış çıktı
// olarak çıkarır; çalışan kalemleri telefonda inceleyip düzeltir ve onay bekleyen bir giriş işlemi açar. Model stok
// yazmaz, işlemi de model değil kullanıcı açar (mimari değişmez 1 ve 11). Fotoğraf sunucuda saklanmaz.

/** Belge okumada kabul edilen görüntü türleri (Claude'un desteklediklerinden; telefon JPEG gönderir). */
export const DOCUMENT_IMAGE_MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type DocumentImageMediaType = (typeof DOCUMENT_IMAGE_MEDIA_TYPES)[number];

/**
 * Görüntünün base64 metninin üst sınırı (~1,35 MB görüntü). API'nin JSON gövde sınırı 2 MB (app.setup.ts); bu uç için
 * ayrı sınır açılmaz. Telefon görüntüyü göndermeden önce küçültür (uzun kenar en fazla 2000 px, JPEG): böyle bir
 * fotoğraf genellikle 300–800 KB olur.
 */
export const MAX_DOCUMENT_IMAGE_BASE64_LENGTH = 1_800_000;

/** POST /v1/documents/read. Görüntü yalnızca bellekte tutulur ve modele gönderilir; diske ya da loga yazılmaz. */
export const readDocumentSchema = z.object({
  image: z.object({
    mediaType: z.enum(DOCUMENT_IMAGE_MEDIA_TYPES),
    data: z
      .string()
      .min(1)
      .max(MAX_DOCUMENT_IMAGE_BASE64_LENGTH, 'Görüntü çok büyük; fotoğrafı küçültüp tekrar gönderin.')
      .regex(/^[A-Za-z0-9+/]+={0,2}$/, 'Görüntü base64 biçiminde olmalı.'),
  }),
});
export type ReadDocumentInput = z.infer<typeof readDocumentSchema>;

/**
 * Modelin döndürdüğü çıktı (structured outputs; strict JSON şeması bu şemadan üretilir). Alanlar modele giden araç
 * şemaları gibi snake_case. Bütün alanlar zorunlu ama boş (null) olabilir: model okuyamadığı alanı tahmin etmez, boş
 * bırakır (mimari değişmez 11). Alan sırası da anlamlı: model nesneyi şemadaki sırayla yazar; önce belgenin irsaliye
 * olup olmadığına, en son her kalemin okunamadı işaretine karar verir.
 */
export const documentExtractionSchema = z.object({
  is_delivery_note: z
    .boolean()
    .describe('Görüntü bir irsaliye ya da sevk belgesi mi. Değilse false ve items boş.'),
  document_number: z.string().nullable().describe('İrsaliye numarası, belgede yazdığı gibi; okunamıyorsa null.'),
  document_date: z.string().nullable().describe('Düzenleme tarihi, YYYY-AA-GG biçiminde; okunamıyorsa null.'),
  supplier_name: z
    .string()
    .nullable()
    .describe('Malı gönderen (düzenleyen) firmanın unvanı, belgede yazdığı gibi; okunamıyorsa null.'),
  items: z
    .array(
      z.object({
        name: z.string().nullable().describe('Ürün adı ve açıklaması, belgede yazdığı gibi; okunamıyorsa null.'),
        code: z.string().nullable().describe('Belgedeki ürün kodu ya da barkod; yoksa ya da okunamıyorsa null.'),
        quantity: z
          .string()
          .nullable()
          .describe('Miktar: binlik ayırıcı olmadan, ondalık ayırıcı nokta (ör. "1250" ya da "12.5"); okunamıyorsa null.'),
        unit: z.string().nullable().describe('Birim, belgede yazdığı gibi (adet, koli, kg, m, top); yoksa ya da okunamıyorsa null.'),
        unreadable: z
          .boolean()
          .describe('Bu kalemin ad, miktar ya da birim alanlarından biri okunamadıysa ya da emin değilsen true.'),
      }),
    )
    .describe('Belgedeki mal kalemleri, belgedeki sırayla. Toplam, KDV ve fiyat satırları kalem değildir.'),
});
export type DocumentExtraction = z.infer<typeof documentExtractionSchema>;

/** Okunan bir kalem için katalogdaki aday ürün (en iyi 3, benzerlik sırasıyla). */
export const documentProductCandidateSchema = z.object({
  productId: z.uuid(),
  sku: z.string(),
  name: z.string(),
  baseUnit: z.string(),
  /** Ana birim ve tanımlı diğer birimler (koli, makara); inceleme ekranı birimi bunlardan seçtirir. */
  units: z.array(z.string()),
  /**
   * 0–1 arası benzerlik (stok kodu ya da barkod tam eşleşirse 1). Sıralama içindir; ölçülmüş bir güven oranı
   * olmadığı için ekranda yüzde olarak gösterilmez (docs/tasarim.md).
   */
  score: z.number(),
  /** Aday bir alternatif adla bulunduysa o ad. */
  matchedAlias: z.string().nullable(),
});
export type DocumentProductCandidate = z.infer<typeof documentProductCandidateSchema>;

export const documentPartyCandidateSchema = z.object({
  partyId: z.uuid(),
  name: z.string(),
});
export type DocumentPartyCandidate = z.infer<typeof documentPartyCandidateSchema>;

export const documentReadItemSchema = z.object({
  name: z.string().nullable(),
  code: z.string().nullable(),
  /** İşlem şemasının miktar biçiminde (ör. "12.5"); okunamadıysa ya da geçersizse null. */
  quantity: z.string().nullable(),
  unit: z.string().nullable(),
  /** Model işaretlediyse ya da ad veya miktar boşsa true. Kullanıcı alanı doldurmadan işlem açılamaz. */
  unreadable: z.boolean(),
  candidates: z.array(documentProductCandidateSchema),
});
export type DocumentReadItem = z.infer<typeof documentReadItemSchema>;

/** POST /v1/documents/read cevabı. */
export const documentReadResultSchema = z.object({
  /** Okumanın model çağrısı kaydı (ai_runs). İşlem açılırken gönderilir: işlemin bir okumadan geldiği doğrulanır. */
  readId: z.uuid(),
  isDeliveryNote: z.boolean(),
  documentNumber: z.string().nullable(),
  /** YYYY-AA-GG; geçerli bir tarih okunamadıysa null. */
  documentDate: z.string().nullable(),
  supplierName: z.string().nullable(),
  /** Tedarikçi adına göre şirketin aktif tedarikçilerinden adaylar (en fazla 3). */
  supplierCandidates: z.array(documentPartyCandidateSchema),
  items: z.array(documentReadItemSchema),
});
export type DocumentReadResult = z.infer<typeof documentReadResultSchema>;

/**
 * POST /v1/documents/operations: incelenmiş kalemlerden onay bekleyen giriş işlemi (kaynak DOCUMENT). Kalemler
 * ekrandaki işlem formuyla aynı kurallardan geçer; okunamayan bir alan kullanıcı doldurmadan buraya gelemez (ürün ve
 * miktar zorunlu). Stok yine yalnızca onay ucundan değişir.
 */
export const createDocumentOperationSchema = z.object({
  readId: z.uuid(),
  /** Tedarikçi (cari). */
  partyId: z.uuid().optional(),
  note: z.string().trim().max(500).optional(),
  items: z.array(operationItemInputSchema.omit({ targetWarehouseId: true })).min(1).max(100),
});
export type CreateDocumentOperationInput = z.infer<typeof createDocumentOperationSchema>;
