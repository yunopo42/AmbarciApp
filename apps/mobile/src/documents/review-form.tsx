import { quantityOf, reviewProduct, withProduct } from '@ambarci/api-client';
import type { ReviewLine, ReviewProblems, ReviewProduct, ReviewState } from '@ambarci/api-client';
import { formatDecimal } from '@ambarci/shared';
import type { DocumentReadResult, Warehouse } from '@ambarci/shared';
import { useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button, Card, Chip, StatusBadge, TextField } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';
import type { PreparedImage } from './pick-image';
import { ProductSearch } from './product-search';

// İrsaliye inceleme ekranı (#104). Belgede okunan her değer "Belgede: …" diye görünür; okunamayan alan "Okunamadı"
// diye işaretlidir. Ürün yalnızca kodla tam eşleştiyse seçili gelir; diğer kalemlerde çalışan adaylardan birini
// seçer ya da arar. Benzerlik oranı gösterilmez (ölçülmemiş bir güven sayısı değil; docs/tasarim.md).

/** "2026-12-01" → "01.12.2026" (yalnızca metin dönüşümü). */
function formatDate(value: string): string {
  const [year, month, day] = value.split('-');
  return year && month && day ? `${day}.${month}.${year}` : value;
}

function readText(value: string | null): string {
  return value ?? 'Okunamadı';
}

export function ReviewForm({
  image,
  result,
  state,
  onChange,
  warehouses,
  problems,
  busy,
  submitError,
  onSubmit,
  onRetake,
}: {
  image: PreparedImage;
  result: DocumentReadResult;
  state: ReviewState;
  onChange: (state: ReviewState) => void;
  warehouses: Warehouse[];
  /** Kullanıcı bir kez göndermeyi denedikten sonra gösterilir; ilk açılışta form kırmızıyla dolmasın. */
  problems: ReviewProblems | null;
  busy: boolean;
  submitError: string | null;
  onSubmit: () => void;
  onRetake: () => void;
}): JSX.Element {
  const [searchKey, setSearchKey] = useState<string | null>(null);
  const searching = state.lines.find((line) => line.key === searchKey) ?? null;

  function updateLine(key: string, change: (line: ReviewLine) => ReviewLine): void {
    onChange({ ...state, lines: state.lines.map((line) => (line.key === key ? change(line) : line)) });
  }

  const included = state.lines.filter((line) => line.included).length;

  return (
    <>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Card style={styles.gap}>
          <Image
            source={{ uri: image.uri }}
            style={styles.image}
            resizeMode="contain"
            accessibilityLabel="Okunan irsaliyenin fotoğrafı"
          />
          {/* İrsaliye olmayan belgede başlık alanları okunmaz; "Okunamadı" yazısı uyarının yanında yanıltıcı olurdu. */}
          {result.isDeliveryNote ? (
            <View style={styles.facts}>
              <Fact label="Belge no" value={readText(result.documentNumber)} missing={!result.documentNumber} />
              <Fact
                label="Tarih"
                value={result.documentDate ? formatDate(result.documentDate) : 'Okunamadı'}
                missing={!result.documentDate}
              />
              <Fact label="Tedarikçi (belgede)" value={readText(result.supplierName)} missing={!result.supplierName} />
            </View>
          ) : null}
          <Button label="Başka fotoğraf" variant="secondary" disabled={busy} onPress={onRetake} />
        </Card>

        {!result.isDeliveryNote ? (
          <Card style={[styles.gap, styles.warning]}>
            <AppText variant="bodyLgBold" tone="critical">
              Bu fotoğraf bir irsaliyeye benzemiyor.
            </AppText>
            <AppText>Fatura, fiyat listesi ya da başka bir belgeden kalem okunmaz. İrsaliyenin fotoğrafını çek ya da kalemleri sohbetten gir.</AppText>
          </Card>
        ) : null}

        {result.isDeliveryNote ? (
          <>
            <Section title="Tedarikçi">
              {result.supplierCandidates.length > 0 ? (
                <View style={styles.chips}>
                  {result.supplierCandidates.map((party) => (
                    <Chip
                      key={party.partyId}
                      label={party.name}
                      selected={state.partyId === party.partyId}
                      onPress={() => onChange({ ...state, partyId: state.partyId === party.partyId ? null : party.partyId })}
                    />
                  ))}
                </View>
              ) : (
                <AppText tone="muted">Bu adla kayıtlı tedarikçi bulunamadı; cari seçmeden devam edebilirsin.</AppText>
              )}
            </Section>

            <Section title="Malın girdiği depo">
              <View style={styles.chips}>
                {warehouses.map((warehouse) => (
                  <Chip
                    key={warehouse.id}
                    label={warehouse.name}
                    selected={state.warehouseId === warehouse.id}
                    onPress={() => onChange({ ...state, warehouseId: warehouse.id })}
                  />
                ))}
              </View>
            </Section>

            <Section title={`Kalemler (${included}/${state.lines.length})`}>
              {state.lines.length === 0 ? <AppText tone="muted">Belgede kalem okunamadı.</AppText> : null}
              {state.lines.map((line, index) => (
                <LineCard
                  key={line.key}
                  index={index}
                  line={line}
                  error={problems?.lines[line.key] ?? null}
                  disabled={busy}
                  onChange={(next) => updateLine(line.key, () => next)}
                  onSearch={() => setSearchKey(line.key)}
                />
              ))}
            </Section>

            <Section title="Not">
              <TextField
                value={state.note}
                onChangeText={(note) => onChange({ ...state, note })}
                placeholder="İsteğe bağlı"
                maxLength={500}
                accessibilityLabel="Not"
              />
            </Section>

            {problems && problems.form.length > 0 ? (
              <View accessibilityRole="alert">
                {problems.form.map((message) => (
                  <AppText key={message} tone="critical">
                    {message}
                  </AppText>
                ))}
              </View>
            ) : null}
            {submitError ? (
              <AppText tone="critical" accessibilityRole="alert">
                {submitError}
              </AppText>
            ) : null}
            <Button label={busy ? 'İşlem açılıyor…' : 'İşlemi oluştur'} disabled={busy} onPress={onSubmit} />
            <AppText variant="labelMd" tone="muted" style={styles.footnote}>
              Önce onay bekleyen bir giriş işlemi açılır. Onaylamadan stok değişmez.
            </AppText>
          </>
        ) : null}
      </ScrollView>

      <ProductSearch
        visible={searching !== null}
        initialQuery={searching?.read.name ?? ''}
        onClose={() => setSearchKey(null)}
        onSelect={(product: ReviewProduct) => {
          if (searching) {
            updateLine(searching.key, (line) => withProduct(line, product));
          }
          setSearchKey(null);
        }}
      />
    </>
  );
}

