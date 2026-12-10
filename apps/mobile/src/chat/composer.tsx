import { MESSAGE_TEXT_MAX_LENGTH } from '@ambarci/shared';
import { useState } from 'react';
import type { JSX, Ref } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconButton } from '@/components/ui';
import { colors, spacing, touchTarget, typography } from '@/theme';

import type { SpeechInput } from './use-speech-input';

/** Tek satırda yazı, mikrofonla aynı 48 px yükseklikte ve ortada; kutu en fazla beş satır uzar. */
const LINE_HEIGHT = typography.bodyLg.lineHeight;

/**
 * Mesaj kutusu (yenileme maketi, #136): solda irsaliye okutma (kamera), ortada yuvarlak yazı alanı ve içinde mikrofon,
 * sağda "Gönder". Sesle tanınan metin kutuya yazılır; kullanıcı düzeltip "Gönder"e basar, mesaj kendiliğinden gitmez.
 * Dinlerken mikrofonun yerinde "Dinlemeyi bitir" durur.
 */
export function Composer({
  value,
  onChangeText,
  onSend,
  onScanDocument,
  notice = null,
  busy,
  speech,
  inputRef,
  placeholder = 'Yaz ya da konuş…',
}: {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  /** İrsaliye ekranını açar (#104). */
  onScanDocument: () => void;
  /** Barkodla eklenemeyen ürün gibi kutuyla ilgili uyarı; yoksa null. */
  notice?: string | null;
  /** Önceki mesajın cevabı sürüyor: gönderilemez, ama yazılabilir ve konuşulabilir. */
  busy: boolean;
  speech: SpeechInput;
  /** İşlem kartının "Düzenle"si kutuya odaklanır (#76). */
  inputRef?: Ref<TextInput>;
  placeholder?: string;
}): JSX.Element {
  const hasText = value.trim().length > 0;
  const [focused, setFocused] = useState(false);

  // Ses uyarısı ("Ses algılanmadı" gibi) yalnızca son ses denemesiyle ilgilidir. Kullanıcı yazmaya başlayınca ya da
  // mesajı gönderince kaldırılır; 4. hafta kapı denemesinde sonraki mesajlar gönderildiği hâlde ekranda kalıyordu.
  const changeText = (text: string): void => {
    if (speech.error) {
      speech.clearError();
    }
    onChangeText(text);
  };
  const send = (): void => {
    speech.clearError();
    onSend();
  };

  // Ses uyarısı önce gelir: kullanıcının son yaptığı iş odur.
  const warning = speech.error ?? notice;

  return (
    // Telefonun alt güvenli alanını sekme çubuğu karşılar (#134); kutu sekme çubuğunun hemen üstünde durur.
    <View style={styles.container}>
      {warning ? (
        <AppText variant="labelMd" tone="critical" accessibilityRole="alert">
          {warning}
        </AppText>
      ) : null}
      {speech.listening ? (
        <AppText variant="labelMd" tone="primary" accessibilityLiveRegion="polite">
          Dinleniyor… Konuşman bitince metin kutuya yazılır.
        </AppText>
      ) : null}
      <View style={styles.row}>
        <IconButton
          icon="camera"
          label="İrsaliye okut"
          accessibilityHint="İrsaliyenin fotoğrafını çekip kalemlerini okutacağın ekranı açar"
          disabled={speech.listening}
          onPress={onScanDocument}
        />
        <View style={[styles.field, focused ? styles.fieldFocused : null]}>
          <TextInput
            ref={inputRef}
            value={value}
            onChangeText={changeText}
            placeholder={placeholder}
            placeholderTextColor={colors.textSubtle}
            accessibilityLabel="Mesaj"
            multiline
            maxLength={MESSAGE_TEXT_MAX_LENGTH}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={styles.input}
          />
          {speech.listening ? (
            <IconButton icon="square" label="Dinlemeyi bitir" onPress={speech.stop} />
          ) : (
            <IconButton
              icon="mic"
              label="Konuşarak yaz"
              accessibilityHint="Söylediğini Türkçe olarak kutuya yazar; mesaj kendiliğinden gitmez"
              onPress={speech.start}
            />
          )}
        </View>
        <IconButton
          icon="arrow-up"
          label="Gönder"
          variant="primary"
          disabled={!hasText || busy}
          accessibilityHint={busy ? 'Önceki mesajın cevabı bekleniyor' : 'Mesajı asistana gönderir'}
          onPress={send}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.canvas,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  // Giriş alanı kuralı (kenarlık 1,5 border-strong, odakta 2 px primary-action), maketteki gibi hap biçiminde.
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    minHeight: touchTarget,
    paddingLeft: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: touchTarget / 2,
    backgroundColor: colors.card,
  },
  fieldFocused: {
    borderWidth: 2,
    borderColor: colors.primaryAction,
  },
  input: {
    flex: 1,
    ...typography.bodyLg,
    color: colors.text,
    paddingVertical: (touchTarget - LINE_HEIGHT) / 2,
    maxHeight: LINE_HEIGHT * 5 + touchTarget - LINE_HEIGHT,
    textAlignVertical: 'top',
  },
});
