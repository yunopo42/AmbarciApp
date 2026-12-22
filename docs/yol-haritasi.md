# Yol haritası

MVP dışında kalan fikirler buraya not edilir.

## Belge okuma

- **Gerçek irsaliyelerle model kıyası.** #112'deki ölçüm kurgu belgelerle yapıldı; Sonnet 5.5 ile Haiku 5.5 ikisi de hatasız okudu, ayırt edilemedi. Gerçek irsaliye fotoğrafları (kişisel verisi kapatılmış) etiketlenip `pnpm measure:documents` ile okutulursa yaklaşık 18 kat ucuz olan Haiku'ya geçilip geçilmeyeceği kararlaştırılır. Seri harfleri ayrı yazılmış belge de eklenmeli.
- **e-irsaliye XML okuma.** 7. haftada "zaman kalırsa" maddesiydi; plan değişikliğiyle yol haritasına alındı (#102). e-irsaliye UBL-TR XML'inden kalemler model kullanılmadan, doğrudan okunabilir; fotoğraftan okumadan daha güvenilir olur.
- **Web belge inceleme ekranı.** 2. haftadaki tasarımlardan biri (`docs/tasarim/5-web-belge-inceleme.png`). İrsaliye fotoğrafı sunucuda saklanmadığı için (#104) inceleme telefonda yapılıyor. Web'de inceleme için fotoğrafın saklanması (Supabase Storage, `StorageProvider` portu, süreli silme) ve KVKK metninin buna göre güncellenmesi gerekir.
