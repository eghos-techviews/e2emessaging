import { useEffect, useRef, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { useChatStore } from '../../store/chatStore';
import { getMessages } from '../../api/messages';
import { getUserPublicKey } from '../../api/users';
import { importPublicKey } from '../../crypto/keys';
import { decryptMessage } from '../../crypto/decrypt';
import type { DecryptedMessage, MessageResponse } from '../../api/types';
import { MessageBubble } from './MessageBubble';
import { MessageInput } from './MessageInput';
import { Spinner } from '../ui/Spinner';
import { EncryptedBadge } from '../ui/EncryptedBadge';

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

function EmptyState({ peerName }: { peerName: string }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center px-8">
      <div className="w-14 h-14 rounded-full bg-[#1e2130] flex items-center justify-center">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="1.5">
          <rect x="3" y="11" width="18" height="11" rx="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
      </div>
      <div>
        <p className="text-sm font-medium text-slate-300">Messages are end-to-end encrypted</p>
        <p className="text-xs text-slate-600 mt-1">
          Only you and {peerName} can read them.
        </p>
      </div>
    </div>
  );
}

export function ChatWindow() {
  const user = useAuthStore((s) => s.user);
  const privateKey = useAuthStore((s) => s.privateKey);
  const activeUserId = useChatStore((s) => s.activeUserId);
  const conversations = useChatStore((s) => s.conversations);
  const messages = useChatStore((s) => s.messages);
  const setMessages = useChatStore((s) => s.setMessages);
  const [loading, setLoading] = useState(false);
  const [peerPublicKey, setPeerPublicKey] = useState<CryptoKey | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const peer = conversations.find((c) => c.user_id === activeUserId);
  const threadMessages = activeUserId ? (messages[activeUserId] ?? []) : [];

  // Load peer public key
  useEffect(() => {
    if (!activeUserId) {
      setPeerPublicKey(null);
      return;
    }
    getUserPublicKey(activeUserId)
      .then(importPublicKey)
      .then(setPeerPublicKey)
      .catch(console.error);
  }, [activeUserId]);

  // Load message history
  useEffect(() => {
    if (!activeUserId || !privateKey || !user) return;
    setLoading(true);
    getMessages(activeUserId)
      .then(async (raw) => {
        const decrypted = await Promise.all(
          raw.map((m) => decryptOne(m, user.id, privateKey)),
        );
        // API returns newest-first; reverse for display
        setMessages(activeUserId, decrypted.reverse());
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [activeUserId, privateKey, user, setMessages]);

  // Scroll to bottom when messages change
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadMessages.length]);

  if (!activeUserId || !peer) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-slate-600 bg-[#0f1117]">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className="mb-3 opacity-30">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        <p className="text-sm">Select a conversation</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#0f1117]">
      {/* Top bar */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#1e2130] bg-[#13151f] shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center text-sm font-bold text-white">
            {peer.display_name[0]?.toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-semibold text-white leading-none">{peer.display_name}</p>
            <p className="text-xs text-slate-500 mt-0.5">@{peer.username}</p>
          </div>
        </div>
        <EncryptedBadge />
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {loading ? (
          <div className="flex justify-center pt-8">
            <Spinner size={20} />
          </div>
        ) : threadMessages.length === 0 ? (
          <EmptyState peerName={peer.display_name} />
        ) : (
          <ul className="flex flex-col gap-1">
            {threadMessages.map((msg, i) => {
              const prev = threadMessages[i - 1];
              const showDate =
                !prev ||
                new Date(msg.created_at).toDateString() !==
                  new Date(prev.created_at).toDateString();
              return (
                <li key={msg.id}>
                  {showDate && (
                    <div className="flex items-center justify-center my-4">
                      <span className="text-[10px] text-slate-600 bg-[#1a1d27] px-3 py-1 rounded-full">
                        {new Date(msg.created_at).toLocaleDateString([], {
                          weekday: 'long',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                  )}
                  <MessageBubble
                    msg={msg}
                    isMine={msg.from_user_id === user?.id}
                    showAvatar={
                      !prev ||
                      prev.from_user_id !== msg.from_user_id ||
                      showDate
                    }
                    peerName={peer.display_name}
                  />
                </li>
              );
            })}
          </ul>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <MessageInput
        peerId={activeUserId}
        peerPublicKey={peerPublicKey}
        disabled={!peerPublicKey}
      />
    </div>
  );
}
