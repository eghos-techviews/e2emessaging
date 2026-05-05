import { useEffect, useState } from 'react';
import { useAuthStore } from '../../store/authStore';
import { useChatStore } from '../../store/chatStore';
import { getConversations } from '../../api/messages';
import { ConversationList } from './ConversationList';
import { UserSearch } from './UserSearch';
import { logout } from '../../api/auth';

export function Sidebar() {
  const user = useAuthStore((s) => s.user);
  const doLogout = useAuthStore((s) => s.logout);
  const setConversations = useChatStore((s) => s.setConversations);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    getConversations().then(setConversations).catch(console.error);
  }, [setConversations]);

  async function handleLogout() {
    const refresh = sessionStorage.getItem('refresh_token');
    if (refresh) await logout(refresh).catch(() => {});
    doLogout();
  }

  return (
    <aside className="flex flex-col w-80 border-r border-[#1e2130] bg-[#13151f] shrink-0 h-full">
      {/* Header */}
      <div className="px-4 py-4 border-b border-[#1e2130]">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center text-xs font-bold text-white">
              {user?.display_name?.[0]?.toUpperCase() ?? '?'}
            </div>
            <div>
              <p className="text-sm font-semibold text-white leading-none">{user?.display_name}</p>
              <p className="text-xs text-slate-500 mt-0.5">@{user?.username}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out"
            className="text-slate-600 hover:text-slate-300 transition-colors p-1.5 rounded-lg hover:bg-[#1e2130]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>

        <button
          onClick={() => setSearchOpen(true)}
          className="w-full flex items-center gap-2 bg-[#1a1d27] hover:bg-[#1e2234] border border-[#2a2d3e] rounded-xl px-3 py-2.5 text-sm text-slate-500 transition-all"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          Find people…
        </button>
      </div>

      {/* Conversations */}
      <div className="flex-1 overflow-y-auto">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 px-4 pt-4 pb-2">
          Messages
        </p>
        <ConversationList />
      </div>

      {/* E2EE footer */}
      <div className="px-4 py-3 border-t border-[#1e2130]">
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <rect x="3" y="11" width="18" height="11" rx="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          End-to-end encrypted
        </div>
      </div>

      {searchOpen && <UserSearch onClose={() => setSearchOpen(false)} />}
    </aside>
  );
}
