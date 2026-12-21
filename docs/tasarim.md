# Ambarcı — tasarım değerleri

Mobil ve web ekranları yazılırken renk, yazı tipi, boşluk, köşe ve gölge değerleri bu dosyadan alınır. Burada karşılığı olmayan bir değer gerekirse uydurulmaz; önce bu dosyaya eklenir.

- **Kaynak:** Google Stitch ile üretilen beş ekran ve Stitch'in tasarım sistemi notu (21 Ekim 2026).
- **Görseller:** Yalnızca görsel referanstır. Stitch'in ürettiği HTML kodu depoya alınmadı ve uygulamada kullanılmaz.
- **Ekranlar arası çelişkiler:** Stitch çıktısında üç değer ekranlar arasında farklıydı (ana renk, hata kırmızısı, zemin); bu dosyadaki değerler 21 Ekim'de seçildi.
- **Arayüz yenilemesi (7 Aralık 2026):** Claude ile hazırlanan 11 ekranlık tıklanabilir maket. Web ve mobil arayüz kullanılabilirlik açısından zayıf bulunduğu için hazırlandı. Maket de yalnızca görsel referanstır.
  - Maketteki ölçüler elle çizildi. Ekranlar yazılırken bu dosyadaki en yakın değere yuvarlanır ve ölçek dışı yeni değer eklenmez. Örneğin maketteki 12 px rozet yazısı `label-sm`, 28 px KPI sayısı `headline-lg` olur.
  - Maketten bu dosyaya giren değerler, 7 Aralık tarihli notla işaretlendi.

## Ekranlar

| Ekran | Görsel | Kullanıldığı hafta |
| --- | --- | --- |
| Mobil sohbet ve işlem kartı | [1-mobil-sohbet.png](tasarim/1-mobil-sohbet.png) | 4–5 |
| Mobil stok listesi | [2-mobil-stok-listesi.png](tasarim/2-mobil-stok-listesi.png) | 3 |
| Web gösterge paneli | [3-web-gosterge-paneli.png](tasarim/3-web-gosterge-paneli.png) | 6 |
| Web onay kuyruğu | [4-web-onay-kuyrugu.png](tasarim/4-web-onay-kuyrugu.png) | 5–6 |
| Web belge (irsaliye) inceleme | [5-web-belge-inceleme.png](tasarim/5-web-belge-inceleme.png) | 7 |

Ekranlardaki kişi adları, sayılar ve ürün kodları örnektir.

Yenileme maketinin ekranları:
- **Mobil:** Asistan, Stok, Tara, İşlemler, Hesap.
- **Web:** Gösterge paneli, Onay kuyruğu, Ürünler, İşlem ayrıntısı, Ekip ve davet, Kayıt ve şirket kurulumu.

Uygulama sırası `docs/plan.md`'deki 7 Aralık plan değişikliğinde yazılı.

## Renkler

Uygulamada renkler aşağıdaki **anlamsal adlarla** kullanılır; bileşen içine doğrudan renk kodu yazılmaz.

### Ana renk ve metin

| Ad | Değer | Kullanım |
| --- | --- | --- |
| `primary` | `#1E3A8A` | Ana düğmeler, başlıklar, seçili menü, kullanıcının sohbet balonu |
| `primary-action` | `#1D4ED8` | Ana düğmenin üzerine gelme ve basılı hâli, odak halkası, bağlantılar |
| `on-primary` | `#FFFFFF` | Ana renk üzerindeki metin ve ikon |
| `primary-soft` | `#EFF4FF` | Seçili menü satırı, bilgi rozetleri, açık mavi vurgular |
| `text` | `#0B1C30` | Ana metin |
| `text-muted` | `#444651` | İkincil metin, etiketler, açıklamalar |
| `text-subtle` | `#757682` | Yer tutucu metin, pasif ikonlar |
| `primary-border` | `#93C5FD` | Seçili seçenek kartının kenarlığı (davette rol; kurulumda şirket kur ya da katıl) *(7 Aralık 2026)* |
| `primary-on-dark` | `#BFDBFE` | Koyu zeminli bildirim şeridindeki eylem düğmesi ("Geri al") *(7 Aralık 2026)* |

### Zeminler ve kenarlıklar

| Ad | Değer | Kullanım |
| --- | --- | --- |
| `canvas` | `#F8FAFC` | Sayfa zemini (mobil ekranlar ve web panel) |
| `card` | `#FFFFFF` | Kartlar, tablolar, paneller, giriş alanları |
| `border` | `#E2E8F0` | Kart ve tablo kenarlıkları |
| `border-strong` | `#CBD5E1` | Giriş alanı ve ikincil düğme kenarlığı, yüzen paneller |
| `divider` | `#F1F5F9` | Liste satırı ayırıcıları |

### Durum renkleri

Her durumun metin, dolgu, zemin ve kenarlık tonu birlikte kullanılır (örneğin rozet: zemin + kenarlık + metin).

| Durum | Metin | Dolgu (nokta, grafik) | Zemin | Kenarlık | Nerede |
| --- | --- | --- | --- | --- | --- |
| Onay bekliyor | `#92400E` | `#F59E0B` | `#FEF3C7` | `#FDE68A` | Önerilen işlem, onay kuyruğu, süre uyarısı |
| Uygulandı / yeterli | `#047857` | `#10B981` | `#ECFDF5` | `#A7F3D0` | Onaylanmış işlem, yeterli stok |
| Kritik / hata | `#B91C1C` | `#DC2626` | `#FEF2F2` | `#FECACA` | Kritik stok, eksi stok, hata mesajı, iptal ve reddet düğmeleri |

