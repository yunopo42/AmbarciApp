import type { DocumentProductCandidate, DocumentReadResult } from '@ambarci/shared';
import { describe, expect, it } from 'vitest';

import {
  hasProblems,
  initialReview,
  matchUnit,
  quantityOf,
  reviewProblems,
  reviewProduct,
  toDocumentOperation,
  withProduct,
} from '../src/index.js';

// İrsaliye inceleme ekranının kuralları (#104): yalnızca tam eşleşen ürün ön seçilir, birim belgeye göre seçilir ama
// kısaltma tahmin edilmez, okunamayan alan doldurulmadan işlem açılmaz, istek yalnızca seçili kalemlerle kurulur.

const READ_ID = '6a3f2c10-4b1e-4c8a-9d2e-0a0b0c0d0e00';
const MAIN = '6a3f2c10-4b1e-4c8a-9d2e-0a0b0c0d0e01';
const BRANCH = '6a3f2c10-4b1e-4c8a-9d2e-0a0b0c0d0e02';
const SUPPLIER = '6a3f2c10-4b1e-4c8a-9d2e-0a0b0c0d0e03';

const CABLE: DocumentProductCandidate = {
  productId: '6a3f2c10-4b1e-4c8a-9d2e-0a0b0c0d0e11',
  sku: 'KBL-325',
  name: 'NYM kablo 3x2,5',
  baseUnit: 'metre',
  units: ['metre', 'makara'],
  score: 0.71,
  matchedAlias: null,
};
const SOCKET: DocumentProductCandidate = {
  productId: '6a3f2c10-4b1e-4c8a-9d2e-0a0b0c0d0e12',
  sku: 'PRZ-01',
  name: 'Topraklı priz',
  baseUnit: 'adet',
  units: ['adet', 'Koli'],
  score: 1,
  matchedAlias: null,
};

function result(overrides: Partial<DocumentReadResult> = {}): DocumentReadResult {
  return {
    readId: READ_ID,
    isDeliveryNote: true,
    documentNumber: 'A-004512',
    documentDate: '2026-12-01',
    supplierName: 'ABC Elektrik San. ve Tic. Ltd. Şti.',
    supplierCandidates: [{ partyId: SUPPLIER, name: 'ABC Elektrik' }],
    items: [
      { name: 'NYM 3x2,5 kablo', code: null, quantity: '2.5', unit: 'makara', unreadable: false, candidates: [CABLE] },
      { name: 'Priz', code: 'BRK-PRZ-0017', quantity: '40', unit: 'koli', unreadable: false, candidates: [SOCKET, CABLE] },
      { name: null, code: null, quantity: null, unit: null, unreadable: true, candidates: [] },
    ],
    ...overrides,
  };
}

describe('İrsaliye inceleme: ilk hâl', () => {
  it('yalnızca kodla tam eşleşen ürün seçili gelir; benzer adlı aday seçilmez', () => {
    const state = initialReview(result(), [MAIN, BRANCH]);
    expect(state.lines.map((line) => line.product?.sku ?? null)).toEqual([null, 'PRZ-01', null]);
    expect(state.lines.every((line) => line.included)).toBe(true);
  });

  it('miktar Türkçe yazımla forma gelir; okunamayan miktar boş', () => {
    const state = initialReview(result(), [MAIN]);
    expect(state.lines.map((line) => line.quantityInput)).toEqual(['2,5', '40', '']);
  });

  it('tedarikçi seçilmez; depo yalnızca kullanıcının tek deposu varsa seçili; not irsaliye numarasıyla', () => {
    expect(initialReview(result(), [MAIN])).toMatchObject({ partyId: null, warehouseId: MAIN, note: 'İrsaliye A-004512' });
    expect(initialReview(result({ documentNumber: null }), [MAIN, BRANCH])).toMatchObject({ warehouseId: null, note: '' });
  });
});

describe('İrsaliye inceleme: birim', () => {
  it('belgedeki birim ürünün birimlerindense o (harf farkı gözetilmez), değilse ana birim; kısaltma tahmin edilmez', () => {
    const socket = reviewProduct(SOCKET);
    expect(matchUnit(socket, 'koli')).toBe('Koli');
    expect(matchUnit(reviewProduct(CABLE), 'm')).toBe('metre');
    expect(matchUnit(reviewProduct(CABLE), null)).toBe('metre');
  });

  it('ürün seçilince birim belgeye göre yeniden seçilir', () => {
    const [cableLine] = initialReview(result(), [MAIN]).lines;
    expect(cableLine && withProduct(cableLine, reviewProduct(CABLE))).toMatchObject({ product: { sku: 'KBL-325' }, unit: 'makara' });
  });
});

describe('İrsaliye inceleme: kurallar ve istek', () => {
  it('miktar: virgül ya da nokta ondalık, sıfır ve geçersiz biçim reddedilir', () => {
    expect(quantityOf('12,5')).toBe('12.5');
    expect(quantityOf('40')).toBe('40');
    expect(quantityOf('0')).toBeNull();
    expect(quantityOf('1.250,5')).toBeNull();
    expect(quantityOf('')).toBeNull();
  });

  it('ürünü ya da miktarı eksik seçili kalem ve seçilmemiş depo işlem açtırmaz; çıkarılan kalem sayılmaz', () => {
    const state = initialReview(result(), [MAIN, BRANCH]);
    const problems = reviewProblems(state);
    expect(problems.lines).toEqual({ '0': 'Ürünü seç.', '2': 'Ürünü seç.' });
    expect(problems.form).toEqual(['Malın girdiği depoyu seç.']);
    expect(hasProblems(problems)).toBe(true);

    const fixed = {
      ...state,
      warehouseId: MAIN,
      lines: state.lines.map((line) => {
        if (line.key === '0') {
          return withProduct(line, reviewProduct(CABLE));
        }
        return line.key === '2' ? { ...line, included: false } : line;
      }),
    };
    expect(hasProblems(reviewProblems(fixed))).toBe(false);
    expect(reviewProblems({ ...fixed, lines: fixed.lines.map((line) => ({ ...line, included: false })) }).form).toEqual([
      'En az bir kalem seçili olmalı.',
    ]);
  });

  it('istek yalnızca seçili kalemlerle; ana birim gönderilmez, diğer birim gönderilir; tedarikçi ve not varsa', () => {
    const state = initialReview(result(), [MAIN]);
    const ready = {
      ...state,
      partyId: SUPPLIER,
      lines: state.lines.map((line) => {
        if (line.key === '0') {
          return withProduct(line, reviewProduct(CABLE));
        }
        if (line.key === '1') {
          return { ...line, unit: 'adet', quantityInput: '480' };
        }
        return { ...line, included: false };
      }),
    };
    expect(toDocumentOperation(READ_ID, ready)).toEqual({
      readId: READ_ID,
      partyId: SUPPLIER,
      note: 'İrsaliye A-004512',
      items: [
        { productId: CABLE.productId, warehouseId: MAIN, quantity: '2.5', unit: 'makara' },
        { productId: SOCKET.productId, warehouseId: MAIN, quantity: '480' },
      ],
    });
  });
});