function LineCard({
  index,
  line,
  error,
  disabled,
  onChange,
  onSearch,
}: {
  index: number;
  line: ReviewLine;
  error: string | null;
  disabled: boolean;
  onChange: (line: ReviewLine) => void;
  onSearch: () => void;
}): JSX.Element {
  const { read, product } = line;
  const readQuantity = read.quantity ? formatDecimal(read.quantity) : 'Okunamadı';
  const quantityInvalid = line.included && line.quantityInput !== '' && quantityOf(line.quantityInput) === null;

  return (
    <Card style={[styles.gap, line.included ? null : styles.excluded]}>
      <View style={styles.lineHeader}>
        <AppText variant="titleMd" style={styles.flex}>{`Kalem ${index + 1}`}</AppText>
        {read.unreadable ? <StatusBadge status="critical" label="OKUNAMADI" /> : null}
      </View>

      <View>
        <AppText tone="muted">Belgede</AppText>
        <AppText tone={read.name ? 'text' : 'critical'}>{readText(read.name)}</AppText>
        <AppText tone={read.quantity ? 'muted' : 'critical'} tabular>
          {`${readQuantity}${read.unit ? ` ${read.unit}` : ''}${read.code ? ` • Kod: ${read.code}` : ''}`}
        </AppText>
      </View>

      {line.included ? (
        <>
          {product ? (
            <View style={styles.selected}>
              <AppText variant="bodyLgBold">{product.name}</AppText>
              <AppText tone="muted" tabular>
                {product.sku}
              </AppText>
            </View>
          ) : (
            <AppText tone="muted">
              {read.candidates.length > 0 ? 'Katalogdaki ürünü seç:' : 'Katalogda benzer ürün bulunamadı; ürünü ara.'}
            </AppText>
          )}
          {read.candidates.length > 0 ? (
            <View style={styles.chips}>
              {read.candidates.map((candidate) => (
                <Chip
                  key={candidate.productId}
                  label={`${candidate.name} • ${candidate.sku}`}
                  selected={product?.productId === candidate.productId}
                  disabled={disabled}
                  onPress={() => onChange(withProduct(line, reviewProduct(candidate)))}
                />
              ))}
            </View>
          ) : null}
          <Button label={product ? 'Başka ürün ara' : 'Ürün ara'} variant="secondary" disabled={disabled} onPress={onSearch} />

          <View style={styles.quantityRow}>
            <View style={styles.flex}>
              <TextField
                value={line.quantityInput}
                onChangeText={(quantityInput) => onChange({ ...line, quantityInput })}
                placeholder="Miktar"
                keyboardType="decimal-pad"
                editable={!disabled}
                accessibilityLabel={`Kalem ${index + 1} miktarı`}
                style={quantityInvalid ? styles.inputError : null}
              />
            </View>
          </View>
          {product ? (
            <View style={styles.chips}>
              {product.units.map((unit) => (
                <Chip
                  key={unit}
                  label={unit}
                  selected={line.unit === unit}
                  disabled={disabled}
                  onPress={() => onChange({ ...line, unit })}
                />
              ))}
            </View>
          ) : null}
        </>
      ) : (
        <AppText tone="muted">Bu kalem işleme girmeyecek.</AppText>
      )}

      {error ? (
        <AppText tone="critical" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
      <Button
        label={line.included ? 'Kalemi çıkar' : 'Kalemi geri al'}
        variant="secondary"
        disabled={disabled}
        onPress={() => onChange({ ...line, included: !line.included })}
      />
    </Card>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }): JSX.Element {
  return (
    <View style={styles.gap}>
      <AppText variant="titleMd">{title}</AppText>
      {children}
    </View>
  );
}

function Fact({ label, value, missing }: { label: string; value: string; missing: boolean }): JSX.Element {
  return (
    <View style={styles.fact}>
      <AppText tone="muted">{`${label}:`}</AppText>
      <AppText tone={missing ? 'critical' : 'text'} style={styles.flex}>
        {value}
      </AppText>
    </View>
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
  flex: {
    flex: 1,
  },
  image: {
    height: 180,
    borderRadius: radius.md,
    backgroundColor: colors.divider,
  },
  facts: {
    gap: spacing.xs,
  },
  fact: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  warning: {
    backgroundColor: colors.criticalSoft,
    borderColor: colors.criticalBorder,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  lineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  selected: {
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  quantityRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  inputError: {
    borderColor: colors.critical,
  },
  excluded: {
    opacity: 0.6,
  },
  footnote: {
    textAlign: 'center',
  },
});
