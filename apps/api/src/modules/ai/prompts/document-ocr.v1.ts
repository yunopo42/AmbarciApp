import { DOCUMENT_PROMPT_V1 } from './document.v1.js';
import type { DocumentPrompt } from './document.v1.js';

// Belge okuma kıyasının (#112) OCR kolu: model görüntüyü değil, Tesseract'ın görüntüden çıkardığı yazıyı okur. Yalnızca
// ölçüm betiği kullanır (scripts/document-comparison). Sistem promptu üretimdekiyle aynıdır; kollar arasında değişen
// tek şey girdi ve onu anlatan bu yönerge olsun diye.
export const DOCUMENT_OCR_PROMPT_V1: DocumentPrompt = {
  version: 'document-ocr-v1',
  system: DOCUMENT_PROMPT_V1.system,
  instruction:
    'Yukarıdaki metin, bir irsaliyenin fotoğrafından OCR programıyla çıkarıldı; görüntü sende yok. Metinde yanlış okunmuş harfler, karışmış satırlar ve sütunlar olabilir. İrsaliyenin başlık bilgilerini ve mal kalemlerini istenen biçimde çıkar. Ürün adında OCR hatası olduğu açık olan harfleri düzeltebilirsin (ör. "kabIo" yerine "kablo"). Miktarı düzeltme: hangi kaleme ait olduğundan ya da değerinden emin değilsen null bırak ve o kalemde unreadable alanını true yap.',
};
