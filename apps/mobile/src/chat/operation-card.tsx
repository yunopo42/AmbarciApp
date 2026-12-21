import { approvalDeadline, cardActionFailure, confirmKeyFor, describeApiError, operationCardView, randomUuid } from '@ambarci/api-client';
import type { CardConfirmKey, CardLine, CardStockChange, CardTone } from '@ambarci/api-client';
import type { OperationType } from '@ambarci/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { JSX } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useApi } from '@/api/api-provider';
import { AppText } from '@/components/app-text';
import type { TextTone } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { OPERATION_ICONS } from '@/components/operation-icons';
import { Button, Card, TextButton } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';

// Sohbetteki işlem kartı (#76, yenileme maketi #136; docs/tasarim.md "İşlem kartı (sohbet)"). Asistan öneriyi
// hazırlar; kart işlemin güncel hâlini önizleme ucundan okur ve "Onayla" doğrudan onay ucuna gider: onay asistandan
// geçmez (mimari değişmez 2). Ne gösterileceği ve hangi düğmenin açık olduğu web kartıyla ortak
// (packages/api-client/src/operation-card.ts). İrsaliye (#104) ve İşlemler (#140) ekranları da aynı kartı kullanır: onay
// kodu mobilde tek yerdedir.

const PREVIEW_PATH = '/v1/operations/{operationId}/preview';

/** Rozetin renkleri (docs/tasarim.md durum renkleri). Mobilde büyük harf metnin kendisinde yazılır. */
const BADGE: Record<CardTone, { background: string; border: string; text: TextTone }> = {
  pending: { background: colors.pendingSoft, border: colors.pendingBorder, text: 'pending' },
  applied: { background: colors.appliedSoft, border: colors.appliedBorder, text: 'applied' },
  muted: { background: colors.divider, border: colors.border, text: 'muted' },
};

/** "Düzenle"ye basılan öneri: sohbet ekranı mesaj kutusunun üstünde neyin düzenlendiğini gösterir. */
export interface EditTarget {
  /** "Stok girişi önerisi". */
  title: string;
  /** "Topraklı priz, 24 koli"; birden fazla kalemde "ve 2 kalem daha". */
  summary: string;
  /** Giriş ve çıkışta cari (tedarikçi, müşteri) değiştirilebilir; transfer, sayım ve firede cari yok. */
  hasParty: boolean;
}

