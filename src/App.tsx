import { useEffect, useState } from 'react';
import { useAuthStore } from './store/authStore';
import { AuthScreen } from './components/auth/AuthScreen';
import { Sidebar } from './components/sidebar/Sidebar';
import { ChatWindow } from './components/chat/ChatWindow';
import { getMe } from './api/auth';
import { setAccessToken } from './api/client';
import { loadKey, PRIVATE_KEY_ID, PUBLIC_KEY_ID } from './db/keyStore';
import { Spinner } from './components/ui/Spinner';
import { useMessageSync } from './hooks/useMessageSync';

// Separate component so useMessageSync only mounts after login
function MessagingApp() {
  const user = useAuthStore((s) => s.user)!;
  const privateKey = useAuthStore((s) => s.privateKey)!;
  useMessageSync({ userId: user.id, privateKey });

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <ChatWindow />
    </div>
  );
}

export default function App() {
  const { user, isReady, setAuth } = useAuthStore();
  const [bootstrapping, setBootstrapping] = useState(true);

  useEffect(() => {
    const refreshToken = sessionStorage.getItem('refresh_token');
    if (!refreshToken) {
      setBootstrapping(false);
      return;
    }

    (async () => {
      try {
        const res = await fetch('https://whisperbox.koyeb.app/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (!res.ok) throw new Error('refresh failed');
        const { access_token } = await res.json();
        setAccessToken(access_token);

        const profile = await getMe();

        const [cachedPriv, cachedPub] = await Promise.all([
          loadKey(PRIVATE_KEY_ID(profile.id)),
          loadKey(PUBLIC_KEY_ID(profile.id)),
        ]);

        if (cachedPriv && cachedPub) {
          setAuth(
            profile,
            { access_token, refresh_token: refreshToken },
            cachedPriv,
            cachedPub,
          );
        } else {
          sessionStorage.removeItem('refresh_token');
          setAccessToken(null);
        }
      } catch {
        sessionStorage.removeItem('refresh_token');
        setAccessToken(null);
      } finally {
        setBootstrapping(false);
      }
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (bootstrapping) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1117]">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <Spinner size={28} />
          <p className="text-sm">Restoring session…</p>
        </div>
      </div>
    );
  }

  if (!user || !isReady) {
    return <AuthScreen />;
  }

  return <MessagingApp />;
}
