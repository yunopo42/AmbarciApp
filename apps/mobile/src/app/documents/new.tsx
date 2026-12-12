import { describeApiError, hasProblems, initialReview, reviewProblems, toDocumentOperation } from '@ambarci/api-client';
import type { ReviewProblems, ReviewState } from '@ambarci/api-client';
import type { DocumentReadResult } from '@ambarci/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import type { JSX } from 'react';
import { Image, ScrollView, StyleSheet } from 'react-native';

import { useApi } from '@/api/api-provider';
import { useWarehouses } from '@/api/use-warehouses';
import { OperationCard } from '@/chat/operation-card';
import { AppText } from '@/components/app-text';
import { OrganizationGate } from '@/components/organization-gate';
import { Button, Card, StateMessage } from '@/components/ui';
import { pickDocumentImage } from '@/documents/pick-image';
import type { ImageSource, PreparedImage } from '@/documents/pick-image';
import { ReviewForm } from '@/documents/review-form';
import { colors, radius, spacing } from '@/theme';

// İrsaliye okutma (#104): fotoğraf → okuma → inceleme → onay bekleyen giriş işlemi → kart. Okuma işlem açmaz; işlemi
// çalışan "İşlemi oluştur" ile açar ve stok yalnızca karttaki "Onayla" ile değişir (mimari değişmez 1, 2, 11).

type Step =
  | { kind: 'pick' }
  | { kind: 'reading'; image: PreparedImage }
  | { kind: 'review'; image: PreparedImage; result: DocumentReadResult }
  | { kind: 'created'; image: PreparedImage; result: DocumentReadResult; operationId: string };

const PICK_MESSAGES = {
  denied: 'Kamera izni verilmedi. Telefon ayarlarından Ambarcı için kamera iznini aç ya da galeriden seç.',
  'too-large': 'Fotoğraf küçültüldükten sonra bile çok büyük kaldı. Belgeyi daha yakından, tek sayfa olarak çek.',
} as const;

export default function NewDocumentScreen(): JSX.Element {
  return (
    <>
      <Stack.Screen options={{ title: 'İrsaliye' }} />
      <OrganizationGate>{() => <DocumentFlow />}</OrganizationGate>
    </>
  );
}

function DocumentFlow(): JSX.Element {
  const router = useRouter();
  const { $api } = useApi();
  const queryClient = useQueryClient();
  const warehouses = useWarehouses();
  const read = $api.useMutation('post', '/v1/documents/read');
  const create = $api.useMutation('post', '/v1/documents/operations');
  const cancel = $api.useMutation('post', '/v1/operations/{operationId}/cancel');

  const [step, setStep] = useState<Step>({ kind: 'pick' });
  const [review, setReview] = useState<ReviewState | null>(null);
  const [problems, setProblems] = useState<ReviewProblems | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);

  async function start(source: ImageSource): Promise<void> {
    setError(null);
    setPreparing(true);
    let picked: Awaited<ReturnType<typeof pickDocumentImage>>;
    try {
      picked = await pickDocumentImage(source);
    } catch {
      setError('Fotoğraf hazırlanamadı. Tekrar dene.');
      return;
    } finally {
      setPreparing(false);
    }
    if (picked.kind === 'canceled') {
      return;
    }
    if (picked.kind !== 'picked') {
      setError(PICK_MESSAGES[picked.kind]);
      return;
    }
    const { image } = picked;
    setStep({ kind: 'reading', image });
    try {
      const result = await read.mutateAsync({ body: { image: { mediaType: 'image/jpeg', data: image.base64 } } });
      setReview(initialReview(result, warehouses.permitted.map((warehouse) => warehouse.id)));
      setProblems(null);
      setStep({ kind: 'review', image, result });
    } catch (reason) {
      setError(describeApiError(reason).message);
      setStep({ kind: 'pick' });
    }
  }

  async function submit(current: Extract<Step, { kind: 'review' }>): Promise<void> {
    if (!review) {
      return;
    }
    const found = reviewProblems(review);
    setProblems(found);
    setError(null);
    if (hasProblems(found)) {
      return;
    }
    try {
      const operation = await create.mutateAsync({ body: toDocumentOperation(current.result.readId, review) });
      await queryClient.invalidateQueries({ queryKey: ['get', '/v1/operations'] });
      setStep({ kind: 'created', image: current.image, result: current.result, operationId: operation.id });
    } catch (reason) {
      setError(describeApiError(reason).message);
    }
  }

  /** Karttaki "Düzenle": onay bekleyen işlem iptal edilir (stok değişmez) ve inceleme aynı seçimlerle açılır. */
  async function backToReview(current: Extract<Step, { kind: 'created' }>): Promise<void> {
    setError(null);
    try {
      await cancel.mutateAsync({ params: { path: { operationId: current.operationId } } });
      await queryClient.invalidateQueries({ queryKey: ['get', '/v1/operations'] });
      setStep({ kind: 'review', image: current.image, result: current.result });
    } catch (reason) {
      setError(describeApiError(reason).message);
    }
  }

  function restart(): void {
    setStep({ kind: 'pick' });
    setReview(null);
    setProblems(null);
    setError(null);
  }

  if (step.kind === 'reading') {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Image source={{ uri: step.image.uri }} style={styles.image} resizeMode="contain" accessibilityLabel="İrsaliyenin fotoğrafı" />
        <StateMessage loading message="İrsaliye okunuyor… Bu 10–30 saniye sürebilir." />
      </ScrollView>
    );
  }

  if (step.kind === 'review' && review) {
    return (
      <ReviewForm
        image={step.image}
        result={step.result}
        state={review}
        onChange={setReview}
        warehouses={warehouses.permitted}
        problems={problems}
        busy={create.isPending}
        submitError={error}
        onSubmit={() => void submit(step)}
        onRetake={restart}
      />
    );
  }

  if (step.kind === 'created') {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <AppText>İşlem açıldı. Kalemleri kontrol edip onaylayınca stok değişir.</AppText>
        <OperationCard
          operationId={step.operationId}
          onEdit={() => void backToReview(step)}
          editHint="İşlemi iptal eder ve incelemeye döner; stok değişmez"
        />
        {error ? (
          <AppText tone="critical" accessibilityRole="alert">
            {error}
          </AppText>
        ) : null}
        <Button label="Yeni irsaliye" variant="secondary" onPress={restart} />
        <Button label="Sohbete dön" variant="secondary" onPress={() => router.back()} />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card style={styles.gap}>
        <AppText variant="titleMd">İrsaliyeden giriş</AppText>
        <AppText>
          İrsaliyenin fotoğrafını çek. Kalemler okunur, katalogdaki ürünlerle eşleştirmeni ister. Kontrol ettikten sonra onay
          bekleyen bir giriş işlemi açılır; stok ancak onaylayınca değişir.
        </AppText>
        <AppText tone="muted">
          Belgeyi düz bir yüzeye koy, tek sayfa olarak ve yazılar okunacak kadar yakından çek. Fotoğraf okunduktan sonra
          sunucuda saklanmaz.
        </AppText>
      </Card>
      {error ? (
        <AppText tone="critical" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
      <Button label={preparing ? 'Fotoğraf hazırlanıyor…' : 'Fotoğraf çek'} disabled={preparing} onPress={() => void start('camera')} />
      <Button label="Galeriden seç" variant="secondary" disabled={preparing} onPress={() => void start('library')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.md,
    gap: spacing.md,
  },
  gap: {
    gap: spacing.sm,
  },
  image: {
    height: 240,
    borderRadius: radius.md,
    backgroundColor: colors.divider,
  },
});
