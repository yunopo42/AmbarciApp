# Gösterim senaryosu

Final demo ve provası bu akışla yapılır. Akış canlı sistemde ve demo şirketi ABC Elektrik'te ilerler: web paneli (Vercel), Android önizleme APK'sı ([mobil-development-build.md](mobil-development-build.md), bölüm 5), API (Render) ve veritabanı (Supabase). Süresi yaklaşık 10–12 dakikadır.

Akış, stoğu başladığı yerde bırakır. Sigorta çıkışı ters kayıtla geri alınır, irsaliyeden gelen öneri iptal edilir.

## Hazırlık (gösterimden 5 dakika önce)

- **Web paneli:** [ambarci-app.vercel.app](https://ambarci-app.vercel.app) adresinde yönetici hesabıyla giriş yapılır.
  - API ücretsiz planda çalıştığı için 15 dakika istek almazsa uyur; ilk istek yaklaşık bir dakika sürebilir.
  - Paneli açmak API'yi uyandırır.
- **Telefon:**
  - Önizleme APK'sı açık ve giriş yapılmış; şirket ABC Elektrik.
  - Bildirim izni verilmiş, Hesap ekranında bildirimler açık.
  - İnternet bağlı; Metro gerekmez.
- **Bilgisayar ekranında iki sekme açık:**
  - Deneme barkodları: [gosterim/deneme-barkodlari.png](gosterim/deneme-barkodlari.png). Kodlar uydurmadır ve demo kataloğuyla eşleşir.
  - Deneme irsaliyesi: [raporlar/hafta-07/irsaliye-deneme-belgesi.jpg](raporlar/hafta-07/irsaliye-deneme-belgesi.jpg). Anadolu Kablo, 6 kalem; firma bilgileri uydurmadır.
- **Başlangıç stoğu:** Ostim Depo'da "Otomatik sigorta C16 1 kutup" 24 adet olmalı. Kritik eşiği de 24. Akışın sonunda yine 24 olmalı.

## Akış

| # | Nerede | Ne yapılır | Ne görülmeli |
| --- | --- | --- | --- |
| 1 | Web, gösterge paneli | Panel açılır | Stok değeri, bugünkü hareketler, onay bekleyenler, kritik ürünler, günlük asistan kullanımı |
| 2 | Web, Ürünler | "Kritik" süzgeci seçilir, stoğa göre sıralanır, bir ürünün paneli açılır | Eşiğin altındaki ürünler; panelde depo depo stok |
| 3 | Telefon, Asistan | "Ostim depodan 2 adet C16 sigorta çıkışı yap" yazılır ya da **Konuşarak yaz** ile söylenir | Çıkış kartı: Ostim Depo, 2 adet, stok 24 → 22, "Onaylamadan stok değişmez". Asistan "yapıldı" demez |
| 4 | Telefon, işlem kartı | **Onayla** | Kart "Uygulandı" olur. Birkaç saniye içinde yöneticilere kritik stok bildirimi gelir: "Ostim Depo: 22 adet kaldı, eşik 24 adet." |
| 5 | Web, Onay kuyruğu → **Onaylanan** | Yeni çıkışın ayrıntısı açılır (**Ayrıntıyı aç**) | Kaynak sohbet; stok hareketinde −2 adet, sonraki stok 22; geçmişte öneri ve onay. Gösterge panelinde bugünkü hareket artmış |
| 6 | Telefon, Asistan | "O sigorta çıkışını geri al" | Ters kayıt kartı: 22 → 24. **Onayla** ile stok yine 24 olur |
| 7 | Telefon, Tara | Ekrandaki "Topraklı priz, beyaz" koli barkodu okutulur | Sonuç paneli: "Bulundu", koli barkodu, 1 koli = 50 adet, depo depo stok |
| 8 | Telefon, Asistan → **İrsaliye okut** | Ekrandaki deneme irsaliyesi çekilir, inceleme ekranından giriş önerisi açılır | 6 kalemin 6'sı eşleşmiş, belgedeki birimler korunmuş; öneri onay bekliyor. Onaylanmaz |
| 9 | Web, Onay kuyruğu | İrsaliyeden gelen öneri açılır, **İptal et** | Öneri belge kaynağıyla listede. İptalden sonra stok değişmemiş |
| 10 | Web, `/gizlilik` ve telefon, Hesap | Gizlilik metni ve hesap silme yolu gösterilir | Silme denenmez |

Geri alma kuralı: çalışan kendi işlemini uygulandıktan sonraki 15 dakika içinde geri alabilir, yönetici her zaman. Kritik stok bildirimi, bir depodaki stok eşiğin altına ilk düştüğünde gider (24 → 22); eşiğin altındayken yapılan yeni çıkış yeniden bildirim göndermez.

## Maliyet

21 Aralık'taki provada iki sohbet mesajı 0,0017 ve 0,0019 dolar, irsaliye okuması 0,0167 dolar tuttu; toplam 0,020 dolar. Günlük sınır kullanıcı başına 0,25, şirket başına 1 dolardır.

## Bir şey ters giderse

| Belirti | Ne yapılır |
| --- | --- |
| Web ya da telefon "sunucuya ulaşılamadı" diyor | API uyanıyordur; bir dakika beklenir. Durum [/v1/health](https://ambarci-api.onrender.com/v1/health) adresinden görülür |
| Kritik stok bildirimi gelmedi | Telefonun bildirim izni ve Hesap ekranındaki anahtar kontrol edilir. Başlangıç stoğu 24 değilse eşik geçilmemiş olabilir |
| Kart "stok yetmiyor" diyor | Stok bu arada değişmiştir; kartta stok yeniden okunur |
| Canlı sistem hiç açılmıyor | Yedek demo videosu gösterilir (9. hafta) |

## Prova kaydı

| Tarih | Ortam | Sonuç | Not |
| --- | --- | --- | --- |
| 21 Aralık 2026, 20:07–20:27 | Canlı sistem, önizleme APK'sı `e29e76ba` | Akış tamamlandı; C16 sigorta Ostim Depo'da yine 24 adet, irsaliye önerisi iptal | İşlem kartında "Düzenle" yazısı iki satıra bölünüyor; 9. haftada düzeltilecek |
