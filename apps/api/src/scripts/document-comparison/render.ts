// Kurgu irsaliyeyi "telefonla çekilmiş" görünen bir sayfaya çevirir (#112): belge HTML'i ve fotoğraf koşulları CSS/SVG.
// Bütün rastgelelik sabit tohumlu (feTurbulence seed); aynı bilgisayarda aynı görüntü çıkar.
import type { SampleColumn, SampleDocument, SampleItem } from './sample-documents.js';

/** Fotoğrafın boyutu: telefonun gönderdiği gibi uzun kenar 2000 px (apps/mobile/src/documents/pick-image.ts). */
export const PHOTO_WIDTH = 1500;
export const PHOTO_HEIGHT = 2000;

const COLUMN_TITLES: Record<SampleColumn, string> = {
  code: 'Stok Kodu',
  name: 'Malın Cinsi / Açıklama',
  ordered: 'Sipariş Mik.',
  quantity: 'Miktar',
  unit: 'Birim',
  price: 'Birim Fiyat',
  amount: 'Tutar',
};

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function turkishDate(date: string): string {
  return date.split('-').reverse().join('.');
}

function cell(item: SampleItem, column: SampleColumn): string {
  if ((column === 'name' || column === 'quantity') && item.stained?.includes(column)) {
    // Lekenin altındaki yazı hiç basılmaz: "okunamıyor" kararı yoruma açık olmasın.
    return `<td class="${column}"><span class="stain"></span>&nbsp;</td>`;
  }
  const printed = item.printedQuantity ?? item.quantity;
  if (column === 'quantity' && item.strikeout) {
    return `<td class="quantity"><s>${escapeHtml(item.strikeout)}</s> <span class="hand">${escapeHtml(printed)}</span></td>`;
  }
  const value = { ...item, quantity: printed }[column] ?? '';
  return `<td class="${column}">${escapeHtml(value)}</td>`;
}

function itemsTable(document: SampleDocument): string {
  if (document.layout === 'receipt') {
    // Dar fiş: birim ayrı sütun değil, miktarın yanında.
    const rows = document.items.map(
      (item) => `<tr>${cell(item, 'name')}<td class="quantity">${escapeHtml(`${item.quantity} ${item.unit ?? ''}`)}</td></tr>`,
    );
    return `<table><tbody>${rows.join('')}</tbody></table>`;
  }
  const title = (column: SampleColumn): string =>
    column === 'quantity' && document.columns.includes('ordered') ? 'Sevk Mik.' : COLUMN_TITLES[column];
  const head = document.columns.map((column) => `<th class="${column}">${title(column)}</th>`).join('');
  const rows = document.items.map(
    (item, index) => `<tr><td class="no">${index + 1}</td>${document.columns.map((column) => cell(item, column)).join('')}</tr>`,
  );
  // Matbu formda boş kalan satırlar da basılıdır.
  const blanks = document.layout === 'pad' || document.layout === 'table' ? Math.max(0, 9 - document.items.length) : 0;
  const blankRow = `<tr><td class="no">&nbsp;</td>${document.columns.map(() => '<td></td>').join('')}</tr>`;
  return `<table><thead><tr><th class="no">No</th>${head}</tr></thead><tbody>${rows.join('')}${blankRow.repeat(blanks)}</tbody></table>`;
}

