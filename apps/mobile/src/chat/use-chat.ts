import { ApiRequestError, applyChatEvent, buildChatRows, describeApiError, failTurn, randomUuid, startTurn } from '@ambarci/api-client';
import type { ChatRow, ChatTurn, SavedChatMessage } from '@ambarci/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useApi } from '@/api/api-provider';
import { errorMessage } from '@/lib/api';

import { sendChatMessage } from './stream';

export interface ChatState {
  rows: ChatRow[];
  isLoading: boolean;
  loadError: string | null;
  reload: () => void;
  /** Bir mesaj gidiyor ya da cevabı akıyor; bu sırada yeni mesaj gönderilmez (sunucu da 409 verir). */
  busy: boolean;
  send: (text: string) => void;
  /** Başarısız olan mesajı aynı istemci kimliğiyle tekrar gönderir. */
  retry: (clientMessageId: string, text: string) => void;
}

const NO_MESSAGES: SavedChatMessage[] = [];
const MESSAGES_PATH = '/v1/conversations/{conversationId}/messages';

/**
 * Bir sohbetin mesajları ve mesaj gönderme. `conversationId` null ise yeni sohbettir: sohbet ilk mesajla açılır ve
 * `onConversationCreated` ile bildirilir. Turun durumu ve geçmişle birleştirilmesi web paneliyle ortak
 * (packages/api-client/src/chat-turn.ts).
 *
 * Tekrar gönderme kuralı (#57): her mesaja bir istemci kimliği verilir ve ağ hatasında aynı kimlikle tekrar
 * gönderilir. Cevap sunucuda tamamlanmışsa kaydedilen cevap gelir, model ikinci kez çağrılmaz.
 */
export function useChat(conversationId: string | null, onConversationCreated: (id: string) => void): ChatState {
  const { client, $api } = useApi();
  const queryClient = useQueryClient();
  const history = $api.useQuery(
    'get',
    MESSAGES_PATH,
    { params: { path: { conversationId: conversationId ?? '' } } },
    { enabled: conversationId !== null },
  );
  const [turn, setTurn] = useState<ChatTurn | null>(null);

  // Sohbet kimliği ilk mesajla oluşur; aynı gönderimin devamı (akış) yeni kimliği beklemeden kullanabilsin diye
  // ref'te de tutulur.
  const conversationRef = useRef(conversationId);
  useEffect(() => {
    conversationRef.current = conversationId;
  }, [conversationId]);

  // Ekrandan çıkınca (ya da başka sohbete geçince) akışın okunması durur. Sunucu cevabı yine tamamlayıp kaydeder;
  // sohbete dönülünce kayıtlı cevap görünür.
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  const run = useCallback(
    async (clientMessageId: string, text: string): Promise<void> => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      // Yalnızca bu gönderimin turunu günceller; iptal edildiyse (yeni gönderim, ekrandan çıkış) dokunmaz.
      const patch = (change: (current: ChatTurn) => ChatTurn): void => {
        if (!controller.signal.aborted) {
          setTurn((current) => (current?.clientMessageId === clientMessageId ? change(current) : current));
        }
      };

      setTurn(startTurn(clientMessageId, text));
      try {
        let id = conversationRef.current;
        if (!id) {
          const { data, error, response } = await client.POST('/v1/conversations');
          if (!data) {
            throw new ApiRequestError(describeApiError(error), response.status);
          }
          id = data.id;
          conversationRef.current = id;
          onConversationCreated(id);
        }

        const end = await sendChatMessage(
          client,
          id,
          { clientMessageId, text },
          (event) => {
            patch((current) => applyChatEvent(current, event));
            if (event.type === 'operation_card') {
              // Yeni ya da düzenlenen öneri: İşlemler listesi ve sekmedeki bekleyen sayısı (#140).
              void queryClient.invalidateQueries({ queryKey: ['get', '/v1/operations'] });
            }
          },
          controller.signal,
        );

        if (end.type === 'done') {
          // Geçmiş yeniden yüklenince tur ekrandan çekilir (buildChatRows); sohbet listesinde başlık ve sıra güncellenir.
          void queryClient.invalidateQueries({
            queryKey: $api.queryOptions('get', MESSAGES_PATH, { params: { path: { conversationId: id } } }).queryKey,
          });
          void queryClient.invalidateQueries({ queryKey: ['get', '/v1/conversations'] });
        }
      } catch (error) {
        patch((current) => failTurn(current, describeApiError(error)));
      }
    },
    [client, $api, queryClient, onConversationCreated],
  );

  const busy = turn?.status === 'sending' || turn?.status === 'streaming';

  const send = useCallback(
    (text: string): void => {
      const trimmed = text.trim();
      if (trimmed && !busy) {
        void run(randomUuid(), trimmed);
      }
    },
    [busy, run],
  );

  const retry = useCallback(
    (clientMessageId: string, text: string): void => {
      if (!busy) {
        void run(clientMessageId, text);
      }
    },
    [busy, run],
  );

  const saved = history.data?.items ?? NO_MESSAGES;
  const rows = useMemo(() => buildChatRows(saved, turn), [saved, turn]);

  return {
    rows,
    isLoading: conversationId !== null && history.isPending,
    loadError: history.isError ? errorMessage(history.error) : null,
    reload: () => void history.refetch(),
    busy,
    send,
    retry,
  };
}