export function OperationCard({
  operationId,
  version,
  onEdit,
  editHint = 'Mesaj kutusunun üstünde neyi değiştireceğin sorulur',
  meta,
  onActed,
}: {
  operationId: string;
  /** Akışta ya da geçmişte bildirilen sürüm; öneri sohbette düzenlenince artar ve kart yeniden okunur. */
  version?: number;
  /** Verilmezse "Düzenle" yok, yerinde "İptal et" durur: İşlemler ekranında düzeltmenin yazılacağı sohbet yok. */
  onEdit?: (target: EditTarget) => void;
  /** "Düzenle"nin erişilebilirlik ipucu: sohbette düzeltme sohbete yazılır, irsaliyede incelemeye dönülür (#104). */
  editHint?: string;
  /** İşlemler listesinde (#140): "Sen · Sohbet · 12 dk önce". Verilince önerinin kalan onay süresi de yazılır. */
  meta?: string;
  /**
   * İşlemin durumu değişti ya da değiştiği öğrenildi (listeler yenilenmeden hemen önce çağrılır): onay bekleyenler
   * listesi kartı yerinde tutar. "Geri al" ise açılan ters kaydın kimliğiyle, öteki işlerde null ile.
   */
  onActed?: (reversalId: string | null) => void;
}): JSX.Element {
  const { $api } = useApi();
  const queryClient = useQueryClient();
  const init = useMemo(() => ({ params: { path: { operationId } } }), [operationId]);
  const query = $api.useQuery('get', PREVIEW_PATH, init);
  const confirm = $api.useMutation('post', '/v1/operations/{operationId}/confirm');
  const cancel = $api.useMutation('post', '/v1/operations/{operationId}/cancel');
  // Geri al (#78): stoğu değiştirmez, onay bekleyen bir ters kayıt açar; ters kayıt bu kartın altında kendi kartıyla
  // onaylanır ya da iptal edilir.
  const reverse = $api.useMutation('post', '/v1/operations/{operationId}/reverse');
  // Onay anahtarı: bu sürümün ilk onay denemesinde üretilir, aynı sürümün sonraki denemeleri (çift dokunma, ağ
  // hatasından sonra tekrar) aynı anahtarı kullanır; sürüm değişince yenisi. Ref: aynı anda iki dokunuşta da aynı anahtar.
  const confirmKey = useRef<CardConfirmKey | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const busy = confirm.isPending || cancel.isPending || reverse.isPending;
  const previewKey = useMemo(() => $api.queryOptions('get', PREVIEW_PATH, init).queryKey, [$api, init]);

  // Öneri sohbette düzenlendi (akışta yeni sürüm geldi): kart güncel hâli okur.
  const shownVersion = query.data?.version;
  useEffect(() => {
    if (version !== undefined && shownVersion !== undefined && version > shownVersion) {
      void queryClient.invalidateQueries({ queryKey: previewKey });
    }
  }, [version, shownVersion, previewKey, queryClient]);

  // Son onay anı geçince kart kendiliğinden "Süresi doldu" olsun diye saati yarım dakikada bir yeniler.
  const expiresAt = query.data?.expiresAt ?? null;
  useEffect(() => {
    if (!expiresAt) {
      return undefined;
    }
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  async function refresh(): Promise<void> {
    await Promise.all([
      // Bütün kartların önizlemesi: ters kayıt onaylanınca altında durduğu işlemin kartı da "Geri alındı" olur.
      queryClient.invalidateQueries({ queryKey: ['get', PREVIEW_PATH] }),
      // Stok listesi, ürün detayı ve hareketler bir sonraki açılışta sunucudan yeniden okunur.
      queryClient.invalidateQueries({ queryKey: ['get', '/v1/warehouses/{warehouseId}/stock'] }),
      queryClient.invalidateQueries({ queryKey: ['get', '/v1/products/{productId}/stock'] }),
      queryClient.invalidateQueries({ queryKey: ['get', '/v1/products/{productId}/movements'] }),
      // İşlemler ekranının listeleri ve sekmedeki bekleyen sayısı.
      queryClient.invalidateQueries({ queryKey: ['get', '/v1/operations'] }),
    ]);
  }

  /** `run`: "Geri al"da açılan ters kaydın kimliğini, öteki işlerde null döner. */
  async function act(run: () => Promise<string | null>): Promise<void> {
    setActionError(null);
    try {
      const reversalId = await run();
      onActed?.(reversalId);
      await refresh();
    } catch (reason) {
      const failure = cardActionFailure(describeApiError(reason));
      setActionError(failure.message);
      if (failure.refresh) {
        onActed?.(null);
        await refresh();
      }
    }
  }

  if (query.isPending) {
    return (
      <Card style={styles.card}>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <AppText tone="muted">Öneri yükleniyor…</AppText>
        </View>
      </Card>
    );
  }
  if (query.isError) {
    return (
      <Card style={styles.card}>
        <AppText tone="critical">{describeApiError(query.error).message}</AppText>
        <Button label="Tekrar dene" variant="secondary" onPress={() => void query.refetch()} />
      </Card>
    );
  }

  const preview = query.data;
  const view = operationCardView(preview, now);
  const badge = BADGE[view.status.tone];
  // Bütün kalemler aynı depodaysa depo kartta bir kez yazılır; değilse her kalemin altında.
  const warehouses = new Set(view.lines.map((line) => line.warehouse));
  const sharedWarehouse = warehouses.size === 1 ? (view.lines[0]?.warehouse ?? null) : null;
  const deadline = meta === undefined ? null : approvalDeadline(view.expiresAt, now).label;
  const cancelOperation = (): void =>
    void act(async () => {
      await cancel.mutateAsync({ params: { path: { operationId } } });
      return null;
    });

  const card = (
    <Card style={styles.card} accessibilityLabel={`${view.title}, ${view.status.label}`}>
      <View style={styles.header}>
        <View style={styles.typeIcon}>
          <Icon name={OPERATION_ICONS[preview.type]} size={18} color={colors.primary} />
        </View>
        <View style={styles.flex}>
          <AppText variant="bodyLgBold">{view.title}</AppText>
          {meta ? (
            <AppText variant="labelMd" tone="muted">
              {meta}
            </AppText>
          ) : null}
        </View>
        <View style={[styles.badge, { backgroundColor: badge.background, borderColor: badge.border }]}>
          <AppText variant="labelSm" tone={badge.text}>
            {view.status.label.toLocaleUpperCase('tr-TR')}
          </AppText>
        </View>
      </View>

      <View style={styles.lines}>
        {view.lines.map((line, index) => (
          <LineDetails key={line.lineNo} line={line} first={index === 0} showWarehouse={sharedWarehouse === null} />
        ))}
      </View>

      {sharedWarehouse || view.party || view.note ? (
        <View style={styles.fields}>
          {sharedWarehouse ? <Field label="Depo" value={sharedWarehouse} /> : null}
          {view.party ? <Field label="Cari" value={view.party} /> : null}
          {view.note ? <Field label="Not" value={view.note} /> : null}
        </View>
      ) : null}

      {deadline ? (
        <View style={styles.deadline}>
          <Icon name="clock" size={16} color={colors.pending} />
          <AppText variant="labelMd" tone="pending" tabular>
            {`Onay için ${deadline}`}
          </AppText>
        </View>
      ) : null}

      {/* Maketteki sıra: solda yazısı kadar geniş "Düzenle" (İşlemler'de "İptal et"), sağda kalan genişliği dolduran
          "Onayla". Oranla (1:2) bölününce dar telefonda "Düzenle" iki satıra kırılıyordu (#160). Yan yana sığmazlarsa
          (büyük yazı ayarı) "Onayla" alt satıra iner. Stok yetmezse "Onayla" yok; soldaki düğme satırı doldurur. */}
      {view.canConfirm || (onEdit ? view.canEdit : view.canCancel) ? (
        <View style={styles.actionRow}>
          {view.canCancel && !onEdit ? (
            <View style={view.canConfirm ? undefined : styles.fill}>
              <Button
                label={cancel.isPending ? 'İptal ediliyor…' : 'İptal et'}
                variant="secondary"
                disabled={busy}
                accessibilityHint="İşlemi iptal eder; stok değişmez"
                onPress={cancelOperation}
              />
            </View>
          ) : null}
          {view.canEdit && onEdit ? (
            <View style={view.canConfirm ? undefined : styles.fill}>
              <Button
                label="Düzenle"
                icon="pencil"
                variant="secondary"
                disabled={busy}
                accessibilityHint={editHint}
                onPress={() => onEdit(editTargetOf(view.title, view.lines, preview.type))}
              />
            </View>
          ) : null}
          {view.canConfirm ? (
            <View style={styles.fill}>
              <Button
                label={confirm.isPending ? 'Onaylanıyor…' : 'Onayla'}
                // Uzayan yazı ikonla birlikte satıra sığmayıp düğmeyi alt satıra atmasın.
                icon={confirm.isPending ? undefined : 'check'}
                disabled={busy}
                accessibilityHint="Stoğu bu öneriye göre değiştirir"
                onPress={() => {
                  confirmKey.current = confirmKeyFor(confirmKey.current, preview.version, randomUuid);
                  const key = confirmKey.current.key;
                  void act(async () => {
                    await confirm.mutateAsync({
                      params: { path: { operationId }, header: { 'Idempotency-Key': key } },
                      body: { version: preview.version },
                    });
                    return null;
                  });
                }}
              />
            </View>
          ) : null}
        </View>
      ) : null}
      {/* Makette yok; öneriyi sohbete yazmadan bırakmanın yolu olduğu için kartta kalır (docs/tasarim.md). */}
      {view.canCancel && onEdit ? (
        <TextButton
          label={cancel.isPending ? 'İptal ediliyor…' : 'Öneriyi iptal et'}
          tone="critical"
          disabled={busy}
          accessibilityHint="Öneriyi iptal eder; stok değişmez"
          onPress={cancelOperation}
        />
      ) : null}

      {preview.status === 'APPLIED' ? (
        <View style={styles.appliedRow}>
          <View style={styles.appliedNote}>
            <Icon name="circle-check" size={18} color={colors.applied} />
            <AppText variant="bodyMdMedium" tone="applied">
              Stoğa işlendi
            </AppText>
          </View>
          {view.canReverse ? (
            <TextButton
              label={reverse.isPending ? 'Ters kayıt açılıyor…' : 'Geri al'}
              icon="undo-2"
              disabled={busy}
              accessibilityHint="Onay bekleyen bir ters kayıt açar; stok, ters kaydı onaylayınca eski hâline döner"
              onPress={() => void act(async () => (await reverse.mutateAsync({ params: { path: { operationId } } })).id)}
            />
          ) : null}
        </View>
      ) : null}

      {actionError ? (
        <AppText tone="critical" accessibilityRole="alert">
          {actionError}
        </AppText>
      ) : null}
      {view.footnote ? (
        <AppText variant="labelMd" tone="muted" style={styles.footnote}>
          {view.footnote}
        </AppText>
      ) : null}
    </Card>
  );

  // İşlemin ters kaydı kendi kartıyla, hemen altında: onay ve iptal oradan yapılır; sohbetle düzenlenmez.
  return view.reversalId ? (
    <>
      {card}
      <OperationCard operationId={view.reversalId} onEdit={onEdit} />
    </>
  ) : (
    card
  );
}

function editTargetOf(title: string, lines: CardLine[], type: OperationType): EditTarget {
  const [first] = lines;
  const more = lines.length > 1 ? ` ve ${lines.length - 1} kalem daha` : '';
  return {
    title,
    summary: first ? `${first.product}, ${first.enteredQuantity}${more}` : '',
    hasParty: type === 'STOCK_IN' || type === 'STOCK_OUT',
  };
}

/**
 * Kalem kutusu (maket): üst satırda ürün ve girilen miktar, altında ana birim karşılığı ve stoğun önceki → sonraki
 * hâli. Kalemler farklı depodaysa depo da alt satırda.
 */
function LineDetails({ line, first, showWarehouse }: { line: CardLine; first: boolean; showWarehouse: boolean }): JSX.Element {
  const details = [line.baseQuantity, showWarehouse ? line.warehouse : null].filter((part) => part !== null).join(' · ');
  return (
    <View style={[styles.line, first ? null : styles.lineSeparated]}>
      <View style={styles.lineRow}>
        <AppText variant="bodyLgBold" style={styles.flex} selectable>
          {line.product}
        </AppText>
        <AppText variant="bodyLgBold" tabular selectable>
          {line.quantityLabel === 'Miktar' ? line.enteredQuantity : `${line.quantityLabel}: ${line.enteredQuantity}`}
        </AppText>
      </View>
      {details || line.stockChange ? (
        <View style={styles.lineRow}>
          <AppText variant="bodyMd" tone="muted" style={styles.flex}>
            {details}
          </AppText>
          {line.stockChange ? <StockChange label="Stok" change={line.stockChange} /> : null}
        </View>
      ) : null}
      {line.targetStockChange ? (
        <View style={styles.lineRowEnd}>
          <StockChange label="Hedef depo" change={line.targetStockChange} />
        </View>
      ) : null}
      {line.shortage ? (
        <AppText tone="critical" style={styles.shortage}>
          {line.shortage}
        </AppText>
      ) : null}
    </View>
  );
}

/** "Stok 120 adet → 600 adet": sonraki değer koyu, sayılar hizalı. */
function StockChange({ label, change }: { label: string; change: CardStockChange }): JSX.Element {
  return (
    <AppText variant="bodyMd" tone="muted" tabular>
      {`${label} ${change.before} → `}
      <AppText variant="bodyMdMedium" tabular>
        {change.after}
      </AppText>
    </AppText>
  );
}

function Field({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <View style={styles.field}>
      <AppText variant="bodyMd" tone="muted" style={styles.fieldLabel}>
        {label}
      </AppText>
      <AppText variant="bodyMdMedium" style={styles.flex} selectable>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm + spacing.xs,
  },
  loading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  // Tür ikonu: 32 px primary-soft kutu (web onay kuyruğundaki tür ikonu gibi).
  typeIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deadline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  badge: {
    borderWidth: 1,
    borderRadius: radius.full,
    paddingVertical: spacing.xs,
    paddingHorizontal: 10,
  },
  lines: {
    padding: spacing.sm + spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.canvas,
  },
  line: {
    gap: spacing.xs,
  },
  lineSeparated: {
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  lineRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: spacing.sm,
  },
  lineRowEnd: {
    alignItems: 'flex-end',
  },
  fields: {
    gap: spacing.sm,
  },
  field: {
    flexDirection: 'row',
    gap: spacing.sm + spacing.xs,
  },
  fieldLabel: {
    width: 64,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  fill: {
    flexGrow: 1,
  },
  appliedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  appliedNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  shortage: {
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.criticalSoft,
  },
  flex: {
    flex: 1,
  },
  footnote: {
    textAlign: 'center',
  },
});
