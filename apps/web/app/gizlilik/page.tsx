import type { Metadata } from 'next';
import Link from 'next/link';
import type { JSX, ReactNode } from 'react';

import { Brand } from '@/components/brand';
import { PageHeader } from '@/components/page-header';
import { Card, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PRIVACY_EMAIL, PRIVACY_UPDATED_AT } from '@/lib/privacy';

export const metadata: Metadata = {
  title: 'Gizlilik ve KVKK aydınlatma metni · Ambarcı',
  description: 'Ambarcı hangi kişisel verileri, neden ve ne kadar süre işler; hesabını nasıl silersin.',
};

// Aydınlatma metni ve gizlilik politikası (#107). Giriş yapmış ve yapmamış herkese açıktır (proxy.ts). Metindeki her
// teknik iddianın dayanağı docs/kvkk.md'dedir; kodda veri akışı değişirse önce bu sayfa ve o belge güncellenir.

const PROCESSED: { data: string; purpose: string; basis: string; retention: string }[] = [
  {
    data: 'E-posta adresi ve şifrenin özeti',
    purpose: 'Hesap açma, giriş, yöneticinin üyeleri tanıması',
    basis: 'Sözleşmenin kurulması ve ifası (m. 5/2-c)',
    retention: 'Hesap silinene kadar',
  },
  {
    data: 'Şirket üyeliği, rol ve depo yetkileri',
    purpose: 'Kimin hangi şirkette ne yapabileceğini belirleme',
    basis: 'Sözleşmenin ifası (m. 5/2-c)',
    retention: 'Hesap silinene kadar',
  },
  {
    data: 'Stok işlemleri ve denetim kaydı (kim, ne zaman, ne yaptı)',
    purpose: 'Stok takibi, hatalı işlemin bulunması',
    basis: 'Meşru menfaat (m. 5/2-f)',
    retention: 'Şirketin kaydı sürdükçe; hesabını silersen kişi bağlantısı boşalır, kayıt kalır',
  },
  {
    data: 'Cari adı ve vergi ya da T.C. kimlik numarası (şirketin girdiği)',
    purpose: 'Tedarikçi ve müşteri takibi',
    basis: 'Şirketin kendi hukuki sebebi; Ambarcı şirket adına işler',
    retention: 'Şirketin kaydı sürdükçe',
  },
  {
    data: 'Sohbet mesajların',
    purpose: 'Asistanın cevap vermesi, sohbet geçmişi',
    basis: 'Sözleşmenin ifası (m. 5/2-c)',
    retention: 'Hesap silinene kadar',
  },
  {
    data: 'İrsaliye fotoğrafı',
    purpose: 'Kalemlerin okunması',
    basis: 'Sözleşmenin ifası (m. 5/2-c)',
    retention: 'Ambarcı saklamaz; okuma bitince sunucuda kalmaz',
  },
  {
    data: 'Asistanın kullanım kaydı (model, süre, maliyet; mesaj metni yok)',
    purpose: 'Maliyet ve kalite takibi',
    basis: 'Meşru menfaat (m. 5/2-f)',
    retention: 'Hesabını silersen kişi bağlantısı boşalır, kayıt kalır',
  },
  {
    data: 'Bildirim token’ı (telefonun bildirim adresi)',
    purpose: 'Kritik stok ve onay hatırlatması bildirimleri',
    basis: 'Meşru menfaat (m. 5/2-f); bildirim izni telefonda verilir ve geri alınır',
    retention: 'Çıkışta ya da hesap silinince silinir',
  },
];

