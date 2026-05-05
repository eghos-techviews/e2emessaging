import { useChatStore } from '../../store/chatStore';

function formatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - d.getTime()) / 86_400_000);
  if (diffDays === 0) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function initials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

const AVATAR_COLORS = [
  'from-violet-600 to-indigo-700',
  'from-emerald-600 to-teal-700',
  'from-amber-500 to-orange-600',
  'from-pink-600 to-rose-700',
  'from-sky-600 to-blue-700',
];

function avatarColor(id: string): string {
  let hash = 0;
  for (const c of id) hash = (hash * 31 + c.charCodeAt(0)) & 0xffffffff;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function ConversationList() {
  const conversations = useChatStore((s) => s.conversations);
  const activeUserId = useChatStore((s) => s.activeUserId);
  const unreadCounts = useChatStore((s) => s.unreadCounts);
  const setActiveUser = useChatStore((s) => s.setActiveUser);
  const clearUnread = useChatStore((s) => s.clearUnread);

  if (conversations.length === 0) {
    return (
      <p className="text-xs text-slate-600 px-4 py-3">
        No conversations yet. Search for someone to start chatting.
      </p>
    );
  }

  return (
    <ul className="flex flex-col">
      {conversations.map((c) => {
        const isActive = c.user_id === activeUserId;
        const unread = unreadCounts[c.user_id] ?? 0;

        return (
          <li key={c.user_id}>
            <button
              onClick={() => {
                setActiveUser(c.user_id);
                clearUnread(c.user_id);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                isActive
                  ? 'bg-[#1e2234] border-r-2 border-violet-600'
                  : 'hover:bg-[#181b29]'
              }`}
            >
              {/* Avatar */}
              <div className="relative shrink-0">
                <div
                  className={`w-10 h-10 rounded-full bg-gradient-to-br ${avatarColor(c.user_id)} flex items-center justify-center text-xs font-bold text-white`}
                >
                  {initials(c.display_name)}
                </div>
                {unread > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-violet-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center px-1 leading-none">
                    {unread > 99 ? '99+' : unread}
                  </span>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className={`text-sm truncate ${unread > 0 ? 'font-semibold text-white' : 'font-medium text-white'}`}>
                    {c.display_name}
                  </span>
                  <span className={`text-[10px] shrink-0 ml-2 ${unread > 0 ? 'text-violet-400 font-medium' : 'text-slate-500'}`}>
                    {formatTime(c.last_message_at)}
                  </span>
                </div>
                <p className={`text-xs truncate mt-0.5 ${unread > 0 ? 'text-slate-400' : 'text-slate-500'}`}>
                  @{c.username}
                </p>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
