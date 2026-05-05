import { useState, useRef, useCallback } from 'react';
import { useAuthStore } from '../../store/authStore';
import { useChatStore } from '../../store/chatStore';
import { encryptMessage } from '../../crypto/encrypt';
import { sendMessage } from '../../api/messages';
import type { DecryptedMessage } from '../../api/types';
import { Spinner } from '../ui/Spinner';

interface Props {
  peerId: string;
  peerPublicKey: CryptoKey | null;
  disabled: boolean;
}

export function MessageInput({ peerId, peerPublicKey, disabled }: Props) {
  const [text, setText] = useState('');
  const [encrypting, setEncrypting] = useState(false); // only true for the ~5ms crypto op
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const user = useAuthStore((s) => s.user);
  const publicKey = useAuthStore((s) => s.publicKey);
  const appendMessage = useChatStore((s) => s.appendMessage);
  const replaceMessage = useChatStore((s) => s.replaceMessage);
  const removeMessage = useChatStore((s) => s.removeMessage);
  const upsertConversation = useChatStore((s) => s.upsertConversation);
  const conversations = useChatStore((s) => s.conversations);

  const handleSend = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed || !peerPublicKey || !publicKey || !user || encrypting) return;

    setText('');
    setEncrypting(true);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';

    // 1. Encrypt — fast (~5ms), keep UI locked only for this
    let payload;
    try {
      payload = await encryptMessage(trimmed, peerPublicKey, publicKey);
    } catch {
      setText(trimmed); // restore on failure
      setEncrypting(false);
      return;
    }
    setEncrypting(false); // ← unlock immediately after encrypt

    // 2. Show message instantly — user sees it before the network call
    const tempId = `temp_${Date.now()}`;
    const optimistic: DecryptedMessage = {
      id: tempId,
      from_user_id: user.id,
      to_user_id: peerId,
      payload,
      delivered: false,
      created_at: new Date().toISOString(),
      plaintext: trimmed,
      decryptFailed: false,
    };
    appendMessage(peerId, optimistic);

    // 3. Fire-and-forget: send to server in background — button is already unlocked
    sendMessage(peerId, payload)
      .then((sent) => {
        replaceMessage(peerId, tempId, { ...sent, plaintext: trimmed, decryptFailed: false });
        const peer = conversations.find((c) => c.user_id === peerId);
        if (peer) upsertConversation({ ...peer, last_message_at: sent.created_at });
      })
      .catch((err) => {
        console.error('Send failed:', err);
        removeMessage(peerId, tempId);
        setText(trimmed); // restore text so user can retry
      });
  }, [
    text, peerPublicKey, publicKey, user, encrypting,
    peerId, appendMessage, replaceMessage, removeMessage,
    upsertConversation, conversations,
  ]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function handleInput(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setText(e.target.value);
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }

  return (
    <div className="shrink-0 px-4 py-3 border-t border-[#1e2130] bg-[#13151f]">
      <div className="flex items-end gap-3 bg-[#1a1d27] border border-[#2a2d3e] rounded-2xl px-4 py-3 focus-within:border-violet-600/50 transition-colors">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          placeholder="Message"
          disabled={disabled}
          rows={1}
          className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-600 outline-none resize-none leading-relaxed disabled:opacity-50"
          style={{ maxHeight: '160px' }}
        />
        <button
          onClick={handleSend}
          disabled={!text.trim() || disabled || encrypting}
          className="shrink-0 w-8 h-8 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-all"
        >
          {encrypting ? (
            <Spinner size={14} />
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M22 2L11 13" stroke="white" strokeWidth="2" strokeLinecap="round" />
              <path d="M22 2L15 22L11 13L2 9L22 2Z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </div>
      <p className="text-[10px] text-slate-700 mt-1.5 text-center">
        🔒 Encrypted before leaving your device
      </p>
    </div>
  );
}
