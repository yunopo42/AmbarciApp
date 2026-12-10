import { splitBoldText, turnStatusLabel } from '@ambarci/api-client';
import type { ChatRow, SavedChatMessage } from '@ambarci/api-client';
import type { JSX } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Icon } from '@/components/icon';
import { Button } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';

import { OperationCard } from './operation-card';
import type { EditTarget } from './operation-card';

// Sohbet ekranının parçaları (yenileme maketi, #136; docs/tasarim.md "Sohbet (mobil)"): kullanıcının mesajı sağda
// primary balonda, asistanın cevabı balonsuz düz metin; ikisi de body-lg.

/** Kullanıcının mesajı: sağda, primary zemin, on-primary metin; sağ alt köşe kuyruk gibi sivri (4 px). */
export function UserBubble({ text }: { text: string }): JSX.Element {
  return (
    <View style={styles.userBubble} accessible accessibilityLabel={`Sen: ${text}`}>
      <AppText variant="bodyLg" tone="onPrimary" selectable>
        {text}
      </AppText>
    </View>
  );
}

/**
 * Asistanın cevabı: solda, balonsuz düz metin (maket). Kimin konuştuğu ekran okuyucuya "Asistan:" ile söylenir;
 * görünen ayrım balon ve hizadır.
 */
export function AssistantBubble({ text }: { text: string }): JSX.Element {
  return (
    <View style={styles.assistant} accessible accessibilityLabel={`Asistan: ${text}`}>
      {/* Kalın parçalar iç içe metinle: satır kaydırma ve seçme tek metin gibi çalışır. */}
      <AppText variant="bodyLg" selectable>
        {splitBoldText(text).map((segment, index) =>
          segment.bold ? (
            <AppText key={index} variant="bodyLgBold">
              {segment.text}
            </AppText>
          ) : (
            segment.text
          ),
        )}
      </AppText>
    </View>
  );
}

/** Cevap beklenirken durum satırı: "Ürün aranıyor…", "Cevap hazırlanıyor…". */
export function StatusLine({ label }: { label: string }): JSX.Element {
  return (
    <View style={styles.status} accessibilityLiveRegion="polite">
      <ActivityIndicator size="small" color={colors.primary} />
      <AppText tone="muted" style={styles.flex}>
        {label}
      </AppText>
    </View>
  );
}

/** Cevap alınamadı: Türkçe hata mesajı ve "Tekrar gönder" (aynı istemci kimliğiyle). */
export function FailureNote({ message, onRetry, disabled }: { message: string; onRetry: () => void; disabled: boolean }): JSX.Element {
  return (
    <View style={styles.failure} accessibilityRole="alert">
      <AppText tone="critical">{message}</AppText>
      <Button label="Tekrar gönder" variant="secondary" disabled={disabled} onPress={onRetry} />
    </View>
  );
}

/** Sohbetin bir satırı: kayıtlı mesaj ya da bu ekrandan gönderilen mesaj ve akan cevabı. */
export function ChatRowView({
  row,
  busy,
  onRetry,
  onReload,
  onEditOperation,
}: {
  row: ChatRow;
  busy: boolean;
  onRetry: (clientMessageId: string, text: string) => void;
  onReload: () => void;
  /** Kartın "Düzenle"si: düzeltme sohbetle yapılır, mesaj kutusuna odaklanılır. */
  onEditOperation: (target: EditTarget) => void;
}): JSX.Element {
  if (row.kind === 'message') {
    return (
      <SavedRow message={row.message} note={row.note} busy={busy} onRetry={onRetry} onReload={onReload} onEditOperation={onEditOperation} />
    );
  }
  const { turn } = row;
  const status = turnStatusLabel(turn);
  return (
    <View style={styles.row}>
      <UserBubble text={turn.text} />
      {turn.answer ? <AssistantBubble text={turn.answer} /> : null}
      {/* Kart, akışta operation_card gelince cevabın metninden önce görünür (#75). */}
      {turn.operations.map((operation) => (
        <OperationCard key={operation.operationId} operationId={operation.operationId} version={operation.version} onEdit={onEditOperation} />
      ))}
      {status ? <StatusLine label={status} /> : null}
      {turn.status === 'failed' && turn.error ? (
        <FailureNote message={turn.error.message} disabled={busy} onRetry={() => onRetry(turn.clientMessageId, turn.text)} />
      ) : null}
    </View>
  );
}

function SavedRow({
  message,
  note,
  busy,
  onRetry,
  onReload,
  onEditOperation,
}: {
  message: SavedChatMessage;
  note: 'failed' | 'in_progress' | null;
  busy: boolean;
  onRetry: (clientMessageId: string, text: string) => void;
  onReload: () => void;
  onEditOperation: (target: EditTarget) => void;
}): JSX.Element {
  // Turun kartları cevabın altında; cevapsız turda kullanıcının mesajının altında (#75).
  const cards = message.operationIds.map((operationId) => (
    <OperationCard key={operationId} operationId={operationId} onEdit={onEditOperation} />
  ));
  if (message.role === 'assistant') {
    return (
      <View style={styles.row}>
        <AssistantBubble text={message.text} />
        {cards}
      </View>
    );
  }
  const clientMessageId = message.clientMessageId;
  return (
    <View style={styles.row}>
      <UserBubble text={message.text} />
      {cards}
      {note === 'failed' && clientMessageId ? (
        <FailureNote message="Bu mesaja cevap alınamadı." disabled={busy} onRetry={() => onRetry(clientMessageId, message.text)} />
      ) : null}
      {note === 'in_progress' ? (
        <View style={styles.pending}>
          <StatusLine label="Cevap hâlâ hazırlanıyor." />
          <Button label="Yenile" variant="secondary" onPress={onReload} />
        </View>
      ) : null}
    </View>
  );
}

/** Yeni sohbet (docs/tasarim.md "Boş durum"): ne sorulabileceği ve asistanın stoğu kendisi değiştirmediği. */
export function EmptyChat(): JSX.Element {
  return (
    <View style={styles.empty}>
      <Icon name="message-square" size={32} color={colors.textSubtle} />
      <AppText variant="titleMd" style={styles.center}>
        Stoğu sor, asistan cevaplasın.
      </AppText>
      <AppText variant="bodyMd" tone="muted" style={styles.center}>
        Yazarak ya da mikrofona basıp konuşarak sorabilirsin. Örnek: &quot;Merkez depoda NYM 3x2,5 kablo kaç metre var?&quot;
      </AppText>
      <AppText variant="bodyMd" tone="muted" style={styles.center}>
        Giriş, çıkış, transfer, sayım ya da fire için asistan bir öneri hazırlar; stok yalnızca sen kartta
        &quot;Onayla&quot;ya basınca değişir.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.sm,
  },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    paddingVertical: spacing.sm + spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderBottomRightRadius: radius.sm,
    backgroundColor: colors.primary,
  },
  assistant: {
    alignSelf: 'stretch',
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  failure: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.criticalBorder,
    backgroundColor: colors.criticalSoft,
  },
  pending: {
    gap: spacing.sm,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  center: {
    textAlign: 'center',
  },
  flex: {
    flex: 1,
  },
});