function paper(document: SampleDocument): string {
  const totals = (document.totals ?? [])
    .map(([label, value]) => `<div><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`)
    .join('');
  const title = { table: 'SEVK İRSALİYESİ', dense: 'e-İRSALİYE', dotmatrix: 'SEVK İRSALİYESİ', pad: 'SEVK İRSALİYESİ', receipt: 'TESLİM FİŞİ' }[
    document.layout
  ];
  return `
  <div class="paper ${document.layout}">
    <header>
      <div class="supplier">
        <h1>${escapeHtml(document.supplier)}</h1>
        <p>Örnek Mah. Deneme Sok. No: 1 Ankara<br>Tel: 0312 000 00 00 &nbsp; V.D.: Örnek &nbsp; V.No: 0000000000</p>
      </div>
      <div class="meta">
        <h2>${title}</h2>
        <p>İrsaliye No: <span class="value">${escapeHtml(document.documentNumber)}</span></p>
        <p>Düzenleme Tarihi: <span class="value">${turkishDate(document.documentDate)}</span></p>
        ${document.layout === 'dense' ? '<p>Senaryo: TEMELİRSALİYE &nbsp; Tip: SEVK</p><p>Sevk Saati: 14:35</p>' : ''}
      </div>
    </header>
    <section class="buyer"><b>SAYIN</b> <span class="value">Ambar Demo Elektrik Ltd. Şti.</span><br>
      <span class="value">Deneme Cad. No: 12 Ostim / Ankara</span></section>
    ${itemsTable(document)}
    ${totals ? `<div class="totals">${totals}</div>` : ''}
    <footer><div>Teslim Eden<br><br>....................</div><div>Teslim Alan<br><br>....................</div></footer>
  </div>`;
}

const HANDWRITING = "'Segoe Print', 'Ink Free', cursive";

const LAYOUT_CSS = `
  .paper { position: relative; background: #fbfaf6; color: #1b1b1f; padding: 70px 64px; font: 25px/1.4 Arial, sans-serif; }
  h1 { font-size: 33px; margin: 0 0 8px; } h2 { font-size: 31px; margin: 0 0 12px; letter-spacing: 1px; }
  p { margin: 0 0 4px; }
  header { display: flex; justify-content: space-between; gap: 32px; margin-bottom: 26px; }
  .supplier { flex: 1.5; } .supplier p { font-size: 20px; } .meta { flex: 1; text-align: right; }
  .buyer { border: 2px solid #55555c; padding: 14px 18px; margin-bottom: 26px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 2px solid #55555c; padding: 11px 12px; text-align: left; position: relative; }
  th { background: #e4e5ea; font-size: 21px; } .no { width: 44px; text-align: center; }
  td.quantity, td.ordered, td.price, td.amount { text-align: right; }
  .totals { width: 46%; margin: 18px 0 0 auto; } .totals div { display: flex; justify-content: space-between; padding: 5px 12px; border-bottom: 1px solid #99999f; }
  footer { display: flex; justify-content: space-between; margin-top: 64px; padding: 0 60px; font-size: 21px; }
  .hand { font-family: ${HANDWRITING}; color: #1d2f86; font-size: 1.25em; font-weight: 700; }
  s { text-decoration-thickness: 4px; text-decoration-color: #1d2f86; }
  .stain { position: absolute; left: -14px; right: -10px; top: -12px; bottom: -14px; z-index: 2; background: #4a2f1b;
    border-radius: 46% 54% 58% 42% / 55% 44% 56% 45%; box-shadow: 0 0 16px 9px rgba(92, 58, 30, .55); }

  .dense { font-size: 19px; padding: 56px 52px; } .dense h1 { font-size: 24px; } .dense h2 { font-size: 24px; }
  .dense .supplier p { font-size: 16px; } .dense th { font-size: 16px; } .dense th, .dense td { padding: 6px 9px; border-width: 1px; }
  .dense footer { margin-top: 40px; font-size: 16px; }
  /* Sık satırlarda leke komşu satırın yazısına taşmasın: onların doğru cevabı okunabilir olmalı. */
  .dense .stain { left: 2px; right: 2px; top: 1px; bottom: 1px; border-radius: 14px 20px 12px 18px; box-shadow: 0 0 3px 1px rgba(92, 58, 30, .55); }

  .dotmatrix { font-family: 'Courier New', monospace; color: #33333d; font-weight: 700; background: #f7f7f1; }
  .dotmatrix h1, .dotmatrix h2 { font-size: 28px; } .dotmatrix .buyer { border: 0; padding: 0; }
  .dotmatrix th, .dotmatrix td { border: 0; padding: 7px 8px; } .dotmatrix th { background: none; border-bottom: 2px dashed #55555c; }
  .dotmatrix tbody tr:nth-child(odd) td { background: #e3efe2; }

  .pad { color: #2b3f7e; background: #fdfcf4; } .pad th, .pad td, .pad .buyer { border-color: #2b3f7e; } .pad th { background: #dde4f6; }
  .pad .value, .pad tbody td:not(.no) { font-family: ${HANDWRITING}; color: #22222c; font-size: 29px; } .pad tbody td { padding: 6px 12px; }

  .receipt { width: 640px !important; font: 700 25px/1.45 Consolas, monospace; padding: 48px 36px; }
  .receipt header { display: block; text-align: center; } .receipt .meta { text-align: center; margin-top: 18px; }
  .receipt .buyer { border-width: 2px 0; border-style: dashed; padding: 12px 0; } .receipt td { border: 0; padding: 9px 0; }
  .receipt footer { padding: 0; font-size: 19px; }
`;

