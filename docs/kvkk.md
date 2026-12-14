# KVKK: gizlilik metni ve hesap silme (#107)

Aydınlatma metni web'de `/gizlilik` adresindedir ([page.tsx](../apps/web/app/gizlilik/page.tsx)); giriş yapmış ve
yapmamış herkese açıktır. Bu belge metindeki iddiaların dayanağını ve hesap silmenin nasıl çalıştığını anlatır.

**Bu metinler hukuki danışmanlık değildir.** Hukukçu incelemedi; danışmana gösterilecek.

## Metindeki iddiaların dayanağı

| İddia | Dayanak |
| --- | --- |
| E-posta ve kullanıcı kimliği Claude'a gönderilmez | Model isteğini kuran adaptörlerde (`modules/ai/adapters`) ve asistan modülünde e-posta ya da kimlik yok; şirket ve kullanıcı oturumdan gelir (mimari değişmez 5) |
| Araçlar cari adını gönderir, vergi numarasını göndermez | `search_parties` yalnızca ad ve tür döndürür (`assistant/tools/read-tools.ts`) |
| İrsaliye fotoğrafı saklanmaz | #104, [belge-okuma.md](belge-okuma.md); tablo ve depolama yok |
| Ses Ambarcı'ya gelmez, ama telefonun servisi sunucuya gönderebilir | `use-speech-input.ts`; `expo-speech-recognition`'da `requiresOnDeviceRecognition` varsayılan olarak kapalı |
| Kullanım kaydında mesaj metni yok | `ai_runs.tool_calls` yalnızca araç adlarını tutar |
| Anthropic API verisini en geç 30 günde siler | Anthropic Privacy Center, "How long do you store…" (3 Aralık 2026'da okundu). Modelin bu veriyle eğitilmediği aynı kaynakta doğrulanamadı; metne yazılmadı |
| Bölgeler | Supabase eu-west-1, Render Frankfurt ([yayin.md](yayin.md)); diğerleri ABD merkezli şirketler |
| Reklam ve izleme yok | Web ve mobil bağımlılıklarında analitik paketi yok |

**Issue'dan sapma.** #107 metnin "ses cihazda işlenir" demesini istiyordu. Kod bunu garanti etmediği için metin gerçeği
yazıyor (karar, 3 Aralık). Cihazda tanımayı zorunlu kılmak Türkçe paketi olmayan telefonda "Konuş"u kapatırdı.

## Hesap silme

```
Mobil: Hesap → Hesabımı sil → "HESABIMI SİL" yaz
   └─ DELETE /v1/auth/me { confirmation }
        ├─ transaction: şirketlerin danışma kilidi → tek yönetici mi? → 409 LAST_ADMIN
        ├─ denetim kaydı member.account_deleted (kişisiz: actor_id boş, yalnızca rol)
        └─ Supabase yönetici API'si kullanıcıyı siler → veritabanının silme kuralları çalışır
```

| Veri | Ne olur |
| --- | --- |
| `organization_users`, `user_warehouse_access`, `push_tokens` | Silinir |
| `conversations`, `messages` | Silinir |
| `operations` (`created_by`, `applied_by`, `source_message_id`), `audit_logs.actor_id`, `invitations`, `ai_runs` | Kalır, kişi bağlantısı boşalır |
| Stok, hareket, sayım, ürün, cari | Değişmez (mimari değişmez 7) |

Yeni migration gerekmedi: silme kuralları 2. haftadan beri şemada.

### Kararlar

1. **Yalnızca kendi hesabı.** Kimlik oturumdan gelir; gövdede kullanıcı kimliği kabul edilmez. Onay metnini sunucu da ister.
2. **Tek yönetici silinemez.** Şirketin başka aktif üyesi varsa ve kullanıcı tek aktif yöneticiyse 409. Çözüm: ikinci bir
   yönetici davet etmek. Pasif üyeler sayılmaz.
3. **Tek üye silinebilir.** Şirket ve stok kayıtları kalır, erişecek kimse kalmaz; silinmesi başvuruyla istenir.
4. **Danışma kilidi, satır kilidi değil.** İki yönetici aynı anda silinirse ikisi de diğerini görür ve şirket yöneticisiz
   kalırdı. `FOR UPDATE` kullanılamaz: hesabı silen Supabase'in kendi bağlantısı o satırları siler, API ise HTTP
   cevabını bekler; ikisi birbirini beklerdi. Danışma kilidi silmeyi engellemez, yalnızca ikinci isteği sıraya sokar.
5. **Denetim kaydı kişisiz ve silmeden önce.** Silme başarısızsa transaction geri alınır, olmamış bir silme kaydedilmez.
   `actor_id` dolu yazılsaydı satır `auth.users`'a kilit koyar, silme yine beklerdi.
6. **Kalıcı silme.** `should_soft_delete: false`; yumuşak silmede satır kalır, silme kuralları çalışmazdı.
7. **Anahtar yalnızca API'de.** `SUPABASE_SERVICE_ROLE_KEY` RLS'yi aşar; tek kullanım yeri `SupabaseAuthAdmin`. Anahtar
   yoksa API açılır, yalnızca hesap silme 503 döner.

### Testler

`test/account.spec.ts` (CI): onay metni, Supabase'e giden istek (sahte fetch), 401/400/503. `test-db/account.db.spec.ts`
(gerçek veritabanı, sahte `AuthAdmin`): silinen ve kalan veri, oturumu süren silinmiş kullanıcı, tek yönetici, pasif
yönetici, hata hâlinde geri alma, aynı anda iki silme, tek üyeli şirket, öteki şirketin etkilenmemesi.

### Telefon denemesi (7 Aralık)

Birleşmeden önce, telefondaki uygulama bilgisayardaki API'ye bağlanarak, ABC Elektrik'e çalışan olarak katılan tek
kullanımlık bir hesapla denendi. Hesapta bir sohbet ve bir bildirim token'ı vardı.

- Hesap ekranında "Hesabımı sil" ve gizlilik bağlantısı göründü; onay metni yazılmadan düğme kapalı kaldı.
- Silme: denetim kaydı 11:37:10'da yazıldı (kişisiz, yalnızca rol), Supabase hesabı 11:37:11'de sildi. Üyelik, sohbet ve
  token silindi; hesabın iki model çağrısı kaydı kaldı, kişi bağlantısı boşaldı. Şirketin yöneticisi ve diğer çalışanı
  etkilenmedi.
- Yöneticinin silinememesi (409) gerçek hesapta denenmedi: geri dönüşü olmadığı için yalnızca veritabanı testinde sınandı.

## Sınırlar ve danışmana sorulacaklar

- **Yurt dışına aktarım (KVKK m. 9).** Sağlayıcıların hepsi yurt dışında. Sağlayıcılarla KVKK standart sözleşmesi
  yapıldığına dair bir kayıt yok; metin yalnızca aktarımı anlatır, hukuki dayanağının yeterli olduğunu söylemez.
- **"Aydınlatma metnini okudum" kutusu.** Web'de hesap açarken zorunludur (#152), ama işaretlendiği sunucuda saklanmaz;
  okunduğunun kanıtı olarak gösterilemez. Aydınlatma açık rıza değildir, metinde de öyle sunulmaz.
- **Serbest metin.** İşlem notu ve cari adı kullanıcının yazdığı metindir; hesap silinince kalır. İçine kişisel veri
  yazılmışsa başvuruyla düzeltilir.
- **Üyenin rolü değiştirilemez.** Tek yönetici, var olan bir çalışanı yönetici yapamaz; yeni bir kişi davet etmesi gerekir.
- **Süresi dolmamış oturum.** Silinen kullanıcının erişim token'ı süresi dolana kadar imzaca geçerlidir; üyeliği
  kalmadığı için şirket verisine erişemez.
- **Commit hatası.** Supabase sildikten sonra transaction yazılamazsa hesap silinmiş, denetim kaydı yazılmamış olur.
- Sağlayıcıların günlük ve yedek süreleri doğrulanmadı.

Google Play, uygulama içi silmeye ek olarak uygulama dışından silme isteğinin yapılabildiği bir web adresi istiyor;
`/gizlilik` sayfasının 5. bölümü bunun için kullanılacak.
