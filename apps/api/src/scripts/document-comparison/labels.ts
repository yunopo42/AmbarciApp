// Belge okuma kıyasının (#112) etiketleri: her görüntü için doğru cevap. Biçim, modelin çıktısının normalleştirilmiş
// haliyle aynı alanları taşır (documents/document-normalize.ts). Görüntüler ve etiket dosyası bir klasörde durur; betik
// kümenin nasıl hazırlandığını bilmez. İleride gerçek irsaliye toplanırsa aynı biçimde etiketlenip aynı betikle ölçülür.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { DOCUMENT_IMAGE_MEDIA_TYPES, MAX_DOCUMENT_IMAGE_BASE64_LENGTH } from '@ambarci/shared';
import type { DocumentImageMediaType } from '@ambarci/shared';
import { z } from 'zod';

import type { SampleDocument } from './sample-documents.js';

/** Deponun kökü (dosya apps/api/dist/scripts/document-comparison altında çalışır). */
export const repoRoot = fileURLToPath(new URL('../../../../../', import.meta.url));

/** Etiketler ve sonuçlar depoda; görüntüler ve modelin ham cevapları değil (.gitignore). */
export const comparisonDirectory = path.join(repoRoot, 'eval', 'document-reading');
export const labelsFile = path.join(comparisonDirectory, 'labels.json');
export const imagesDirectory = path.join(comparisonDirectory, 'images');

const labelledItemSchema = z.object({
  /** null: belgede okunamıyor (lekeli). */
  name: z.string().nullable(),
  code: z.string().nullable(),
  quantity: z.string().nullable(),
  /** null: belgede birim yok. */
  unit: z.string().nullable(),
  /** Adı ya da miktarı insan gözüyle de okunamayan kalem; model de okunamadı demeli. */
  unreadable: z.boolean(),
});
export type LabelledItem = z.infer<typeof labelledItemSchema>;

const labelledDocumentSchema = z.object({
  id: z.string().regex(/^[A-Z]\d{2,3}$/),
  image: z.string(),
  description: z.string(),
  documentNumber: z.string().nullable(),
  documentDate: z.string().nullable(),
  supplierName: z.string().nullable(),
  items: z.array(labelledItemSchema).min(1),
});
export type LabelledDocument = z.infer<typeof labelledDocumentSchema>;

export const labelSetSchema = z.object({
  /** Kümenin kaynağı; raporda aynen yazılır (gerçek irsaliye mi, kurgu belge mi). */
  source: z.string().min(1),
  documents: z.array(labelledDocumentSchema).min(1),
});
export type LabelSet = z.infer<typeof labelSetSchema>;

/** Kurgu belgenin doğru cevabı, belgeyi çizen tanımdan üretilir. Lekeli alan belgede hiç yazmadığı için boştur. */
export function labelOf(document: SampleDocument): LabelledDocument {
  const printed = new Set(document.columns);
  return {
    id: document.id,
    image: `${document.id}.jpg`,
    description: document.description,
    documentNumber: document.documentNumber,
    documentDate: document.documentDate,
    supplierName: document.supplier,
    items: document.items.map((item) => {
      const stained = new Set(item.stained ?? []);
      return {
        name: stained.has('name') ? null : item.name,
        code: printed.has('code') ? (item.code ?? null) : null,
        quantity: stained.has('quantity') ? null : item.quantity,
        unit: printed.has('unit') ? (item.unit ?? null) : null,
        unreadable: stained.size > 0,
      };
    }),
  };
}

export function readLabels(file: string = labelsFile): LabelSet {
  if (!existsSync(file)) {
    throw new Error(`Etiket dosyası yok: ${file}. Önce deneme belgelerini üret: pnpm measure:documents --generate`);
  }
  return labelSetSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
}

export interface DocumentImage {
  mediaType: DocumentImageMediaType;
  /** base64, satır sonu olmadan. */
  data: string;
  bytes: Buffer;
}

/** Görüntü, uygulamanın kabul ettiği tür ve boyutta olmalı: ölçüm üretimde gönderilemeyecek bir görüntüyle yapılmaz. */
export function readImage(document: LabelledDocument, directory: string = imagesDirectory): DocumentImage {
  const file = path.join(directory, document.image);
  if (!existsSync(file)) {
    throw new Error(`Görüntü yok: ${file}. Önce deneme belgelerini üret: pnpm measure:documents --generate`);
  }
  const extension = path.extname(file).toLowerCase().replace('.jpg', '.jpeg').slice(1);
  const mediaType = DOCUMENT_IMAGE_MEDIA_TYPES.find((type) => type === `image/${extension}`);
  if (!mediaType) {
    throw new Error(`${document.image}: desteklenmeyen görüntü türü.`);
  }
  const bytes = readFileSync(file);
  const data = bytes.toString('base64');
  if (data.length > MAX_DOCUMENT_IMAGE_BASE64_LENGTH) {
    throw new Error(`${document.image}: görüntü uygulamanın sınırından büyük (${data.length} karakter base64).`);
  }
  return { mediaType, data, bytes };
}
