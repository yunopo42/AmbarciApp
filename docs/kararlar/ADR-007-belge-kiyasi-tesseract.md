# ADR-007: Belge okuma kıyası için Tesseract (yalnızca geliştirme bağımlılığı)

- **Durum:** Kabul edildi (22 Aralık 2026)
- **İlgili iş:** #112

## Bağlam

1. haftada belge okuma için klasik OCR yerine Claude Sonnet 5.5'in görüntüyü doğrudan okuması seçildi (`docs/teknik-arastirma.md`). Gerekçe araştırmaya dayanıyordu: OCR tablonun yapısını kaybeder, okuma hatası sonraki adıma taşınır. Kendi belgelerimizle ölçülmedi. Bitirme raporunda "neden klasik OCR değil?" sorusunun cevabı ölçüm olmalı. Aynı ölçüm bir soruyu daha cevaplar: yirmide bir fiyatına olan Haiku 5.5 belge için yeterli mi?

Bunun için kıyasın üçüncü kolunda bir OCR motoru gerekiyor.

## Seçenekler

1. **OCR kolunu yapmamak.** Yeni bağımlılık yok. Eksi: planlanan kıyas eksik kalır, 1. hafta kararı ölçümsüz kalır.
2. **Tesseract'ı bilgisayara program olarak kurmak.** Depoya bağımlılık girmez. Eksi: ölçümü tekrarlamak isteyen herkes aynı sürümü ve Türkçe dil dosyasını elle kurar.
3. **`tesseract.js` + `@tesseract.js-data/tur`, geliştirme bağımlılığı.** Tesseract'ın WebAssembly sürümü. `pnpm install` yeter, sürüm kilitli, dil verisi paketten okunur (ağdan indirilmez). Eksi: bağımlılık ağacına 13 paket girer; yerel programdan yavaştır.
4. **Bulut OCR (Google, Azure).** Daha doğru olabilir. Eksi: hesap, anahtar ve ücret ister; soru klasik ve ücretsiz OCR'dı.

## Karar

3. seçenek: `tesseract.js` 7.0.0 (Apache-2.0) ve `@tesseract.js-data/tur` 1.0.0 (MIT), `apps/api` içinde `devDependencies`.

- **Yalnızca ölçüm betiği kullanır** (`apps/api/src/scripts/document-comparison`). API'nin hiçbir modülü import etmez; telefona ve web'e girmez.
- **Kurulum betiği çalıştırılmaz.** `tesseract.js`'in kurulum betiği yalnızca bağış mesajı yazdırıyor; `pnpm-workspace.yaml`'da kapalı.
- **Ayar OCR'ın lehine seçildi.** 12 ayar bu belgelerde denendi; ürün adını ve satırı birlikte en iyi koruyanı alındı (`docs/belge-okuma.md`). Ayarı ölçüm belgelerinde seçmek OCR koluna avantajdır; yine de geride kalırsa sonuç daha güvenilirdir.
- **OCR metnini Haiku 5.5 yapılandırır.** Üç kol da aynı çıktı şemasını, aynı sistem promptunu ve aynı denetimi kullanır; değişen yalnızca girdi (görüntü ya da metin) ve model.

## Sonuçlar

- `AIProvider.readDocument` görüntü yerine metin de alabiliyor. Üretim kodu her zaman görüntü gönderir; bu yol değişmedi ve testi duruyor.
- Ölçüm veritabanına bağlanmaz, bu yüzden çağrıları `ai_runs`'a yazmaz (mimari değişmez 10 uygulamanın çağrıları içindir). Aynı bilgiler (model, prompt sürümü, token, süre) ham sonuç dosyasında durur.
- Kıyas bitince paketler kaldırılabilir; ölçümü tekrarlayabilmek için şimdilik kalıyorlar.
- **Ölçüm (22 Aralık 2026, iki koşu, 18 kurgu belge):** OCR kolu 134 miktarın 74 ve 73'ünü doğru okudu; görüntüden okuyan iki model hepsini. Fark eğik ve buruşuk sayfadan geliyor: OCR kolu orada 77 miktarın 20 ve 19'unu, düz sayfada 57 miktarın 54'ünü doğru okudu. 1. haftadaki "doğrudan görüntü" kararı doğrulandı. Sonnet ile Haiku bu belgelerle ayırt edilemedi. Ayrıntı ve sınırlar: `docs/belge-okuma.md`.
