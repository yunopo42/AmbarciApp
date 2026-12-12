import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import type { JSX } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';

import { OperationCard } from '@/chat/operation-card';
import { OrganizationGate } from '@/components/organization-gate';
import { spacing } from '@/theme';

/**
 * Tek işlem (#140): Geçmiş'teki satırdan açılır. Sohbetteki kartın aynısı; uygulanmış işlemde "Geri al" buradadır ve
 * açılan ters kayıt kartın altında kendi "Onayla / İptal et" düğmeleriyle görünür.
 */
export default function OperationScreen(): JSX.Element {
  const { operationId } = useLocalSearchParams<{ operationId: string }>();
  return <OrganizationGate>{() => <OperationDetail operationId={operationId} />}</OrganizationGate>;
}

function OperationDetail({ operationId }: { operationId: string }): JSX.Element {
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh(): Promise<void> {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['get', '/v1/operations/{operationId}/preview'] });
    setRefreshing(false);
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void handleRefresh()} />}
    >
      <OperationCard operationId={operationId} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
    padding: spacing.md,
  },
});