*(7 Aralık 2026'da metin tonları koyulaştırıldı.)* Eski metin tonları kendi zeminlerinde okunurluk sınırının altındaydı. WCAG AA küçük metin için en az 4,5:1 karşıtlık ister:

| Durum | Eski ton | Yeni ton |
| --- | --- | --- |
| Onay bekliyor | 2,9:1 | 6,4:1 |
| Uygulandı | 3,6:1 | 5,2:1 |
| Kritik | 4,4:1 | 5,9:1 |

Dolgu tonları (nokta, grafik, dolu düğme zemini) değişmedi.

Grafiklerde **giriş** `primary` (`#1E3A8A`), **çıkış** bekliyor dolgusu (`#F59E0B`) ile gösterilir; gösterge panelindeki "Son 14 gün" grafiğinde olduğu gibi.

Renk tek başına anlam taşımaz: her durum rengi yanında metin ya da ikonla birlikte kullanılır ("Kritik", "Onay bekliyor"). Renk körlüğü olan kullanıcılar da durumu okuyabilmelidir.

## Yazı tipi

**Inter**, bütün ağırlıklarda Türkçe karakterleri (ç ğ ı İ ö ş ü) destekler.

| Ad | Boyut / satır | Ağırlık | Harf aralığı | Kullanım |
| --- | --- | --- | --- | --- |
| `headline-lg` | 32 / 40 px | 700 | −0.02em | Web sayfa başlığı, büyük sayılar (KPI) |
| `headline-lg-mobile` | 26 / 34 px | 700 | −0.01em | Mobil ekran başlığı |
| `headline-md` | 24 / 32 px | 600 | −0.01em | Bölüm başlığı |
| `headline-sm` | 20 / 28 px | 600 | — | Kart başlığı, panel başlığı |
| `title-md` | 18 / 24 px | 600 | — | Liste ve kart içi başlık |
| `body-lg` | 16 / 24 px | 400 | — | Mobil gövde metni, sohbet mesajları |
| `body-lg-bold` | 16 / 24 px | 600 | — | Ürün adı (liste satırı) |
| `body-md` | 14 / 20 px | 400 | — | Web gövde metni, tablo hücreleri |
| `body-md-medium` | 14 / 20 px | 500 | — | Vurgulu tablo hücresi, form etiketi |
| `label-lg` | 15 / 20 px | 600 | 0.01em | Düğme metni |
| `label-md` | 13 / 18 px | 600 | 0.02em | Küçük düğme, sekme, alt bilgi |
| `label-sm` | 11 / 14 px | 700 | 0.04em | Rozet, tablo başlığı (büyük harf) |

- **Sayılar** (stok miktarı, ürün kodu, tutar) `tabular-nums` ile yazılır; tablolarda alt alta hizalı durur.
- **Büyük harf ve Türkçe:** Web'de `<html lang="tr">` tanımlı olduğu için CSS `uppercase`, `i` harfini doğru olarak `İ` yapar. React Native'de `textTransform: 'uppercase'` dile duyarlı değildir; mobilde büyük harfli etiketler metnin kendisinde büyük yazılır ("KRİTİK").
- **Yazı tipinin yüklenmesi:** Web'de Next.js'in kendi `next/font` modülüyle, ek paket olmadan. Mobilde `@expo-google-fonts/inter` gerekir; yeni bağımlılık olduğu için eklenmeden önce onay alınır.

## Boşluk ve yerleşim

8 px ızgara kullanılır.

| Ad | Değer |
| --- | --- |
| `space-xs` | 4 px |
| `space-sm` | 8 px |
| `space-md` | 16 px |
| `space-lg` | 24 px |
| `space-xl` | 32 px |

- **Mobil:** Kenar boşluğu 16 px, öğeler arası 16 px. Barkod ve hızlı işlem düğmeleri gibi sık kullanılan işlemler alt kısımda sabit durur.
  - *(7 Aralık 2026)* Ana ekranlar arasında geçiş alttaki sekme çubuğuyla yapılır: Asistan, Stok, Tara, İşlemler, Hesap.
  - Ürün ayrıntısı, irsaliye ve hesap silme gibi ekranlar sekmenin üstüne açılır ve geri düğmesiyle kapanır.
- **Web:** İçerik en fazla 1280 px genişlikte ortalanır, kenar boşluğu 32 px. Sol menü sabit, içerik sağda.
  - *(7 Aralık 2026)* Sol menü 248 px genişliğindedir.
  - Dar ekranda menü içeriğin üstüne geçer.
- **Dokunma hedefi:** Mobilde her dokunulabilir öğe en az **48 × 48 px**. Saha çalışanı acele ediyor ya da eldiven takıyor olabilir.

## Köşe yarıçapı

| Ad | Değer | Kullanım |
| --- | --- | --- |
| `radius-sm` | 4 px | Onay kutusu, küçük etiket |
| `radius-md` | 8 px | Düğme, giriş alanı, açılır liste |
| `radius-lg` | 12 px | Kart, panel, tablo kutusu, sohbet balonu |
| `radius-full` | 9999 px | Durum rozetleri, filtre çipleri |

## Gölge (derinlik)

Koyu gölge kullanılmaz; derinlik ince kenarlık ve hafif gölgeyle verilir.

| Seviye | Gölge | Kullanım |
| --- | --- | --- |
| 0 | yok | Sayfa zemini (`canvas`) |
| 1 | `0 1px 2px 0 rgba(15, 23, 42, 0.05)` + `border` kenarlık | Kart, tablo |
| 2 | `0 4px 6px -1px rgba(15, 23, 42, 0.08), 0 2px 4px -2px rgba(15, 23, 42, 0.04)` + `border-strong` kenarlık | Yapışkan üst çubuk, alttan açılan panel, filtre penceresi |
| 3 | `0 10px 15px -3px rgba(15, 23, 42, 0.12)` | Uyarı ve onay pencereleri |

Pencere (dialog) açıkken arkasındaki sayfa `overlay` ile karartılır: `text` rengi (`#0B1C30`) %40 saydamlıkta. *(24 Ekim 2026'da web formları için eklendi; Stitch ekranlarında karşılığı yoktu.)*

## Bileşen kuralları

| Bileşen | Kural |
| --- | --- |
| Ana düğme | Zemin `primary`, üzerine gelince `primary-action`; metin `on-primary`, `label-lg`; en az 48 px yükseklik, yatay 20 px iç boşluk, köşe 8 px; mobil panellerde tam genişlik |
| İkincil düğme | Zemin `card`, kenarlık 1 px `border-strong`, metin `primary`; en az 48 px |
| Küçük düğme (web) | Tablo satırındaki "Düzenle", sayfalama ve "Kopyala" gibi sık tekrar eden düğmeler: `label-md`, en az 40 px yükseklik, yatay 12 px. Mobilde kullanılmaz (dokunma hedefi 48 px). *(24 Ekim 2026'da eklendi.)* |
| Tehlikeli düğme | İptal, Reddet: kritik renk. Geri alınamaz işlemde dolu zemin, yan seçenek olarak kenarlıklı |
| Giriş alanı | En az 48 px, kenarlık 1,5 px `border-strong`, köşe 8 px; odakta 2 px `primary-action` halka; hata durumunda kritik kenarlık ve altında 13 px açıklama |
| Kart | Zemin `card`, kenarlık `border`, köşe 12 px, iç boşluk 16 px, gölge seviye 1 |
| Durum rozeti | Hap biçimi, dikey 4 px / yatay 10 px, `label-sm`, durum renk üçlüsü (zemin, kenarlık, metin) |
| Liste satırı | En az 56 px yükseklik, dikey 14 px iç boşluk, `divider` ayırıcı; solda ürün adı (`body-lg-bold`) ve konum (`body-md`), sağda miktar (`tabular-nums`) |
| Onay kutusu | Görünen kutu 22 px, dokunma alanı 48 px, köşe 4 px, seçiliyken `primary` dolgu |
| İşlem kartı (sohbet) | Başlıkta işlem türü ve "Onay bekliyor" rozeti; ürün, miktar (girilen birim ve ana birim), depo, cari ve stok değişimi (önce → sonra); "Onayla" ana düğme, "Düzenle" ve "İptal" ikincil; altında "Onaylamadan stok değişmez." notu. Mobilde 11 Aralık 2026'dan beri yenileme maketinin düzeni: başlıkta 32 px `primary-soft` kutuda tür ikonu, tür (`body-lg-bold`) ve hap rozet; kalemler `canvas` zeminli, `divider` kenarlıklı kutuda (üst satır ürün ve girilen miktar, alt satır ana birim karşılığı ve "Stok önce → sonra"); altında Depo, Cari, Not satırları (etiket 64 px, `body-md` `text-muted`); "Düzenle" (ikincil, yazısı kadar geniş) ve kalan genişliği dolduran "Onayla" yan yana (21 Aralık 2026, #160: maketteki 1:2 oranı 375 dp genişlikteki telefonda "Düzenle"yi iki satıra bölüyordu; yan yana sığmazlarsa "Onayla" alt satıra iner), altında kritik renkte "Öneriyi iptal et" metin düğmesi. Uygulanmış işlemde `applied` renkte "Stoğa işlendi" ve sağında "Geri al" metin düğmesi |
| Sohbet (mobil) | 11 Aralık 2026'da yenileme maketinden. Başlıkta solda şirket (36 px `primary-soft` kutuda ikon, ad `body-lg-bold`, altında rol `body-md` `text-muted`; birden fazla şirket varsa düğme, şirket seçimini açar), sağda "Sohbetler" ve "Yeni sohbet" ikon düğmeleri. Kullanıcının mesajı sağda `primary` balon, köşe 12 px, sağ alt köşe 4 px; asistanın cevabı balonsuz düz metin, ikisi de `body-lg`. Mesaj kutusunun üstünde kaydırılan öneri çipleri (40 px, hap, `border-strong` kenarlık, `label-md`; dokunma payıyla 48 px). Mesaj kutusu: solda irsaliye (kamera), ortada hap biçiminde giriş alanı ve içinde mikrofon (dinlerken "Dinlemeyi bitir"), sağda dolu yuvarlak "Gönder"; ikon düğmeleri 48 × 48. Kartta "Düzenle"ye basınca öneri çiplerinin yerine düzenleme şeridi çıkar: `primary-soft` zemin, `primary-border` kenarlık, köşe 8 px; "… önerisi düzenleniyor" (`label-lg` `primary`), önerinin ilk kalemi, düzeltmenin sohbete yazıldığını söyleyen bir cümle ve "Vazgeç"; altında kutuya "Miktar:", "Depo:", "Cari:", "Not:" yazan başlangıç çipleri (mesaj göndermez). Maketin bu durumu yok; yalnızca kutuya odaklanmak basınca bir şey olmamış gibi hissettiriyordu |
| Stok (mobil) | 11 Aralık 2026'da yenileme maketinden. Başlıkta "Stok" (`body-lg-bold`) ve altında seçili depo (`body-md` `text-muted`); birden fazla depo varsa düğme, alttan açılan depo seçimini açar (şirket seçimiyle aynı pencere). Arama kutusu giriş alanı kuralıyla, solda büyüteç, içinde sağda Tara sekmesine giden 36 px `primary-soft` barkod düğmesi (dokunma payıyla 48 px). Altında "Tümü", "Kritik" ve "Stokta yok" süzgeç çipleri, sayılarıyla (40 px hap, dokunma payıyla 48 px; seçili `primary` dolgu; sığmazsa yana kayar). Çiplerin altında "Sırala: Ada göre (A–Z)" düğmesi (`body-md` `text-muted` ve `label-lg`, aşağı ok; dokunma payıyla 48 px): depo seçimiyle aynı pencerede ada göre, önce en az stok, önce en çok stok (14 Aralık 2026, #146). Süzgeç ya da sıra değişirken eski satırlar yarı saydam kalır. Satırlar kart değil, `card` zeminli liste satırı: en az 68 px, dikey 10 / yatay 16 px, `divider` ayırıcı; solda ad (`body-lg-bold`, tek satır) ve altında SKU (`label-md`) ile rozet, sağda miktar ve birim (`body-lg-bold`, `tabular-nums`). Sıfır stokta "Stokta yok", eşiğin altında "Kritik · eşik N" rozeti (`label-sm`, kritik renk üçlüsü, köşe 4 px) ve kırmızı miktar. Listenin altında "Miktarlar onaylanmış işlemlerden hesaplanır." |
| Tara (mobil) | 11 Aralık 2026'da yenileme maketinden; ayrı sekme. Zemin `text` (maketin koyu kamera rengi tema dosyasında yok; en koyu renk kullanıldı), başlık `title-md` `on-primary`, sağda fener düğmesi (48 px; açıkken `on-primary` dolgu). Kamera yalnızca sekme öndeyken açık. Ortada 280 × 170 px çerçeve: 4 px beyaz köşe çizgileri, ortada `primary-border` tarama çizgisi, altında ipucu. Okununca alttan `card` zeminli, üst köşeleri 12 px sonuç paneli: bulunduysa "BULUNDU" rozeti ve barkodun türü, ürün adı `headline-sm`, SKU ve birim barkoduysa çevrim ("1 koli = 20 adet"), `canvas` zeminli kutuda yetkili depoların stoğu (okutulan birim karşılığıyla: "34 adet · 1 koli 14 adet"), yan yana 52 px Giriş (ana), Çıkış, Sayım ve "Ürün kartını aç" / "Tekrar okut" metin düğmeleri; kayıtlı değilse 48 px `pending-soft` dairede uyarı ikonu, açıklama ve "Elle ara" / "Tekrar okut" |
| İşlemler (mobil) | 12 Aralık 2026'da yenileme maketinden. Başlığın altında `card` zeminde iki üst sekme: "Onay bekleyen" (yanında `pending-soft` hapta sayı) ve "Geçmiş"; 48 px, seçilide altta 2 px `primary-action` çizgi, `label-lg`. **Onay bekleyen:** "İşlem kartı (sohbet)" kuralındaki kartın aynısı; başlığın altında kim, nereden, ne zaman (`label-md` `text-muted`), süresi olan öneride saat ikonuyla "Onay için 12 dk kaldı" (`label-md` `pending`), altta "İptal et" (ikincil, yazısı kadar geniş) ve kalan genişliği dolduran "Onayla". Onaylanan ya da iptal edilen kart, sekmeden çıkılana kadar sonucuyla yerinde kalır. Bekleyen yoksa ortada 48 px `applied-soft` dairede onay işareti, "Bekleyen işlem yok" ve "Asistana git". **Geçmiş:** kaydırılan süzgeç çipleri (Onaylanan, Geri alınan, İptal edilen, Süresi dolan), altında Stok'taki gibi en az 68 px liste satırı: 32 px `primary-soft` kutuda tür ikonu, "Giriş · Merkez Depo" (`body-lg-bold`, tek satır), kalem sayısı ve kim/nereden/ne zaman (`label-md`), sağda ok. Satıra dokununca kart ayrı ekranda açılır; "Geri al" oradadır |
| Ayar listesi (mobil) | *(14 Aralık 2026, #148.)* Başlık `label-md` `text-muted`; altında tek kartta satırlar (kart kuralı, iç boşluk satırda), aralarında `divider` çizgi; gerekirse en altta not `body-md` `text-muted`. Satır en az 56 px, dikey 10 / yatay 16 px: solda ad `body-lg` ve açıklama `body-md` `text-muted`, sağda 18 px ok (`text-subtle`), yazı ("Değiştir", `label-lg` `primary`) ya da anahtar. Geri alınamaz işin satırı kritik renkte. Dokunulmayan satırda ok yok |
| Anahtar (mobil) | *(14 Aralık 2026, #148.)* Telefonun kendi anahtarı: açıkken `primary-action`, kapalıyken `border-strong` yol, `card` topuz. Dokunma alanı satırın tamamıdır. Anahtar tercihi değil gerçek durumu gösterir; istek sürerken açıklama "Açılıyor…" olur, başarısızsa anahtar eski yerine döner ve hata kritik renkte yazar |
| Hesap (mobil) | *(14 Aralık 2026, #148.)* Yenileme maketinden. Üstte profil kartı: 48 px `primary` dairede e-postanın ilk harfi (`title-md` `on-primary`), "Giriş yapan" ve e-posta (`body-lg-bold`). Altında ayar listeleri: **Şirket** (ad, rol ve yetkili depolar; birden fazla şirket varsa "Değiştir" şirket seçimini açar; "Davet koduyla katıl"), **Bildirimler** ("Bu telefona bildirim gönder" anahtarı), **Gizlilik** ("Gizlilik ve KVKK", kritik renkte "Hesabımı sil"). En altta ikincil "Çıkış yap". Aşağı çekince şirket ve depo yetkisi yenilenir |

Aşağıdaki bileşenler 7 Aralık 2026'da yenileme maketinden eklendi.

| Bileşen | Kural |
| --- | --- |
| Kenar menüsü (web) | Zemin `card`, sağda `border` çizgi. Yukarıdan aşağı: logo, şirket seçici, arama (Ctrl K), menü grupları (Genel, Stok, Ticari, Yönetim), en altta kullanıcı. Grup başlığı `label-sm`, `text-subtle`, büyük harf. Menü satırı en az 40 px, ikon 18 px, `body-md-medium`; seçili satır `primary-soft` zemin ve `primary` metin. Bekleyen sayısı satırın sağında rozetle. Sayfası olmayan menü öğesi gösterilmez |
| Sekme çubuğu (mobil) | 5 sekme, 68 px yükseklik ve altta telefonun güvenli alanı. Zemin `card`, üstte `border` çizgi. Seçili sekmenin ikonu 56 × 28 px `primary-soft` hap içinde; ikon ve yazı `primary`, diğer sekmeler `text-muted`. Yazı `label-sm`. İşlemler sekmesinde onay bekleyen işlem sayısı, hapın sağ üstünde 18 px `critical-fill` rozetle (`label-sm`, `on-primary`; bekleyen yoksa rozet yok, yüzden fazlaysa "99+"). Her sekme 48 px dokunma hedefini sağlar. Yalnızca ekranı olan sekme gösterilir (kenar menüsüyle aynı kural): Asistan, Stok ve Hesap 7. adımda, Tara 9. adımda (#138), İşlemler 10. adımda (#140) eklendi |
| Gösterge kartı (KPI) | Kart kuralı. Üstte başlık `body-md-medium` `text-muted`, altında sayı `headline-lg` `tabular-nums`, en altta tek satır açıklama `body-md` `text-muted`. Sayı ölçülmüş veriden gelir; uydurma ya da örnek sayı gösterilmez |
| Yan panel (web) | Sağdan açılır, 400–440 px genişlik (640 px'ten dar ekranda tam genişlik), `card` zemin, solda `border`, gölge seviye 3. Kapat düğmesi ve Esc ile kapanır. Arkadaki sayfa pencerelerdeki gibi `overlay` ile karartılır; panel açıkken klavye odağı panelde kalır. Ürün ayrıntısı ve asistan için |
| Bildirim şeridi (web) | Sayfanın altında; zemin `text`, metin `on-primary`, `body-md`, köşe 8 px, gölge seviye 3. En fazla bir eylem taşır (ör. onaydan sonra "Geri al"); eylem yazısı `primary-on-dark`. Ekran okuyucuya `role="status"` ile duyurulur |
| Boş durum | Ortada `text-subtle` ikon, başlık `title-md`, bir cümle açıklama `body-md` `text-muted`; varsa tek ikincil düğme ("Kuyruk boş", "Bu aramaya uyan ürün yok") |
| Bölümlü seçim | 2–4 seçenek (Aktif / Pasif / Tümü). Web: 40 px yükseklikte `divider` zeminli kutu; seçili seçenek `card` zemin, gölge seviye 1, `label-md`. Seçeneğin yanında kayıt sayısı olabilir (`text-muted`; kritik stokta sıfırdan büyükse `critical-soft` hapta `label-sm` `critical`). Mobilde filtre çipi kullanılır (hap biçimi, 48 px dokunma hedefi) |
| Seçenek kartı | Tek seçimli kart (davette rol, kurulumda şirket kur ya da katıl, depo ve cari türü, stok işleminin türü). Kenarlık `border-strong`; seçiliyken `primary-border` kenarlık ve `primary-soft` zemin. Başlık `body-md-medium`, açıklama `body-md` `text-muted`. Solda 16 px radyo işareti durur: seçim yalnızca renkle anlatılmaz, ok tuşlarıyla gezilir |
| Kısayol etiketi | Klavye kısayolu ("Ctrl K"): `label-sm`, `card` zemin, `border-strong` kenarlık, köşe 4 px |
| Liste ve ayrıntı (web) | Onay kuyruğunda solda liste, sağda seçilen öğenin ayrıntısı (1/3 ve 2/3). Sayfa alanı 896 px'ten darsa ayrıntı paneli gösterilmez; satır ayrıntı sayfasını (işlem özeti) açar. Liste satırı `card` zemin, `border` kenarlık, köşe 12 px; seçili satır `primary-border` kenarlık ve `primary-soft` zemin. Satırda 32 px tür ikonu, tür ve göreli zaman ("12 dk önce") `label-md`, depo ve kalem sayısı `body-md-medium`, kaynak ve açan `label-md` `text-muted`. Geniş ekranda ayrıntı paneli yapışkandır; liste kaydırılırken görünür kalır |
| İşlem ayrıntısı (web) | *(14 Aralık 2026, #150.)* Üstte konum satırı ("Onay kuyruğu › Giriş, tarih"), başlık "Giriş · Ürün" (`headline-lg`) ve yanında durum rozeti. Altında 2/3 ve 1/3 iki sütun; sayfa alanı 896 px'ten darsa tek sütun, sağdakiler alta iner. **Solda** özet kartı (Depo, Cari, Kaynak, Tutar, Not) ve kalemler; uygulanmış işlemde "Stok hareketleri": değişim işaretli, artış `applied`, azalış `critical`. Altı sütun sığsın diye hücrenin yatay boşluğu 12 px, uzun sütun başlıkları iki satır. Dar kartta önce "Sonraki ort. maliyet", sonra "Birim maliyet" gizlenir. **Sağda** yapılacak iş (Onay ya da Geri alma kartı) ve Geçmiş: 10 px nokta ve `border` çizgi; açıldı `border-strong`, onaylandı `applied-fill`, geri alındı `primary-action`, iptal ve süre aşımı `text-subtle`. Altında kişi ve saat `label-md` `text-muted` |
| Bilgi şeridi (web) | *(14 Aralık 2026, #150; stok durumunda 16 Aralık, #154.)* Sayfa başlığının altında, isteğe bağlı bağlantısı sağda. Stok durumunda onay bekleyen işlem sayısı ve "Onay kuyruğunu aç". Bilgi: `primary-soft` zemin, `primary-border` kenarlık. Bekleyen bir onay varsa `pending` üçlüsü. Metin `text`, `body-md`, köşe 8 px |
| Giriş, kayıt ve kurulum (web) | *(14 Aralık 2026, #152.)* Solda sayfanın 2/5'i (en fazla 576 px) `primary` zeminli tanıtım paneli: logo, `headline-lg` cümle ve üç madde (`body-lg`, `primary-on-dark`). Sağda 448 px tek kart, başlığı `headline-md`. 1024 px'ten dar ekranda panel yalnızca logoyu gösteren bir şeride iner. Kayıt ve kurulumda kartın üstünde dört adım (Hesap, Doğrulama, Şirket, Depo): 4 px çizgi, biten ve bulunulan adım `primary-action`, ötekiler `border` |
| Ekip (web) | *(14 Aralık 2026, #152.)* Üye satırı: 36 px `primary-soft` dairede e-postanın ilk harfleri, e-posta, rol rozeti (yönetici `primary-soft`, çalışan gri), yetkili depolar hap biçiminde. "Depoları düzenle" bir pencere açar; değişiklik "Kaydet" ile gider. Kart 576 px'ten darsa rol ve depolar e-postanın altına iner, düğmede yalnızca ikon kalır. Davet kodu ikiye bölünüp yazılır ("K7Q4M-2XP9R"); yeni kod kesik `border-strong` çerçevede, `headline-md` |
| Kurulumu tamamla (web) | *(14 Aralık 2026, #152.)* Gösterge panelinin üstünde, yalnızca yöneticiye: şirket, depo, ürün ve ekip adımları ve 6 px ilerleme çubuğu. Biten adım sunucudaki kayıttan anlaşılır. Hepsi bitince ya da kart kapatılınca o tarayıcıda bir daha görünmez |
| Konum satırı (web) | *(16 Aralık 2026, #154.)* Alt sayfanın başlığının üstünde: üst sayfanın bağlantısı (`label-md` `primary-action`), 14 px ok ve bulunulan sayfa (`label-md` `text-muted`). İşlem ayrıntısında, ürün sayfasında, yeni üründe ve içe aktarmada; geri bağlantısının yerine geçer |
| Depolar (web) | *(16 Aralık 2026, #154.)* Satırda 32 px `primary-soft` kutuda türün ikonu (depo, şube, araç), ad ve pasifse "Pasif" rozeti. Sağda "Stoğu gör" bağlantısı stok sayfasını o depoyla açar; çalışan yetkisiz depoda "Yetkin yok" (`text-muted`) görür. 576 px altında Tür kolonu gizlenir, tür adın altına iner; satırdaki düğmeler yalnızca ikon olur. Pencerede tür seçenek kartıyla seçilir |
| Cariler (web) | *(16 Aralık 2026, #154.)* Araç çubuğunda arama, tür için bölümlü seçim (Tüm cariler, Tedarikçi, Müşteri) ve durum için bölümlü seçim. Adın yanında pasifse "Pasif" rozeti. 576 px altında Tür ve VKN kolonları gizlenir, adın altına "Tedarikçi · VKN" iner. Pencerede tür seçenek kartıyla seçilir (Tedarikçi: girişte seçilir, Müşteri: çıkışta seçilir) |
| Aktif kutusu (web) | *(16 Aralık 2026, #154.)* Depo, cari ve ürün düzenlemede: onay kutusu, "Aktif" (`body-md-medium`) ve altında ne olacağını anlatan bir cümle (`label-md` normal ağırlık, `text-muted`). Kayıt silinmez, pasife alınır |
| Ürün sayfası (web) | *(16 Aralık 2026, #154.)* Konum satırı, başlıkta ürün adı ve pasifse rozet, açıklamada SKU ve ana birim. Yöneticide form 2/3 ve 1/3: solda "Ürün bilgileri" ve "Ek birimler", sağda "Kritik stok", "Alternatif adlar" ve "Durum" kartları. Çalışanda aynı bilgiler salt okunur. Altında 2/3 hareket geçmişi, 1/3 "Depolardaki stok". Hareket geçmişinde depo süzgeci; 576 px altında Hareket ve Depo tarihin altına iner, Sonraki stok gizlenir, 768 px altında Birim maliyet gizlenir. Stok listesindeki "Hareketler" bağlantısı sayfayı hareket geçmişine kaydırır |
| Yeni stok işlemi (web) | *(16 Aralık 2026, #154.)* 2/3 ve 1/3. Solda "İşlem" kartı: tür seçenek kartıyla (beş kart, dar kartta 2–3 sütun) ve altında seçilen türün açıklaması; depo, cari ve not. Altında "Kalemler": geniş kartta ürün ve "Kaldır" ilk satırda, birim, miktar ve maliyet ikinci satırda. Sağda yapışkan "Özet" kartı: tür, depo, cari, seçilen kalem sayısı, "Bu adımda stok değişmez" bilgi kutusu, "Özeti gör" ve "Vazgeç". Ürün seçicide satırın sağında toplam stok (yöneticide "Tüm depolar", çalışanda "Yetkili depolar") |
| İçe aktarma (web) | *(16 Aralık 2026, #154.)* 1. ve 2. adım kartları 896 px üstünde yan yana. 1. adımda şablonun sütunları hap olarak (zorunlular `primary-soft`). 2. adımda kesik kenarlıklı dosya alanı: ikon, seçilen dosyanın adı ve açıklama; tıklayınca dosya seçimi açılır. Önizlemede hatalı satır varsa bölümlü seçim (Tüm satırlar, Hatalı). Tabloda dar kartta Satır, Ana birim ve Başlangıç stoku adın altına iner; 768 px altında Ek birim, 896 px altında Alternatif adlar gizlenir |
| Yetki kapısı (web) | *(16 Aralık 2026, #154.)* Şirketi olmayan kullanıcıda ve yöneticiye açık sayfada çalışanda, sayfanın yerine kart içinde boş durum: ikon, başlık, bir cümle; şirketsizde "Şirket kur ya da katıl" düğmesi |
| Gizlilik (web) | *(16 Aralık 2026, #154.)* Üstte `card` zeminli şeritte logo. Metin sütunu en fazla 768 px; tablolar dar ekranda kendi kutusunda yatay kayar |
| Giriş (mobil) | *(16 Aralık 2026, #154.)* Web'deki girişin telefon hâli. Üstte `primary` zeminli şeritte logo (40 px `card` kutuda "A") ve tek cümle (`body-lg` `primary-on-dark`); kart şeridin üstüne 24 px biner. Kartta "Giriş yap" (`headline-md`), etiketleri alanın üstünde (`body-md-medium`) e-posta ve şifre ("Göster" metin düğmesi). Altında ikinci kart: hesabın web panelinden açıldığı, şirkete davet koduyla katılındığı ve web'deki kayıt sayfasının bağlantısı. En altta gizlilik bağlantısı. Ekran kaydırılır, klavye alanları kapatmaz |
| Davetle katılma (mobil) | *(16 Aralık 2026, #154.)* Kartta başlık "Şirketine katıl" (`headline-sm`), kodun nereden alındığını anlatan cümle, etiketi üstte kod alanı (`headline-sm`, harf aralığı 2 px, örnek "K7Q4M-2XP9R") ve altında biçim notu (`label-md` `text-muted`) |
| Sıkı süzgeç (web) | "Depo: Tümü" biçiminde açılır liste: 40 px yükseklik, `border-strong` kenarlık, köşe 8 px, `label-md`; ad `text-muted`, seçim `text`. Onay kuyruğu ve Stok durumu |
| Sıralanan tablo başlığı (web) | *(14 Aralık 2026, #143.)* Sıralanabilen kolonun başlığı düğmedir: ad ve 14 px ok. Seçili sıranın başlığı `text` renginde, ok yönü gösterir; diğerlerinde soluk çift ok. İlk basış artan, ikinci basış azalan. Sıra bütün listeye uygulanır, sayfaya değil. Ürünler ve Stok durumu: ad, SKU, stok |
| Stok süzgeci (web) | *(14 Aralık 2026, #143.)* Bölümlü seçim: "Tüm stok", "Kritik", "Stokta yok"; son ikisinin yanında ürün sayısı. Sayı, ekrandaki arama ve diğer süzgeçlerle hesaplanır. Ürünler ve Stok durumu ekranlarında aynı. Ürünler'de toplam eşiğin üstünde olsa da tek depo kritik olabilir; bu yüzden "Kritik" rozetinin altında `label-md` `text-muted` ile deponun adı yazar ("Eşik altı: Servis Aracı 1"; ikiden fazla depoda "Merkez Depo ve 2 depo daha"). Gösterge panelindeki "Kritik stok" Ürünler'i bu süzgeçle açar; paneldeki sayı depo başınadır, Ürünler'deki ürün başına, bu yüzden paneldeki daha büyük olabilir |
| Daralan tablo (web) | Sayfa alanı daraldıkça önce ikincil kolonlar gizlenir, yatay kaydırma son çaredir. Ürünlerde: 896 px altında Birimler, 768 px altında Barkod, 576 px altında SKU ve Kritik eşik gizlenir; ürün adı ve stok her genişlikte kalır. Gizlenen bilgi yan panelde görünür. Stok durumunda: 896 px altında Ort. maliyet ve Hareketler, 576 px altında SKU, Kritik eşik ve Durum gizlenir; SKU adın, rozet miktarın altına iner |

## Tasarımdan alınmayacaklar

Stitch bazı ekranlara projenin kapsamı dışında kalan ya da mimarisiyle çelişen ögeler ekledi. Ekranlar yazılırken bunlar uygulanmaz:

| Tasarımdaki öge | Ekran | Neden alınmaz / yerine ne gelir |
| --- | --- | --- |
| "WhatsApp & Sesli Asistan Kaydı", "personele WhatsApp bildirimi gider", "WhatsApp ve Sesli Not" | Onay kuyruğu, gösterge paneli | WhatsApp kanalı MVP dışı (`docs/yol-haritasi.md`). Bildirimler push ile gider (6. hafta). |
| Ses kaydını oynatma (dalga formu, 0:06) | Onay kuyruğu | Sesi telefonun ses tanıma servisi yazıya çevirir, ses dosyası Ambarcı'ya gelmez ve saklanmaz (kişisel veri; [kvkk.md](kvkk.md)). Kaynak olarak yalnızca mesaj metni gösterilir. |
| "Senkronize Et", "Çevrimiçi • Eşzamanlı" göstergesi | Gösterge paneli, menü altı | Çevrimdışı mod MVP dışı. |
| "T.C. Maliye Onaylı" rozeti | Belge inceleme | e-irsaliye kesilmez ve doğrulanmaz; fotoğraftan okunan belge resmî onay taşımaz. |
| "OCR ile tarandı • Güven skoru %94", "Otomatik eşleşti (%98)" | Belge inceleme | Kalemleri Claude çıkarır. Ölçülmemiş yüzde gösterilmez; okunamayan alan "Okunamadı" olarak işaretlenir, eşleşme aday listesiyle sunulur. |
| "Sipariş Aç" | Gösterge paneli | Satın alma siparişi MVP dışı. |
| "Hızlı Stok Ekle", "Onayla ve Stoğu Güncelle", toplu onay | Menü, onay kuyruğu | Alınır, ama stok yalnızca onay uç noktasından değişir: hızlı ekleme bir işlem önerisi açar; toplu onayda her işlem ayrı onay isteğiyle (ayrı `Idempotency-Key`) gönderilir. |
| Satır içi "Onayla" (yenileme maketi) | Gösterge paneli | Panelde yalnızca "İncele" var; onay, kalemler ve stok değişimi görülerek işlem özetinde verilir. Toplu onay onay kuyruğunda kalır. |
| "Bugün onaylanan" ve "Reddedilen" sekmeleri (yenileme maketi) | Onay kuyruğu | Sekmeler "Bekleyen", "Onaylanan" ve "İptal edilen". Liste ucunda tarih süzgeci yok; onaylananlar da en yeni açılan önce sıralanır. Sistemde ayrı bir "reddedildi" durumu yok, işlem iptal edilir. |
| "Reddet" düğmesi | Onay kuyruğu | "İptal et": durum adıyla ("İptal edildi") aynı. Tehlikeli düğmenin kenarlıklı hâli. |
| "Öneren: Herkes" süzgeci | Onay kuyruğu | Liste ucunda açana göre süzgeç yok; yerine "Kaynak" süzgeci (sohbet, ekran, içe aktarma, belge). Açan her satırda yazılı. |
| "Düzenle" düğmesi | Onay kuyruğu | Web'de işlem düzenleme yok; yerine "Ayrıntıyı aç". Yanlış işlem iptal edilip yeniden açılır. |
| Kaynak mesaj kutusu, "Sohbeti aç" bağlantısı ve "Belge" alanı | Onay kuyruğu | Özet ucu mesaj metnini ve belge numarasını dönmüyor, web'de sohbet geçmişi ekranı yok. Kaynak yalnızca adıyla (Sohbet, Ekran…) yazılır. |
| Onaydan sonra "Geri al" bildirim şeridi ve sıradaki işleme kendiliğinden geçme | Onay kuyruğu | Onaylanan stok hemen geri dönmez; geri alma onay bekleyen bir ters kayıt açar. Sonuç (yazılan hareketler) aynı panelde kalır; "Geri al" ve "Sıradaki işleme geç" düğmeleri oradadır. |
| Kritik üründe stok toplamının kırmızı yazılması | Ürünler | Kritik kuralı depo başınadır: ürün, bir depoda eşiğin altına inince kritik sayılır; tüm depoların toplamı eşiğin üstünde olabilir (ör. toplam 127, eşik 50). Kırmızı toplam yanıltacağı için toplam normal renkte, anlamı "Kritik" rozeti taşır. Hangi deponun kritik olduğu yan panelde, depo satırında kırmızı miktar ve rozetle gösterilir. |
| "Stok, tüm depolar" başlığı herkes için | Ürünler | Çalışan yalnızca yetkili olduğu depoları görür ve toplam da onların toplamıdır; çalışanda başlık "Stok, yetkili depolar". |
| "İçe aktar", "Yeni ürün" ve paneldeki "Düzenle" herkes için | Ürünler | Ürünü yalnızca şirket yöneticisi değiştirir; çalışan bu düğmeleri görmez (asıl yetki API'de). |
| Birim katsayısı "koli 20" | Ürünler | Ana birimle birlikte yazılır: "koli (20 adet)", panelde "20 adet". Katsayının neye göre olduğu tek başına anlaşılmıyordu. |
| Başlıktaki bildirim zili | Mobil Asistan | Mobilde bildirim listesi ekranı yok; bildirimler telefonun bildirim merkezine gelir ve dokununca ilgili ekranı açar. Zilin yerinde "Sohbetler" (önceki sohbetler) durur. |
| Şirket adının altındaki "Ana depo" | Mobil Asistan | Mobilde seçili depo diye bir kavram yok; depo Stok ekranında, işlemde ise sohbette seçilir. Alt satırda yalnızca kullanıcının o şirketteki rolü yazar. |
| "Kritik stoklar" çipi | Mobil Asistan | Asistanın kritik stok listesi aracı yok; çip cevapsız kalacak bir soru sorardı. Yerine "Son işlemler" (asistanın son işlemleri okuyan aracı var). Kritik stoklar Stok sekmesinde "Kritik" süzgeci ve rozetle görünür. Barkod okutma mesaj kutusundan çiplere taşındı. |
| Kartta "Belge: Yok · irsaliye ekle" | Mobil Asistan | Sohbet önerisine sonradan belge bağlayan bir uç yok. İrsaliyeden giriş, irsaliye ekranından (kamera düğmesi) açılır. |
| "Stoğa işlendi · 14:03" saati | Mobil Asistan | Kartın okuduğu önizleme ucu işlemin uygulanma zamanını dönmüyor; yalnızca "Stoğa işlendi" yazar. |
| Kartta "İptal" düğmesinin olmaması | Mobil Asistan | Öneriyi sohbete yazmadan bırakmanın yolu olduğu için kalır: "Düzenle / Onayla" satırının altında kritik renkte "Öneriyi iptal et" metin düğmesi. |
| Mesajlarda 15 / 22 px yazı, `primary-action` balon, 36–44 px düğmeler | Mobil Asistan | Ölçekte 15 px gövde yazısı yok; mesajlar `body-lg` (16 / 24) kalır. Balon ve "Gönder" ana düğme kuralıyla `primary`. Dokunulabilir her öğe en az 48 px (çiplerde dokunma payıyla). |
| "Kritik" çipine sıfır stoğun da girmesi | Mobil Stok | Kritik kuralı aynı kalır: eşik tanımlı, depoda stok satırı var ve miktar eşiğin altında. Eşiği olmayan ya da depoya hiç girmemiş ürünün sıfır stoğu kritik sayılmaz; "Stokta yok" rozeti alır. |
| Satırda birim karşılığı ("30 koli") | Mobil Stok | Depo stok ucu ürünün birimlerini dönmüyor. Karşılık, okutulan birim için Tara'da gösterilir. |
| "Kapat" düğmesi | Mobil Tara | Tara bir sekme, pencere değil; başka sekmeye geçince kamera kapanır. |
| Tek depo satırı ("Ana depo") | Mobil Tara | Mobilde seçili depo yok; kullanıcının görebildiği her depo ayrı satırda. |
| İşlem düğmesinin kartı doğrudan hazırlaması | Mobil Tara | Miktar bilinmeden öneri açılamaz. Düğme Asistan'ı açar ve mesaj kutusuna "Giriş: Ürün (koli) " yazar; kullanıcı miktarı ekleyip gönderir, asistan kartı hazırlar. Stok yine yalnızca kart onaylanınca değişir. |
| Sade onay kartı (yalnızca ürün, miktar, depo) | Mobil İşlemler | Sohbetteki kartın aynısı kullanılır: onaylayan kişi bütün kalemleri ve stoğun önceki → sonraki hâlini görmeden onaylamaz, onay kodu da mobilde tek yerde kalır. |
| Karışık geçmiş listesi ve satırda durum rozeti | Mobil İşlemler | Liste ucu tek durum alır; her durum ayrı süzgeç çipinde. Seçili süzgeçte bütün satırların durumu aynı olduğu için satırda rozet yok. |
| Geçmiş satırında ürün adı ve miktar | Mobil İşlemler | Liste ucu kalemleri dönmüyor, yalnızca kalem sayısını. Her satır için önizleme istemek sayfa başına 25 istek demekti; satırda tür, depo ve kalem sayısı yazar, kalemler satır açılınca görünür. |
| Onaylanan işlemin karttan hemen kalkıp Geçmiş'e geçmesi | Mobil İşlemler | Kart o anda kaybolursa sonuç (onaylandı mı, hata mı alındı) görülmez. Kart sekmeden çıkılana kadar "Uygulandı" hâliyle kalır, "Geri al" da elinin altındadır. |
| Ad soyad, adın baş harfleri ve "Düzenle" | Mobil Hesap | Sistemde kullanıcının adı tutulmuyor (9. haftaya bırakıldı). Yerine e-posta ve e-postanın ilk harfi. |
| Şirket satırında "Ana depo" | Mobil Hesap | Mobilde seçili depo yok. Çalışanda yetkili olduğu depoların adı, yöneticide "bütün depolar" yazar. |
| Hesap silmenin alttan açılan pencerede olması | Mobil Hesap | Ayrı ekran kalır: onay metni yazılırken klavye pencerenin çoğunu kapatıyor, neyin silinip neyin kaldığı görünmez oluyordu. "Vazgeç" ve dolu kritik "Hesabı sil" düğmeleri maketten alındı. |
| "Hesabın silindi" sonuç penceresi | Mobil Hesap | Hesap silinince oturum kapanır ve giriş ekranı açılır; kapanan oturumun üstünde pencere durmaz. |
| "Geri al" onay penceresi ve tek adımda geri alma | İşlem ayrıntısı | Geri alma da onaydan geçer: düğme, onay bekleyen bir ters kayıt açar ve onun sayfasına götürür; stoğun önce → sonra hâli orada görülür ve orada onaylanır. Pencere ikinci bir onay adımı olurdu. |
| "Geri alındı" rozetinin ve şeridinin sarı olması | İşlem ayrıntısı | Sarı bu sistemde "onay bekliyor" demek. Geri alınmış işlem bitmiştir: rozeti gri, şeridi mavi. Sarı şerit yalnızca onay bekleyen ters kayıtta. |
| Ters kaydın satırlarının aynı tabloda görünmesi | İşlem ayrıntısı | Ters kayıt ayrı bir işlemdir; kendi sayfasında kendi hareketleriyle görünür, buradan bağlantı verilir. |
| "Sohbetteki istek" kutusu ve "Sohbeti aç" | İşlem ayrıntısı | Sohbeti yalnızca yazan kişi okur (API de böyle süzer); mesajını başka bir üyeye göstermek aydınlatma metnindeki amaçlar arasında yok. Kaynak yalnızca adıyla yazılır. |
| "Belge: İrsaliye A-204518" | İşlem ayrıntısı | Belge numarası işlemde ayrı bir alan değil. Belgeden açılan işlemin kaynağı "Belge" yazar. |
| Üyenin adı ve "Ad soyad" alanı | Ekip, Kayıt | Sistemde kullanıcının adı tutulmuyor (9. haftaya bırakıldı). Yerine e-posta ve e-postanın ilk harfleri. |
| "Doğruladım, devam et" | Kayıt | Bağlantı başka bir sekmede ya da telefonda açılabilir; bu sayfa doğrulandığını bilemez. Düğme "Doğruladım, giriş yap": kullanıcı girince kuruluma devam eder. |
| Şirket adımında "Geri" | Kurulum | Önceki adımlar (hesap, doğrulama) bitmiştir, dönülecek bir şey yok. Yerine "Çıkış yap"; zaten şirketi olana "Vazgeç, panele dön". |
| "Mobil uygulamayı kur" adımı | Gösterge paneli (Kurulumu tamamla) | Uygulamanın indirme bağlantısı yok ve kurulduğu sunucudan anlaşılmaz; kart dört adımdır. |

## Uygulama notları

- **Tek kaynak:** Değerler, kod yazılırken tek bir yerde tanımlanır: web için Tailwind'in `@theme` değişkenleri (`apps/web/app/globals.css`), mobil için tema dosyası (`apps/mobile/src/theme.ts`). İkisi bu tabloyla aynı kalır; değer değişince önce bu dosya güncellenir.
- **Koyu tema:** Şimdilik yok; yalnızca açık tema tasarlandı.
- **İkonlar:** Web'de lucide-react. Mobilde ikon paketi yok (react-native-svg gibi yerel modül yeni uygulama derlemesi isterdi); aynı lucide ikonları `apps/mobile/scripts/generate-icons.mjs` ile 22 pt'lik siyah, saydam zeminli PNG'ye (1x, 2x, 3x) çevrilir, `components/icon.tsx` rengini `tintColor` ile verir. İkon süstür; anlamı yanındaki yazı taşır.
- **Uygulama simgeleri (#160):** Üçü de web panelindeki marka işareti (lucide `warehouse`): `primary` zeminde beyaz çizgi. Aynı betik üretir (`--app`), `app.json`'da tanımlıdır; değişirse yeni build ister.
  - Ana ekran (Android 8+): `adaptive-icon.png`, saydam zemin, 108 dp tuvalde 44 dp işaret. Telefon simgeyi daire ya da yuvarlak kare keser; işaret her kesimde görünen 66 dp'lik dairenin içindedir. Zemin rengi ayrı verilir; Android 13+ temalı simgede aynı çizim kullanılır.
  - Düz kare: `icon.png` (Android 7 ve öncesi, iOS).
  - Bildirim: `notification-icon.png`, saydam zemin, 96 × 96 px; rengi `primary`.

### Web'de (Tailwind) kullanılan adlar

`apps/web/app/globals.css` Tailwind'in hazır renk, yazı boyutu, köşe ve gölge ölçeklerini kapatır (`--color-*: initial` gibi). Bileşende `bg-blue-500` ya da `text-sm` yazılırsa stil üretilmez; yalnızca aşağıdaki adlar çalışır.

| Değer | Tailwind sınıfı |
| --- | --- |
| Renkler | Tablodaki adla: `bg-primary`, `hover:bg-primary-action`, `text-on-primary`, `bg-primary-soft`, `border-primary-border`, `text-primary-on-dark`, `text-text`, `text-text-muted`, `text-text-subtle`, `bg-canvas`, `bg-card`, `border-border`, `border-border-strong`, `border-divider`, `bg-overlay` |
| Durum renkleri | Onay bekliyor `pending`, uygulandı/yeterli `applied`, kritik/hata `critical`; metin adın kendisi, dolgu `-fill`, zemin `-soft`, kenarlık `-border` (ör. `text-pending`, `bg-pending-soft`, `border-pending-border`) |
| Yazı | Ölçekteki adla; boyut, satır yüksekliği, ağırlık ve harf aralığı birlikte gelir: `text-headline-lg`, `text-body-md`, `text-label-sm`… Sayılar `tabular-nums` |
| Boşluk | Tailwind'in 4 px'lik adımı: `space-xs` = 1, `space-sm` = 2, `space-md` = 4, `space-lg` = 6, `space-xl` = 8 (ör. `p-4` = 16 px, `gap-6` = 24 px) |
| Köşe | `rounded-sm` 4 px, `rounded-md` 8 px, `rounded-lg` 12 px, `rounded-full` |
| Gölge | `shadow-1`, `shadow-2`, `shadow-3` |
| İçerik genişliği | `max-w-page` (1280 px) |

Bileşenler shadcn/ui kalıbıyla `apps/web/components/ui/` altında yazıldı (düğme, giriş alanı, açılır liste, onay kutusu, kart, rozet, tablo, pencere, uyarı). shadcn CLI kullanılmadı: `shadcn init` `globals.css`'e kendi renk paletini yazıyor; bileşenler bu dosyadaki adlarla elle uyarlandı. `lib/utils.ts` içindeki `cn`, çakışan sınıfları ayıklayan tailwind-merge'e buradaki yazı ve gölge adlarını tanıtır.
