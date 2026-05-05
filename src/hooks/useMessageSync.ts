import { useEffect, useRef, useCallback } from 'react';
import { getAccessToken } from '../api/client';
import { getMessages } from '../api/messages';
import { decryptMessage } from '../crypto/decrypt';
import { useChatStore } from '../store/chatStore';
import type { MessageResponse, DecryptedMessage } from '../api/types';

const WS_URL = 'wss://whisperbox.koyeb.app/ws';
const POLL_INTERVAL_MS = 4000;

async function decryptOne(
  msg: MessageResponse,
  myId: string,
  privateKey: CryptoKey,
): Promise<DecryptedMessage> {
  try {
    const isSender = msg.from_user_id === myId;
    const plaintext = await decryptMessage(msg.payload, privateKey, isSender);
    return { ...msg, plaintext, decryptFailed: false };
  } catch {
    return { ...msg, plaintext: null, decryptFailed: true };
  }
}

/** Returns true if the object looks like a MessageResponse from the server */
function isMessageResponse(v: unknown): v is MessageResponse {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.id === 'string' &&
    typeof o.from_user_id === 'string' &&
    typeof o.to_user_id === 'string' &&
    typeof o.payload === 'object' &&
    o.payload !== null
  );
}

/** Extract a MessageResponse from whatever frame shape the server sends */
function extractMessage(raw: unknown): MessageResponse | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const frame = raw as Record<string, unknown>;

  // Shape: { type: 'message.receive' | 'new_message' | ..., data: MessageResponse }
  if (isMessageResponse(frame.data)) return frame.data as MessageResponse;

  // Shape: server sends the MessageResponse directly at the top level
  if (isMessageResponse(frame)) return frame as unknown as MessageResponse;

  return null;
}

interface Options {
  userId: string;
  privateKey: CryptoKey;
}

export function useMessageSync({ userId, privateKey }: Options) {
  const appendMessage = useChatStore((s) => s.appendMessage);
  const upsertConversation = useChatStore((s) => s.upsertConversation);
  const incrementUnread = useChatStore((s) => s.incrementUnread);

  // Stable refs so the WS effect never needs to re-run
  const privateKeyRef = useRef(privateKey);
  privateKeyRef.current = privateKey;
  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  const appendRef = useRef(appendMessage);
  appendRef.current = appendMessage;
  const upsertRef = useRef(upsertConversation);
  upsertRef.current = upsertConversation;
  const incrementRef = useRef(incrementUnread);
  incrementRef.current = incrementUnread;

  const handleIncoming = useCallback(async (msg: MessageResponse) => {
    const myId = userIdRef.current;
    const peerId = msg.from_user_id === myId ? msg.to_user_id : msg.from_user_id;
    const decrypted = await decryptOne(msg, myId, privateKeyRef.current);
    appendRef.current(peerId, decrypted);

    // Keep sidebar sorted
    const existing = useChatStore.getState().conversations.find((c) => c.user_id === peerId);
    if (existing) {
      upsertRef.current({ ...existing, last_message_at: msg.created_at });
    }

    // Unread badge only if this chat isn't currently open
    if (peerId !== useChatStore.getState().activeUserId) {
      incrementRef.current(peerId);
    }
  }, []);

  // ── WebSocket ─────────────────────────────────────────────────────────────
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let alive = true;

    function connect() {
      const token = getAccessToken();
      if (!token || !alive) return;

      ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);

      ws.onopen = () => console.log('[WS] connected');

      ws.onmessage = (event) => {
        console.log('[WS] frame:', event.data);
        try {
          const parsed: unknown = JSON.parse(event.data);
          const msg = extractMessage(parsed);
          if (msg) {
            handleIncoming(msg);
          } else {
            console.warn('[WS] unrecognised frame shape:', parsed);
          }
        } catch {
          console.warn('[WS] malformed JSON frame');
        }
      };

      ws.onclose = (e) => {
        console.log('[WS] closed, code:', e.code);
        if (alive) reconnectTimer = setTimeout(connect, 3000);
      };

      ws.onerror = () => ws?.close();
    }

    connect();

    return () => {
      alive = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []); // single stable connection for the logged-in session

  // ── Polling fallback ──────────────────────────────────────────────────────
  // Catches messages if WS drops or the frame format doesn't match
  useEffect(() => {
    const poll = async () => {
      const { activeUserId } = useChatStore.getState();
      if (!activeUserId) return;

      try {
        const raw = await getMessages(activeUserId, 20);
        const myId = userIdRef.current;
        const decrypted = await Promise.all(
          raw.map((m) => decryptOne(m, myId, privateKeyRef.current)),
        );
        // appendMessage deduplicates by ID — safe to call on every tick
        decrypted.forEach((m) => appendRef.current(activeUserId, m));
      } catch {
        // polling is best-effort, silent fail
      }
    };

    const timer = setInterval(poll, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, []);
}
