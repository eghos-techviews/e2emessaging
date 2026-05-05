import { useState, useEffect, useRef } from 'react';
import { searchUsers } from '../../api/users';
import type { UserPublicInfo } from '../../api/types';
import { useChatStore } from '../../store/chatStore';
import { Spinner } from '../ui/Spinner';

interface Props {
  onClose: () => void;
}

export function UserSearch({ onClose }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserPublicInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const setActiveUser = useChatStore((s) => s.setActiveUser);
  const upsertConversation = useChatStore((s) => s.upsertConversation);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (query.trim().length < 1) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const data = await searchUsers(query.trim());
        setResults(data);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  function selectUser(user: UserPublicInfo) {
    upsertConversation({
      user_id: user.id,
      display_name: user.display_name,
      username: user.username,
      last_message_at: new Date().toISOString(),
    });
    setActiveUser(user.id);
    onClose();
  }

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-[#13151f]">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-4 border-b border-[#1e2130]">
        <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="19" y1="12" x2="5" y2="12" />
            <polyline points="12 19 5 12 12 5" />
          </svg>
        </button>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by username or name…"
          className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-600 outline-none"
        />
        {loading && <Spinner size={14} />}
      </div>

      {/* Results */}
      <ul className="flex-1 overflow-y-auto">
        {results.map((u) => (
          <li key={u.id}>
            <button
              onClick={() => selectUser(u)}
              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-[#181b29] transition-colors text-left"
            >
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center text-xs font-bold text-white shrink-0">
                {u.display_name[0]?.toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-medium text-white">{u.display_name}</p>
                <p className="text-xs text-slate-500">@{u.username}</p>
              </div>
            </button>
          </li>
        ))}
        {!loading && query.length > 0 && results.length === 0 && (
          <li className="px-4 py-6 text-center text-sm text-slate-600">No users found.</li>
        )}
      </ul>
    </div>
  );
}