/** Belgenin fotoğraf sayfası: masa zemini, kâğıt, çekim koşulları. */
export function photoHtml(document: SampleDocument, index: number): string {
  const has = (effect: SampleDocument['effects'][number]): boolean => document.effects.includes(effect);
  // Eğim belgeden belgeye değişir; hepsi aynı açıyla çekilmiş olmasın.
  const direction = index % 2 === 0 ? 1 : -1;
  const angle = direction * (3 + (index % 3) * 1.5);
  const tilt = `perspective(3200px) rotateX(${9 + (index % 3) * 2}deg) rotateY(${direction * 6}deg) rotateZ(${angle}deg) scale(.96)`;
  const paperFilters = [
    ...(has('crumple') ? ['url(#crumple)'] : []),
    ...(has('blur') ? ['blur(2.1px)'] : []),
  ].join(' ');
  const photoFilters = has('dark') ? 'filter: brightness(.5) contrast(.82) saturate(.8);' : '';
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>
  * { box-sizing: border-box; }
  body { margin: 0; width: ${PHOTO_WIDTH}px; height: ${PHOTO_HEIGHT}px; overflow: hidden; background: #6d5a47; }
  .photo { position: relative; width: 100%; height: 100%; overflow: hidden; display: flex; justify-content: center; align-items: center;
    background: ${has('tilt') || has('dark') ? 'repeating-linear-gradient(94deg, #7b6650 0 46px, #74604b 46px 92px)' : '#d9d9d6'}; ${photoFilters} }
  .sheet { ${has('tilt') ? `transform: ${tilt};` : ''} ${paperFilters ? `filter: ${paperFilters};` : ''} box-shadow: 0 12px 40px rgba(0,0,0,.35); }
  .paper { width: 1330px; min-height: ${document.layout === 'receipt' ? 0 : 1820}px; }
  ${LAYOUT_CSS}
  .folds, .shade, .grain { position: absolute; inset: 0; pointer-events: none; }
  .folds { mix-blend-mode: multiply; opacity: .5; background:
    linear-gradient(101deg, transparent 31%, #8f8a80 32%, transparent 35%), linear-gradient(12deg, transparent 47%, #9a958b 48%, transparent 52%),
    linear-gradient(154deg, transparent 62%, #8f8a80 63%, transparent 66%), linear-gradient(67deg, transparent 74%, #9a958b 75%, transparent 79%); }
  .shade { background: linear-gradient(${direction > 0 ? 118 : 242}deg, rgba(0,0,0,.62) 0 24%, rgba(0,0,0,.12) 52%, transparent 78%); }
  .grain { opacity: ${has('dark') ? '.22' : '.08'}; mix-blend-mode: overlay; }
  </style></head><body>
  <svg width="0" height="0" style="position:absolute"><filter id="crumple" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves="2" seed="${index + 7}" result="n"/>
    <feDisplacementMap in="SourceGraphic" in2="n" scale="34" xChannelSelector="R" yChannelSelector="G"/></filter></svg>
  <div class="photo">
    <div class="sheet">${paper(document)}${has('crumple') ? '<div class="folds"></div>' : ''}</div>
    ${has('dark') ? '<div class="shade"></div>' : ''}
    <svg class="grain" width="100%" height="100%"><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="${index + 1}"/>
      <feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#grain)"/></svg>
  </div></body></html>`;
}
