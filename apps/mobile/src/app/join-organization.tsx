import { acceptInvitationSchema, ROLE_LABELS } from '@ambarci/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import type { JSX } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { useApi } from '@/api/api-provider';
import { useOrganizations } from '@/api/organization-provider';
import { AppText } from '@/components/app-text';
import { Button, Card, TextField } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { spacing } from '@/theme';

/**
 * Davet koduyla şirkete katılma (#148): web'deki formla aynı uç (POST /v1/invitations/accept). Katılınan şirket aktif
 * olur ve Asistan açılır. Hesap'tan ve şirketi olmayan kullanıcının boş ekranından gelinir.
 */
export default function JoinOrganizationScreen(): JSX.Element {
  const router = useRouter();
  const { $api } = useApi();
  const { reload, selectOrganization } = useOrganizations();
  const accept = $api.useMutation('post', '/v1/invitations/accept');
  const [code, setCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = acceptInvitationSchema.safeParse({ code });

  async function handleJoin(): Promise<void> {
    if (!input.success || joining) {
      return;
    }
    setJoining(true);
    setError(null);
    try {
      const organization = await accept.mutateAsync({ body: input.data });
      // Önce liste yenilenir: seçilen şirket listede yoksa aktif olamaz.
      await reload();
      selectOrganization(organization.id);
      router.dismissTo('/');
      const role = ROLE_LABELS[organization.role].toLocaleLowerCase('tr-TR');
      const needsWarehouse = organization.role === 'EMPLOYEE' && organization.warehouseIds.length === 0;
      // Şirket değişince ekranlar baştan kurulur; mesaj ekranda değil sistem penceresinde durur ki kaybolmasın.
      Alert.alert(
        'Şirkete katıldın',
        `${organization.name} şirketine ${role} olarak katıldın.${
          needsWarehouse ? ' Stoğu görmek ve işlem yapmak için yöneticinin sana depo yetkisi vermesi gerekir.' : ''
        }`,
        [{ text: 'Tamam' }],
      );
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setJoining(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Card style={styles.card}>
          <AppText tone="muted">
            Yöneticinden aldığın kodu yaz. Büyük/küçük harf ve tire farkı önemli değil; her kod bir kez kullanılır.
          </AppText>
          <TextField
            accessibilityLabel="Davet kodu"
            placeholder="Davet kodu"
            value={code}
            onChangeText={setCode}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            maxLength={32}
            editable={!joining}
            returnKeyType="done"
            onSubmitEditing={() => void handleJoin()}
          />
          {error ? (
            <AppText accessibilityRole="alert" variant="labelMd" tone="critical">
              {error}
            </AppText>
          ) : null}
          <Button
            label={joining ? 'Katılınıyor…' : 'Katıl'}
            disabled={!input.success || joining}
            onPress={() => void handleJoin()}
          />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    padding: spacing.md,
  },
  card: {
    gap: spacing.md,
  },
});