const RECIPIENTS: { name: string; place: string; data: string }[] = [
  { name: 'Supabase', place: 'İrlanda (AB)', data: 'Hesap bilgisi ve veritabanının tamamı' },
  { name: 'Render', place: 'Almanya (AB)', data: 'API sunucusu: istekler buradan geçer' },
  { name: 'Vercel', place: 'ABD merkezli', data: 'Web paneli' },
  {
    name: 'Anthropic (Claude)',
    place: 'ABD merkezli',
    data: 'Sohbet mesajların, cevap için gereken ürün, depo, stok, işlem ve cari adları, irsaliye fotoğrafı',
  },
  { name: 'Expo', place: 'ABD merkezli', data: 'Bildirim token’ı ve bildirimin metni' },
  { name: 'Google (Firebase Cloud Messaging)', place: 'ABD merkezli', data: 'Bildirimin Android telefona iletilmesi' },
];

function Section({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <Card className="p-6">
      <CardTitle>{title}</CardTitle>
      <div className="flex flex-col gap-3 text-body-lg text-text">{children}</div>
    </Card>
  );
}

function List({ items }: { items: ReactNode[] }): JSX.Element {
  return (
    <ul className="flex list-disc flex-col gap-1 pl-6">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

export default function PrivacyPage(): JSX.Element {
  const mail = (
    <a href={`mailto:${PRIVACY_EMAIL}`} className="text-body-md-medium text-primary-action underline">
      {PRIVACY_EMAIL}
    </a>
  );
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-3xl items-center px-4 py-3">
          <Link href="/" className="rounded-md focus-visible:outline-2 focus-visible:outline-primary-action">
            <Brand />
          </Link>
        </div>
      </header>
      {/* Okunan bir metin: satır boyu 768 px ile sınırlı, tablolar dar ekranda kendi kutusunda kayar. */}
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
        <PageHeader title="Gizlilik ve KVKK aydınlatma metni" description={`Son güncelleme: ${PRIVACY_UPDATED_AT}`} />

        <p className="text-body-md text-text-muted">
          Ambarcı bir üniversite bitirme projesidir. Bu metin hukuki danışmanlık değildir ve bir hukukçu tarafından incelenmemiştir.
        </p>

        <Section title="1. Veri sorumlusu">
          <p>
            Hesabına ait veriler için veri sorumlusu, Ambarcı’yı bitirme projesi olarak geliştiren Yunus Emre Atmaz’dır. Başvuru adresi:{' '}
            {mail}
          </p>
          <p>Şirketlerin girdiği stok ve cari kayıtlarında veri sorumlusu o şirkettir; Ambarcı bu kayıtları şirket adına işler.</p>
        </Section>

        <Section title="2. İşlenen veriler, amaçlar, hukuki sebepler ve süreler">
          <p>
            Veriler mobil uygulama ve web paneli üzerinden, sen ya da şirketinin yöneticisi girdikçe elektronik ortamda toplanır. Hukuki
            sebepler 6698 sayılı Kanun’un maddeleridir.
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Veri</TableHead>
                <TableHead>Amaç</TableHead>
                <TableHead>Hukuki sebep</TableHead>
                <TableHead>Saklama</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {PROCESSED.map((row) => (
                <TableRow key={row.data}>
                  <TableCell className="whitespace-normal">{row.data}</TableCell>
                  <TableCell className="whitespace-normal">{row.purpose}</TableCell>
                  <TableCell className="whitespace-normal">{row.basis}</TableCell>
                  <TableCell className="whitespace-normal">{row.retention}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p>
            Ambarcı reklam ya da izleme aracı kullanmaz. Web paneli yalnızca oturum için gereken çerezleri ve ekran tercihlerini tarayıcında
            tutar.
          </p>
        </Section>

        <Section title="3. Asistan, irsaliye ve ses">
          <List
            items={[
              'Asistana yazdıkların ve cevap için gereken stok bilgileri Anthropic’in Claude modeline gönderilir. E-postan ve kullanıcı kimliğin gönderilmez; mesajına yazdığın her şey gönderilir.',
              'İrsaliye fotoğrafı telefonda küçültülüp Claude’a gönderilir. Ambarcı fotoğrafı saklamaz. Fotoğraftaki ad, adres ve vergi numarası gibi bilgiler de modele gider.',
              'Anthropic, API’ye gelen girdileri ve cevapları en geç 30 gün içinde sildiğini açıklar; kullanım kurallarına aykırılık şüphesinde bu süre uzayabilir.',
              '“Konuş” düğmesi telefonunun ses tanıma servisini kullanır. Ses kaydın Ambarcı’ya gelmez ve saklanmaz; ama bu servis (çoğu Android telefonda Google) sesi metne çevirmek için kendi sunucusuna gönderebilir.',
              'Asistan stok değiştiremez. Stok yalnızca sen kartta onaylayınca değişir.',
            ]}
          />
        </Section>

        <Section title="4. Aktarım ve yurt dışı">
          <p>
            Uygulama aşağıdaki hizmet sağlayıcılarla çalışır. Hepsi yurt dışındadır; hizmeti kullandığında veriler yurt dışına aktarılır.
            Veriler başka kimseye satılmaz ya da reklam için verilmez.
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sağlayıcı</TableHead>
                <TableHead>Yer</TableHead>
                <TableHead>Aktarılan veri</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {RECIPIENTS.map((row) => (
                <TableRow key={row.name}>
                  <TableCell className="whitespace-normal">{row.name}</TableCell>
                  <TableCell className="whitespace-normal">{row.place}</TableCell>
                  <TableCell className="whitespace-normal">{row.data}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p>Sağlayıcıların günlük ve yedek kayıtları kendi koşullarına tabidir.</p>
        </Section>

        <Section title="5. Hesabını silme">
          <p>
            Mobil uygulamada <strong>Hesap → Hesabımı sil</strong> yolunu izle. Uygulamaya ulaşamıyorsan hesabının e-posta adresinden {mail}{' '}
            adresine yazarak silinmesini isteyebilirsin. Silme kalıcıdır.
          </p>
          <List
            items={[
              <>
                <strong>Silinir:</strong> hesabın, şirket üyeliklerin, depo yetkilerin, sohbetlerin ve mesajların, bildirim token’ların.
              </>,
              <>
                <strong>Kalır, adın bağlantısı boşalır:</strong> yaptığın stok işlemleri, denetim kayıtları, davetler ve asistanın kullanım
                kaydı. Şirketin stoğu bu kayıtlara dayandığı için silinmez.
              </>,
              'Başka üyesi olan bir şirketin tek yöneticisiysen önce ikinci bir yönetici davet etmen gerekir.',
              'Şirketin tek üyesiysen hesabın silinir, şirketin ve stok kayıtları kalır. Onların da silinmesini istersen başvuru adresine yaz.',
            ]}
          />
        </Section>

        <Section title="6. Hakların (KVKK m. 11)">
          <p>Başvuru adresine yazarak şunları isteyebilirsin:</p>
          <List
            items={[
              'Kişisel verinin işlenip işlenmediğini öğrenme, işlenmişse bilgi isteme',
              'İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme',
              'Yurt içinde ya da yurt dışında aktarıldığı kişileri bilme',
              'Eksik ya da yanlış işlenmişse düzeltilmesini isteme',
              'Kanundaki şartlarla silinmesini ya da yok edilmesini isteme',
              'Düzeltme ve silmenin, verinin aktarıldığı kişilere bildirilmesini isteme',
              'Yalnızca otomatik sistemlerle yapılan analizle aleyhine çıkan sonuca itiraz etme',
              'Kanuna aykırı işleme nedeniyle zarara uğrarsan zararının giderilmesini isteme',
            ]}
          />
          <p>
            Başvurun en geç 30 gün içinde, kural olarak ücretsiz cevaplanır. Cevabı yetersiz bulursan Kişisel Verileri Koruma Kurulu’na
            şikâyette bulunabilirsin.
          </p>
        </Section>
      </main>
    </div>
  );
}
