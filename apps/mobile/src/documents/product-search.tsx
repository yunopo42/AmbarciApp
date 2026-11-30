import type { ReviewProduct } from '@ambarci/api-client';
import { useMemo, useState } from 'react';
import type { JSX } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useApi } from '@/api/api-provider';
import { AppText } from '@/components/app-text';
import { Button, StateMessage, TextField } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { colors, spacing, touchTarget } from '@/theme';

const PAGE_SIZE = 10;

/**
 * Kalem için katalogda ürün arama (#104). Okunan ad katalogdaki hiçbir ürüne benzemiyorsa çalışan ürünü burada
 * arar: ürün listesindeki aramanın aynısı (ad, stok kodu, barkod, alternatif ad).
 */
export function ProductSearch({
  visible,
  initialQuery,
  onSelect,
  onClose,
}: {
  visible: boolean;
  /** Belgede okunan ad; arama kutusuna yazılı gelir. */
  initialQuery: string;
  onSelect: (product: ReviewProduct) => void;
  onClose: () => void;
}): JSX.Element {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? <SearchBody initialQuery={initialQuery} onSelect={onSelect} onClose={onClose} /> : null}
    </Modal>
  );
}

function SearchBody({
  initialQuery,
  onSelect,
  onClose,
}: {
  initialQuery: string;
  onSelect: (product: ReviewProduct) => void;
  onClose: () => void;
}): JSX.Element {
  const { $api } = useApi();
  const [search, setSearch] = useState(initialQuery);
  const query = useDebouncedValue(search.trim());
  const init = useMemo(() => ({ params: { query: { search: query, pageSize: PAGE_SIZE } } }), [query]);
  const products = $api.useQuery('get', '/v1/products', init, { enabled: query.length >= 2 });

  let content: JSX.Element;
  if (query.length < 2) {
    content = <StateMessage message="Ürün adı, stok kodu ya da barkoddan en az iki harf yaz." />;
  } else if (products.isPending) {
    content = <StateMessage loading message="Aranıyor…" />;
  } else if (products.isError) {
    content = <StateMessage message={errorMessage(products.error)} onRetry={() => void products.refetch()} />;
  } else if (products.data.items.length === 0) {
    content = <StateMessage message="Aramaya uyan ürün yok." />;
  } else {
    content = (
      <FlatList
        data={products.data.items}
        keyExtractor={(product) => product.id}
        keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [styles.row, pressed ? { backgroundColor: colors.primarySoft } : null]}
            onPress={() =>
              onSelect({
                productId: item.id,
                sku: item.sku,
                name: item.name,
                baseUnit: item.baseUnit,
                units: [item.baseUnit, ...item.units.map((unit) => unit.unit)],
              })
            }
          >
            <AppText variant="bodyLgBold">{item.name}</AppText>
            <AppText tone="muted" tabular>
              {`${item.sku} • ${item.baseUnit}`}
            </AppText>
          </Pressable>
        )}
      />
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <AppText variant="titleMd">Ürün ara</AppText>
        <TextField
          value={search}
          onChangeText={setSearch}
          placeholder="Ad, stok kodu ya da barkod"
          autoFocus
          returnKeyType="search"
          accessibilityLabel="Ürün ara"
        />
      </View>
      <View style={styles.flex}>{content}</View>
      <View style={styles.footer}>
        <Button label="Vazgeç" variant="secondary" onPress={onClose} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  flex: {
    flex: 1,
  },
  header: {
    gap: spacing.sm,
    padding: spacing.md,
  },
  row: {
    minHeight: touchTarget + spacing.sm,
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.card,
  },
  separator: {
    height: 1,
    backgroundColor: colors.divider,
  },
  footer: {
    padding: spacing.md,
  },
});
