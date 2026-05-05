import type { DecryptedMessage } from '../../api/types';

interface Props {
  msg: DecryptedMessage;
  isMine: boolean;
  showAvatar: boolean;
  peerName: string;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function MessageBubble({ msg, isMine, showAvatar, peerName }: Props) {
  return (
    <div className={`flex items-end gap-2 ${isMine ? 'flex-row-reverse' : 'flex-row'} ${showAvatar ? 'mt-3' : 'mt-0.5'}`}>
      {/* Avatar spacer for grouping */}
      {!isMine && (
        <div className="w-7 shrink-0">
          {showAvatar && (
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center text-[10px] font-bold text-white">
              {peerName[0]?.toUpperCase()}
            </div>
          )}
        </div>
      )}

      <div className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} max-w-[70%]`}>
        <div
          className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
            isMine
              ? 'bg-violet-600 text-white rounded-br-sm'
              : 'bg-[#1e2130] text-slate-100 rounded-bl-sm'
          } ${msg.decryptFailed ? 'opacity-60' : ''}`}
        >
          {msg.decryptFailed ? (
            <span className="flex items-center gap-1.5 text-xs italic">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              Unable to decrypt this message
            </span>
          ) : (
            msg.plaintext
          )}
        </div>
        <span className="text-[10px] text-slate-600 mt-1 px-1">{formatTime(msg.created_at)}</span>
      </div>
    </div>
  );
}
