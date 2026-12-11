import { appendToDraft, barcodeDraftText, randomUuid } from '@ambarci/api-client';
import type { ChatRow } from '@ambarci/api-client';
import { MESSAGE_TEXT_MAX_LENGTH } from '@ambarci/shared';
import { Tabs, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { JSX } from 'react';
import { FlatList, KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import type { TextInput } from 'react-native';

import { BarcodeScanner } from '@/barcode/barcode-scanner';
import type { ScannedMatch } from '@/barcode/barcode-scanner';
import { ChatRowView, EmptyChat } from '@/chat/chat-parts';
import { Composer } from '@/chat/composer';
import { ConversationPicker } from '@/chat/conversation-picker';
import { EditBanner } from '@/chat/edit-banner';
import type { EditTarget } from '@/chat/operation-card';
import { QuickActions } from '@/chat/quick-actions';
import { useChat } from '@/chat/use-chat';
import { useSpeechInput } from '@/chat/use-speech-input';
import { OrganizationGate } from '@/components/organization-gate';
import { CompanyTitle, OrganizationPicker } from '@/components/organization-picker';
import { IconButton, StateMessage } from '@/components/ui';
import { spacing } from '@/theme';

/**
 * Açık sohbet. `key` yalnızca kullanıcı başka sohbet seçince ya da yeni sohbete geçince değişir ve ekranı baştan
 * kurar; yeni sohbet ilk mesajla oluşunca kimlik eklenir ama `key` aynı kalır, akan cevap kesilmez.
 */
interface ChatSession {
  key: string;
  conversationId: string | null;
}

/** Tara sekmesinden gelen taslak (#138): her dokunuşta yeni `id`, aynı ürüne ikinci kez dokunmak da işlensin diye. */
interface IncomingDraft {
  id: string;
  text: string;
}

/**
 * Ana ekran: asistanla sohbet (yenileme maketi, #136). Soru yazılarak ya da mikrofonla sorulur; cevap parça parça
 * görünür, araç çalışırken durum satırı çıkar. Başlıkta şirket (birden fazlaysa seçilir), sohbet geçmişi ve yeni sohbet.
 */
export default function ChatScreen(): JSX.Element {
  const [organizationPickerOpen, setOrganizationPickerOpen] = useState(false);
  // Hatırlatma bildirimine dokununca (#106) önerinin açıldığı sohbet gelir.
  // Tara'daki Giriş/Çıkış/Sayım (#138) ise `draft` (mesaj kutusuna yazılacak metin) ve `drafted` (dokunuşun kimliği).
  const {
    conversationId: openConversation,
    opened,
    draft: draftParam,
    drafted,
  } = useLocalSearchParams<{ conversationId?: string; opened?: string; draft?: string; drafted?: string }>();
  const [session, setSession] = useState<ChatSession>(() =>
    openConversation ? { key: openConversation, conversationId: openConversation } : { key: randomUuid(), conversationId: null },
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  // Ekran açıkken bir hatırlatmaya dokunulursa `opened` (dokunulan bildirim) değişir: o sohbete geçilir. Sohbet kimliğine
  // bakılmaz, aynı sohbetin ikinci hatırlatması da olabilir (React'in "önceki değeri sakla" kalıbı; render sırasında).
  const [handledOpened, setHandledOpened] = useState(opened);
  if (opened !== handledOpened) {
    setHandledOpened(opened);
    if (openConversation && openConversation !== session.conversationId) {
      setSession({ key: openConversation, conversationId: openConversation });
    }
  }
  // Tara'dan gelen taslak açık sohbetin mesaj kutusuna gider; sohbet değişmez.
  const [handledDrafted, setHandledDrafted] = useState(drafted);
  const [incomingDraft, setIncomingDraft] = useState<IncomingDraft | null>(null);
  if (drafted !== handledDrafted) {
    setHandledDrafted(drafted);
    if (drafted && draftParam) {
      setIncomingDraft({ id: drafted, text: draftParam });
    }
  }

  const handleCreated = useCallback((conversationId: string) => {
    setSession((current) => ({ ...current, conversationId }));
  }, []);

  return (
    <>
      {/* Maketteki bildirim zilinin yerinde "Sohbetler": mobilde bildirim listesi ekranı yok (docs/tasarim.md).
          İrsaliye, mesaj kutusundaki kamera düğmesine taşındı. */}
      <Tabs.Screen
        options={{
          headerTitleAlign: 'left',
          headerTitle: () => <CompanyTitle onPress={() => setOrganizationPickerOpen(true)} />,
          headerRight: () => (
            <View style={styles.headerActions}>
              <IconButton icon="history" label="Sohbetler" accessibilityHint="Önceki sohbetleri listeler" onPress={() => setPickerOpen(true)} />
              <IconButton
                icon="message-square-plus"
                label="Yeni sohbet"
                onPress={() => setSession({ key: randomUuid(), conversationId: null })}
              />
            </View>
          ),
        }}
      />
      <OrganizationPicker visible={organizationPickerOpen} onClose={() => setOrganizationPickerOpen(false)} />
      <OrganizationGate>
        {() => (
          <>
            <ChatView
              key={session.key}
              conversationId={session.conversationId}
              onConversationCreated={handleCreated}
              incomingDraft={incomingDraft}
            />
            <ConversationPicker
              visible={pickerOpen}
              currentId={session.conversationId}
              onSelect={(conversationId) => {
                setSession((current) => (current.conversationId === conversationId ? current : { key: conversationId, conversationId }));
                setPickerOpen(false);
              }}
              onNew={() => {
                setSession({ key: randomUuid(), conversationId: null });
                setPickerOpen(false);
              }}
              onClose={() => setPickerOpen(false)}
            />
          </>
        )}
      </OrganizationGate>
    </>
  );
}

function rowKey(row: ChatRow): string {
  return row.kind === 'message' ? row.message.id : `turn-${row.turn.clientMessageId}`;
}

function ChatView({
  conversationId,
  onConversationCreated,
  incomingDraft,
}: {
  conversationId: string | null;
  onConversationCreated: (conversationId: string) => void;
  incomingDraft: IncomingDraft | null;
}): JSX.Element {
  const router = useRouter();
  const chat = useChat(conversationId, onConversationCreated);
  const [draft, setDraft] = useState('');
  const speech = useSpeechInput((transcript) => setDraft(transcript.slice(0, MESSAGE_TEXT_MAX_LENGTH)));
  // Kartın "Düzenle"si (#76): düzeltme sohbetle yapılır; kutuya odaklanılır ve kutunun üstünde hangi önerinin
  // düzenlendiği yazar (#136; yalnızca ipucunun değişmesi, basınca bir şey olmamış gibi hissettiriyordu). Asistan aynı
  // öneriyi düzenler ve sürümü artırır (#74).
  const inputRef = useRef<TextInput>(null);
  const [editing, setEditing] = useState<EditTarget | null>(null);
  const handleEditOperation = useCallback((target: EditTarget) => {
    setEditing(target);
    inputRef.current?.focus();
  }, []);
  function handleEditStart(text: string): void {
    const next = appendToDraft(draft, text, MESSAGE_TEXT_MAX_LENGTH);
    if (next !== null) {
      setDraft(next);
    }
    inputRef.current?.focus();
  }

  // Klavye açılınca mesaj kutusu klavyenin üstüne çıkar. KeyboardAvoidingView kendi konumunu üst öğesine göre bilir;
  // ekran başlığının yüksekliği kadar fark, ekranın pencere içindeki konumu ölçülerek verilir.
  const containerRef = useRef<View>(null);
  const [keyboardOffset, setKeyboardOffset] = useState(0);

  // Liste ters çevrilmiş (inverted): en yeni mesaj altta durur, yeni parça gelince liste kendiliğinden altta kalır.
  const data = useMemo(() => [...chat.rows].reverse(), [chat.rows]);

  function handleSend(): void {
    if (chat.busy || !draft.trim()) {
      return;
    }
    chat.send(draft);
    setDraft('');
    setEditing(null);
  }

  // Barkod (#108): okunan ürünün adı (birim barkoduysa birimi de) kutudaki taslağın sonuna eklenir; mesaj gönderilmez,
  // kullanıcı miktarı ve işlemi yazıp tamamlar. Model barkodu görmez, ürünü adıyla arar.
  const [scanning, setScanning] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  function handleBarcode(match: ScannedMatch): void {
    setScanning(false);
    const next = appendToDraft(draft, barcodeDraftText(match), MESSAGE_TEXT_MAX_LENGTH);
    if (next === null) {
      setScanNotice('Mesaj kutusu dolu; ürün adı eklenmedi.');
      return;
    }
    setScanNotice(null);
    setDraft(next);
    inputRef.current?.focus();
  }

  // Tara'dan gelen işlem (#138) kutudaki taslağın yerine yazılır ("Giriş: Ürün (koli) "); kullanıcı miktarı ekleyip
  // gönderir. Düzenleme şeridi kapanır: yeni mesaj bir önerinin düzeltmesi değil. Sohbet yeniden kurulursa (yeni sohbet)
  // aynı taslak bir daha yazılmaz: ilk değer zaten işlenmiş sayılır.
  const [appliedDraftId, setAppliedDraftId] = useState(incomingDraft?.id ?? null);
  const initialDraftId = useRef(appliedDraftId);
  if (incomingDraft && incomingDraft.id !== appliedDraftId) {
    setAppliedDraftId(incomingDraft.id);
    setEditing(null);
    setScanNotice(null);
    setDraft(appendToDraft('', incomingDraft.text, MESSAGE_TEXT_MAX_LENGTH) ?? '');
  }
  useEffect(() => {
    if (appliedDraftId !== null && appliedDraftId !== initialDraftId.current) {
      inputRef.current?.focus();
    }
  }, [appliedDraftId]);

  let content: JSX.Element;
  if (chat.isLoading) {
    content = <StateMessage loading message="Sohbet yükleniyor…" />;
  } else if (chat.loadError && chat.rows.length === 0) {
    content = <StateMessage message={chat.loadError} onRetry={chat.reload} />;
  } else if (chat.rows.length === 0) {
    content = <EmptyChat />;
  } else {
    content = (
      <FlatList
        inverted
        data={data}
        keyExtractor={rowKey}
        renderItem={({ item }) => (
          <ChatRowView row={item} busy={chat.busy} onRetry={chat.retry} onReload={chat.reload} onEditOperation={handleEditOperation} />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
      />
    );
  }

  return (
    <View
      ref={containerRef}
      style={styles.flex}
      onLayout={() => containerRef.current?.measureInWindow((_x, y) => setKeyboardOffset(y))}
    >
      <KeyboardAvoidingView style={styles.flex} behavior="padding" keyboardVerticalOffset={keyboardOffset}>
        <View style={styles.flex}>{content}</View>
        {editing ? (
          <EditBanner target={editing} onStart={handleEditStart} onCancel={() => setEditing(null)} />
        ) : (
          <QuickActions
            busy={chat.busy}
            listening={speech.listening}
            onAsk={(text) => {
              if (!chat.busy) {
                chat.send(text);
              }
            }}
            onScanBarcode={() => setScanning(true)}
            onScanDocument={() => router.push('/documents/new')}
          />
        )}
        <Composer
          value={draft}
          onChangeText={(text) => {
            setScanNotice(null);
            setDraft(text);
          }}
          onSend={handleSend}
          onScanDocument={() => router.push('/documents/new')}
          notice={scanNotice}
          busy={chat.busy}
          speech={speech}
          inputRef={inputRef}
          placeholder={editing ? 'Neyi değiştirelim?' : undefined}
        />
      </KeyboardAvoidingView>
      <BarcodeScanner
        visible={scanning}
        hint="Ürünün adı mesaj kutusuna yazılır."
        onClose={() => setScanning(false)}
        onFound={handleBarcode}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    marginRight: spacing.xs,
  },
  list: {
    padding: spacing.md,
  },
  separator: {
    height: spacing.md,
  },
});
