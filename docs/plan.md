# Ambarcı — 9 haftalık plan

Kaynak: `docs/raporlar/hafta-01-arastirma-ve-oneri.md`, bölüm 8 (kapılar) ve bölüm 9 (görevler). Dönem: 5 Ekim – 23 Aralık 2026.

**Plan değişikliği (17 Ekim 2026):** 1. hafta işleri 17 Ekim'e uzadı; yetişmeyen 1. hafta maddeleri 2. haftanın başına devredildi. 2. haftanın kapısı 22 Ekim'e alındı, 3. hafta 23–25 Ekim'e sıkıştırıldı. 4. haftanın kapısı ve sonraki haftalar değişmedi.

**Plan değişikliği (1 Kasım 2026):** 2–6 Kasım sınav haftası olduğu için 4. hafta ve sonrası bir hafta kaydırıldı; işlere 7 Kasım'da devam edilir. 4. haftanın kapısı 8 Kasım'a alındı, 5–8. haftalar birer hafta kaydı ve final demo 6 Aralık'a geldi (#63). İlk plan 29 Kasım'da bitiyordu.

**Plan değişikliği (20 Kasım 2026):** 5. haftanın işleri 15 Kasım'a yetişmedi; hafta, kapısıyla birlikte 20 Kasım'da tamamlandı (#84). 6. hafta 21–22 Kasım'a sıkıştırıldı; kapsamı ölçüm (değerlendirme kümesi, Haiku–Sonnet kıyası) ve web onay kuyruğu. Push bildirimleri 7. haftaya alındı: önce outbox'ı okuyan worker'ın (pg-boss), cihaz token'larının ve EAS ayarının kurulması gerekiyor. Sohbetten geri alma (`chat-v3`) ve 5. hafta kapı denemesinin açık bulgusu (fire nedeninin nota yazılmaması) da 7. haftada. 7. ve 8. hafta ile final demo (6 Aralık) değişmedi.

**Plan değişikliği (30 Kasım 2026):** 7. haftanın işleri 30 Kasım'da başladı; 7. ve 8. hafta birer hafta kaydırıldı (#102). 7. hafta 30 Kasım – 6 Aralık; kapsam 6 Aralık'ta donar. 8. hafta 7–13 Aralık; final demo 13 Aralık. 7. haftanın maddelerinde değişenler: cihazda ses tanıma 4. haftada yapılmıştı (#58), işaretlendi; e-irsaliye XML okuma yol haritasına alındı; Tesseract + Haiku kıyası 15–20 belgeyle 8. haftada ölçüm olarak yapılır (#112); irsaliye fotoğrafı sunucuda saklanmaz, inceleme telefonda yapılır ve web belge inceleme ekranı yol haritasına alındı; pilot kullanıcı denemesi 5–6 Aralık'ta.

**Plan değişikliği (7 Aralık 2026):** 7. haftanın son üç işi (#107, #108, #109) 7 Aralık'ta birleşti. 7. hafta 9 Aralık'a uzatıldı: 30 Kasım – 9 Aralık; kapsam 9 Aralık'ta donar. 8. hafta 10–13 Aralık; final demo 13 Aralık, değişmedi. Pilot kullanıcı denemesi (#110) final demodan önce yapılmayacak, proje bittikten sonra katılımcılarla denenecek; 7. haftadan çıkarıldı. 8. haftanın ölçümleri değerlendirme kümesi ve belge okuma kıyasıyla (#112) yapılır.

**Plan değişikliği (7 Aralık 2026, akşam):** 8–9 Aralık'ta, 8. haftadan önce web ve mobil arayüz yenilenir (#122 ve sonraki issue'lar).
- **Neden:** Arayüz kullanılabilirlik açısından zayıf bulundu ve uygulamanın bir SaaS ürünü gibi kullanılabilmesi isteniyor.
- **Yön:** Claude ile hazırlanan 11 ekranlık tıklanabilir maketle belirlendi (`docs/tasarim.md`).
- **Eklenen bilgi:** Dört yeni bilgi eklenir; hepsi salt okunurdur ve yalnızca okuma yapan uçlarla gelir. Stok yazan kod ve veritabanı şeması değişmez.
  - stok değeri;
  - bugünkü hareket sayısı;
  - günlük asistan kullanımı;
  - ürün listesinde tüm depolardaki stok toplamı.
- **Sıra:**
  1. tasarım değerleri;
  2. okuma uçları;
  3. web: kenar menüsü, gösterge paneli, onay kuyruğu, ürünler;
  4. mobil: sekme çubuğu, asistan, stok ve tarama, işlemler.

  Her adım ayrı bir PR'dır; sorun çıkarsa o adımın birleştirmesi `git revert` ile geri alınır. Dönüş noktası `hafta-7` etiketidir.
- **Bitiş:** Tasarım 9 Aralık akşamı donar. 8. haftadaki form ile asistan süre deneyi son arayüzle yapılır. Yetişmeyen ekran eski tasarımıyla kalır.
- **8. hafta:** "yeni özellik yok" kuralı değişmez.

**Plan değişikliği (14 Aralık 2026):** Arayüz ve kullanıcı deneyimi ayrı bir hafta oldu, plan bir hafta uzadı (#142).
- **8. hafta, 10–16 Aralık:** arayüz. 7 Aralık'ta kararlaştırılan on adım 12 Aralık'ta tamamlandı. Kalan günlerde stok ve ürün listelerine süzme ve sıralama gelir, maketin kalan ekranları yapılır. Arayüz 16 Aralık'ta danışmana teslim edilir ve o gün donar.
- **9. hafta, 17–20 Aralık:** test, rapor, demo. Önceki planın 8. haftası, maddeleriyle birlikte buraya taşındı. Final demo 13 Aralık'tan 20 Aralık'a alındı.
- **Neden:** Yenileme başlı başına bir haftalık iş oldu ve son haftanın ölçüm ve rapor günlerini aldı. Kullanımda iki eksik görüldü: web'de kritik stoktaki ürünler süzülemiyordu, web ve mobilde listeler yalnızca ada göre sıralıydı.
- **Öne alınan iş:** bilgisayara bağlı olmadan açılan Android APK'sı 8. haftada alınır; danışmana gösterim telefonda onunla yapılır.
- **Değişmeyen:** stok yazan kod ve veritabanı şeması. Süzme ve sıralama yalnızca okuma uçlarına eklenir.

**Plan değişikliği (21 Aralık 2026):** 9. haftanın bitişi ve final demo 20 Aralık'tan 23 Aralık Çarşamba'ya alındı; 9. hafta 17–23 Aralık. 8. hafta, gösterim provası ve raporuyla 21 Aralık'ta kapanır (#158). 9. haftanın maddeleri ve kapısı değişmedi.

Her hafta bir GitHub milestone'u, her görev bir issue olarak açılır. Dört kapı vardır: 2., 4., 5. ve 9. hafta. Kapı geçilmeden sonraki faza geçilmez; geçilemezse kapsam daraltılır. Öncelik sırası: sohbet → öneri → onay → stok akışı, sonra irsaliye, sonra ses ve barkod. Son haftada yeni özellik eklenmez.

| Hafta | Tarih | Odak | Kapı |
| --- | --- | --- | --- |
| 1 | 5–11 Ekim | Araştırma ve iskelet | — |
| 2 | 12–22 Ekim | Veritabanı ve kimlik | İki şirket arasında veri sızıntısı yok (22 Ekim) |
| 3 | 23–25 Ekim | Manuel stok | — |
| 4 | 26 Ekim – 8 Kasım (2–6 Kasım sınav arası) | Asistan altyapısı | Telefonda canlı stok sorgusu (8 Kasım) |
| 5 | 9–20 Kasım | Öneri ve onay | Onay stoğu tam bir kez değiştirir (20 Kasım) |
| 6 | 21–22 Kasım | Ölçüm ve onay kuyruğu | — |
| 7 | 30 Kasım – 9 Aralık | Belge, ses, barkod; bildirim | — |
| 8 | 10–16 Aralık | Arayüz ve kullanıcı deneyimi | — |
| 9 | 17–23 Aralık | Test, rapor, demo | Final demo ve ölçülmüş sonuçlar (23 Aralık) |

## Hafta 1 — Araştırma ve iskelet (5–11 Ekim)

**Kapı:** —

- [x] Araştırma raporunu ve bu özeti tamamla, danışmana sun
- [x] GitHub reposu, 1. hafta issue'ları
- [ ] README, 8 milestone — 2. haftanın başına devredildi
- [x] pnpm monorepo: `apps/mobile`, `apps/web`, `apps/api`, `packages/shared`
- [x] GitHub Actions: lint, typecheck, build
- [x] `.env.example`; web Vercel'de, API `/health` Render'da yayında
- [ ] Supabase projesi — 2. haftanın başına devredildi
- [x] Expo development build telefonda; Türkçe ses tanıma denemesi
- [ ] Claude API anahtarı ve harcama limiti; 20 örnek mesajla araç çağırma denemesi — 2. haftanın başına devredildi
- [ ] Demo verisi: ABC Elektrik, 15–20 ürün, 2 depo, 1 araç deposu — 2. haftanın başına devredildi

Ses denemesinden çıkan karar (`eval/ses-denemesi.md`): ürün eşleştirme isim benzerliğiyle yapılır; ürün kodu sesle alınmaz, kod için barkod okutulur.

## Hafta 2 — Veritabanı ve kimlik (12–22 Ekim)

**Kapı:** İki şirket arasında veri sızıntısı yok (22 Ekim) — **geçildi** (RLS ve API izolasyon testleri; `docs/raporlar/hafta-02.md`)

1. haftadan devredenler:

- [x] Supabase projesi
- [x] README, 8 milestone
- [x] Claude API anahtarı ve harcama limiti; 20 örnek mesajla araç çağırma denemesi
- [x] Demo verisi: ABC Elektrik, 15–20 ürün, 2 depo, 1 araç deposu (başlangıç stokları 3. haftada)

2. haftanın işleri:

- [x] Drizzle şeması ve migration'lar: 2. ve 3. haftada gereken 10 tablo; hareket ve işlem tabloları 3. haftaya alındı
- [x] Supabase Auth: web ve mobilde giriş/çıkış
- [x] Şirket oluşturma, davet kodu, rol ve depo yetkisi
- [x] Backend'de JWT doğrulama ve yetki guard'ları
- [x] RLS politikaları; iki şirketli izolasyon testi
- [x] Ekran tasarımları (Google Stitch, yalnızca görsel referans; üretilen kod kullanılmadı): mobil sohbet + işlem kartı, mobil stok listesi, web dashboard, web onay kuyruğu, web belge inceleme. Renk, yazı tipi, boşluk ve köşe değerleri `docs/tasarim.md` dosyasında.

## Hafta 3 — Manuel stok (23–25 Ekim)

**Kapı:** —

2. haftanın uzaması nedeniyle 23–25 Ekim'e sıkıştırıldı. 4. haftanın kapısı (telefonda canlı stok sorgusu) değişmedi. İşlere 22 Ekim gecesi başlandı; bütün maddeler 25 Ekim'de tamamlandı (`docs/raporlar/hafta-03.md`).

- [x] Hareket, işlem, sayım, denetim ve outbox tabloları; demo verisine açılış stokları (2. haftadan kapsam kararıyla)
- [x] Ürün, birim, alternatif ad, depo ve cari yönetimi (web)
- [x] Excel/CSV ile ürün içe aktarma
- [x] Giriş, çıkış, transfer, sayım, fire ekranları ve stok transaction'ı
- [x] Hareketli ortalama maliyet hesabı
- [x] OpenAPI istemcisi; mobilde stok listesi ve ürün detayı
- [x] Eşzamanlı çıkış ve rollback testleri (çok kalemli işlemde bir kalem başarısızsa hiçbir şey yazılmaz)

Planda olmayan, eklenen işler: bölgeler arası gecikme ölçümü ve onay süresini yarıya indiren düzeltme (#34); Next.js, NestJS ve multer güvenlik güncellemesi (#45); onay bekleyen işlemler listesi (#39, 5–6. haftadaki onay kuyruğunun ilk adımı).

## Hafta 4 — Asistan altyapısı (26 Ekim – 8 Kasım)

**Kapı:** Telefondan canlı stok sorgusu — **geçildi** (7 Kasım; telefonda 9 sorunun 9'u doğru; `docs/raporlar/hafta-04.md`)

- [x] Sohbet ve mesaj tabloları, ajan döngüsü, araç kayıt defteri
- [x] Okuma araçları: ürün arama (`pg_trgm`), stok sorgusu, son hareketler
- [x] SSE akışı; web ve mobilde sohbet ekranı
- [x] `ai_runs` kayıtları (token, süre, maliyet)

29 Ekim resmi tatili bu haftadadır; bir günlük tampon bırakılmıştır. 2–6 Kasım sınav haftasında iş yapılmaz; işlere 7 Kasım'da devam edilir.

## Hafta 5 — Öneri ve onay (9–20 Kasım)

**Kapı:** Onay stoğu tam bir kez değiştirir — **geçildi** (20 Kasım; gerçek veritabanında tekrar ve eşzamanlılık testleri, telefon denemesi; `docs/raporlar/hafta-05.md`)

- [x] Öneri araçları: giriş, çıkış, transfer, sayım, fire
- [x] İşlem kartı (mobil + web), durum makinesi, onay uç noktası
- [x] Idempotency, outbox, denetim kaydı; ters kayıtla geri alma (15 dk kendi işlemi, sonrası yönetici)
- [x] Tekrar ve eşzamanlılık testleri

Planda olmayan, eklenen işler: Claude API adresinin kodda sabitlenmesi (#72); sohbette ses uyarısının temizlenmesi ve kalın yazının gösterilmesi (#73); Next.js güvenlik güncellemesi (#91); kapı denemesinde bulunan iki hatanın düzeltmesi (#79: aynı önerinin tekrar açılması, modelin kartın onaylandığını bilmemesi).

## Hafta 6 — Ölçüm ve onay kuyruğu (21–22 Kasım)

**Kapı:** —

- [x] 100 etiketli mesaj (60 geliştirme, 40 test); `pnpm eval` betiği
- [x] Haiku–Sonnet kıyası, prompt iyileştirme, test kümesini dondurma
- [x] Web onay kuyruğu ve dashboard

Push bildirimi 7. haftaya alındı (Plan değişikliği, 20 Kasım).

Planda olmayan, eklenen işler: fire nedeninin nota yazılmaması 7. haftadan öne alındı (#86: araç şemasında alan sırası); araç sonuçlarında sayı yazımının düzeltilmesi (#86); prompt sürümünü seçen `CLAUDE_CHAT_PROMPT` ve kayıtlı koşuyu yeniden puanlayan `pnpm eval --rescore` (#86).

## Hafta 7 — Belge, ses, barkod; bildirim (30 Kasım – 9 Aralık)

**Kapı:** —

Bir hafta kaydırıldı (Plan değişikliği, 30 Kasım); 9 Aralık'a uzatıldı (Plan değişikliği, 7 Aralık). Öncelik sırası maddelerin sırasıdır.

- [x] Mobil yerel modüller (kamera, görüntü, bildirim) ve yeni development build (#103)
- [x] Kamera ile irsaliye çekme, Sonnet ile kalem çıkarma, inceleme ekranı (#104). Fotoğraf sunucuda saklanmaz; inceleme telefonda
- [x] Sohbetten geri alma: `propose_reversal` ve son işlemleri listeleyen okuma aracı (`chat-v4`, #105; `chat-v3` 6. haftada değerlendirme bulgularıyla açıldı). Fire nedeninin nota yazılmaması 6. haftada, değerlendirmeyle birlikte ele alındı (#86).
- [x] Push bildirimi: kritik stok ve onay bekleyen işlem hatırlatması; outbox worker'ı ve cihaz token'ları (#106)
- [x] KVKK aydınlatma metni, gizlilik politikası sayfası ve uygulama içinden hesap silme akışı (mağaza yayını için zorunlu, #107)
- [x] Barkod okutma (#108). e-irsaliye XML okuma yol haritasına alındı
- [ ] Pilot kullanıcı denemesi (#110) — proje sonrasına ertelendi (Plan değişikliği, 7 Aralık)
- [x] Cihazda ses tanıma ve sohbete bağlama — 4. haftada yapıldı (#58: sohbet ekranındaki "Konuş" düğmesi)
- Tesseract + Haiku ile kıyas deneyi 8. haftaya alındı (#112); 14 Aralık'ta 9. haftaya geçti

Planda olmayan, eklenen iş: asistanın günlük sınırının token yerine maliyete göre sayılması (#109; 5. hafta kapı denemesinde çalışan hesabı 16 mesajda sınıra takılmıştı). Tamamlandı.

Not: Hafta sonunda (9 Aralık) kapsam dondurulur; bu bir kapı değildir.

## Hafta 8 — Arayüz ve kullanıcı deneyimi (10–16 Aralık)

**Kapı:** —

Yenileme 7 Aralık'ta başladı (Plan değişikliği, 7 Aralık akşam). Arayüz 16 Aralık'ta danışmana teslim edilir.

- [x] Tasarım değerleri (#122) ve okuma uçları (#124)
- [x] Web: kenar menüsü (#126), gösterge paneli (#128), onay kuyruğu (#130), ürünler (#132)
- [x] Mobil: sekme çubuğu (#134), asistan (#136), stok ve tarama (#138), işlemler (#140)
- [x] Stok ve ürün listelerinde süzme (tümü, kritik, stokta yok) ve sıralama: web (#143), mobil (#146)
- [x] Web: işlem ayrıntısı ve işlem geçmişi (#150)
- [x] Web: ekip ve davet, kayıt ve şirket kurulumu (#152)
- [x] Mobil: hesap ekranı, bildirim anahtarı ve davet koduyla katılma (#148)
- [x] Web: stok, depolar, cariler, ürün sayfası, yeni stok işlemi, içe aktarma, gizlilik; mobil: giriş ve davetle katılma (#154)
- [x] Bilgisayara bağlı olmadan açılan Android APK'sı (`preview` profili; 9. haftadan öne alındı) (#156)
- [x] Birleşik `main` üzerinde tam veritabanı testi (16 Aralık; veritabanı paketi 54/54, API 170/170)
- [x] Gösterim provası (21 Aralık, canlı sistemde; `docs/gosterim-senaryosu.md`)

Yetişmeyen ekran eski tasarımıyla kullanılmaya devam eder.

## Hafta 9 — Test, rapor, demo (17–23 Aralık)

**Kapı:** Final demo ve ölçülmüş sonuçlar (23 Aralık)

- [x] Final değerlendirme (`chat-v4` test kümesinde 39/40) ve işlem süresi deneyi, form ile asistan (#163)
- [x] Belge okuma kıyası: Sonnet 5.5, Haiku 5.5 ve Tesseract + Haiku, 18 kurgu belge (#112; 7. haftadan, planda 30–50 belgeydi). Yeni özellik değil, ölçüm
- [x] Hata düzeltme; yeni özellik yok (#160, #165)
- [x] Son sürümle Android APK'sı ve web canlı adres (APK 22 Aralık'ta telefona kuruldu)
- [x] Kurulum, mimari ve kullanım dokümantasyonu (README, `docs/mimari.md`, `docs/kullanim.md`) (#166)
- [x] Bitirme raporu (`docs/raporlar/bitirme-raporu.md`), sunum ve sunum videosu (#166)
- [x] Yedek demo videosu: canlı akışın 30 Aralık telefon kaydı, sunum videosunun içinde
- [x] İkinci dönem planı (`docs/ikinci-donem-plani.md`) (#166)
- [ ] Final demo: danışmana canlı gösterim — 1 Ocak 2027 itibarıyla henüz yapılmadı; akış `docs/gosterim-senaryosu.md`
