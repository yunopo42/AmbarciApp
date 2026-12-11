import { describe, expect, it } from 'vitest';

import { appendToDraft, barcodeDraftText, findBarcodeMatch, normalizeScannedBarcode, scanActionDraftText } from '../src/index.js';
import type { BarcodeProduct } from '../src/index.js';

// Barkod okutma (#108): okutulan kodun biçimi, arama sonuçlarından tam eşleşmenin seçilmesi ve sohbet kutusuna
// yazılan metin. Aramanın kendisi (ürün ve birim barkodu, başka şirket) apps/api/test-db/catalog.db.spec.ts'te.

const FUSE: BarcodeProduct & { sku: string } = {
  sku: 'SIG-C16',
  name: 'Otomatik sigorta C16',
  barcode: '8690000000016',
  units: [{ unit: 'koli', barcode: '8690000000123' }],
};
const CABLE: BarcodeProduct & { sku: string } = {
  sku: 'KBL-325',
  name: 'NYM kablo 3x2,5',
  barcode: null,
  units: [
    { unit: 'makara', barcode: '8690000000016' },
    { unit: 'top', barcode: null },
  ],
};

describe('okutulan kodun biçimi', () => {
  it('EAN-13, EAN-8 ve harfli Code 128 kabul edilir; kenar boşlukları atılır', () => {
    expect(normalizeScannedBarcode('8690000000016')).toBe('8690000000016');
    expect(normalizeScannedBarcode('96385074')).toBe('96385074');
    expect(normalizeScannedBarcode(' AMB-0042.B ')).toBe('AMB-0042.B');
  });

  it('katalogda olamayacak kod sunucuya sorulmaz', () => {
    for (const raw of ['', '123', 'AB 12', 'KOD/1', 'a'.repeat(65)]) {
      expect(normalizeScannedBarcode(raw)).toBeNull();
    }
  });
});

describe('tam eşleşmenin seçilmesi', () => {
  it('kod bir ürünün barkodu, başka ürünün birim barkoduysa ürün barkodu seçilir', () => {
    expect(findBarcodeMatch([CABLE, FUSE], '8690000000016')).toEqual({ product: FUSE, unit: null });
  });

  it('birim barkodu ürünü o birimle seçer', () => {
    expect(findBarcodeMatch([CABLE, FUSE], '8690000000123')).toEqual({ product: FUSE, unit: 'koli' });
  });

  it('kodu yalnızca içeren barkod eşleşme sayılmaz; birebir eşleşme yoksa null', () => {
    expect(findBarcodeMatch([FUSE], '869000000001')).toBeNull();
    expect(findBarcodeMatch([], '8690000000016')).toBeNull();
  });
});

describe('sohbet kutusuna yazılan metin', () => {
  it('ürün adı; birim barkoduysa birimi de', () => {
    expect(barcodeDraftText({ product: FUSE, unit: null })).toBe('Otomatik sigorta C16');
    expect(barcodeDraftText({ product: FUSE, unit: 'koli' })).toBe('Otomatik sigorta C16 (koli)');
  });

  it('taslağın sonuna eklenir, kullanıcı devam etsin diye sona boşluk bırakılır', () => {
    expect(appendToDraft('', 'Otomatik sigorta C16', 100)).toBe('Otomatik sigorta C16 ');
    expect(appendToDraft('3 tane  ', 'Otomatik sigorta C16', 100)).toBe('3 tane Otomatik sigorta C16 ');
  });

  it('sınır aşılacaksa taslak değişmez', () => {
    expect(appendToDraft('x'.repeat(90), 'Otomatik sigorta C16', 100)).toBeNull();
  });

  it("Tara'da seçilen işlem ürünün önüne yazılır (#138)", () => {
    expect(scanActionDraftText('IN', { product: FUSE, unit: 'koli' })).toBe('Giriş: Otomatik sigorta C16 (koli)');
    expect(scanActionDraftText('OUT', { product: FUSE, unit: null })).toBe('Çıkış: Otomatik sigorta C16');
    expect(scanActionDraftText('COUNT', { product: FUSE, unit: null })).toBe('Sayım: Otomatik sigorta C16');
  });
});
