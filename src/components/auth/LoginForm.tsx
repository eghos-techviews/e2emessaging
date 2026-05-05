import { useState } from 'react';
import { Spinner } from '../ui/Spinner';
import { login } from '../../api/auth';
import { unwrapPrivateKey, importPublicKey } from '../../crypto/keys';
import { storeKey, PRIVATE_KEY_ID, PUBLIC_KEY_ID } from '../../db/keyStore';
import { useAuthStore } from '../../store/authStore';

export function LoginForm() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const setAuth = useAuthStore((s) => s.setAuth);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setError('');
    setLoading(true);

    try {
      const { access_token, refresh_token, user } = await login(username.trim(), password);

      // Unwrap private key from server-stored blob using password
      const privateKey = await unwrapPrivateKey(
        user.wrapped_private_key,
        password,
        user.pbkdf2_salt,
      );
      const publicKey = await importPublicKey(user.public_key);

      // Cache keys in IndexedDB for the session
      await storeKey(PRIVATE_KEY_ID(user.id), privateKey);
      await storeKey(PUBLIC_KEY_ID(user.id), publicKey);

      setAuth(user, { access_token, refresh_token }, privateKey, publicKey);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'Login failed. Check your credentials.';
      setError(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div>
        <label className="block text-xs text-slate-400 mb-1.5 font-medium">Username</label>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="your_username"
          autoComplete="username"
          required
          className="w-full bg-[#1a1d27] border border-[#2a2d3e] rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-600 outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-600/40 transition-all"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-400 mb-1.5 font-medium">Password</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          autoComplete="current-password"
          required
          className="w-full bg-[#1a1d27] border border-[#2a2d3e] rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-600 outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-600/40 transition-all"
        />
      </div>

      {error && (
        <div className="bg-red-950/50 border border-red-800/60 rounded-xl px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="mt-1 w-full bg-violet-600 hover:bg-violet-500 disabled:opacity-60 disabled:cursor-not-allowed text-white rounded-xl py-3 text-sm font-semibold transition-all flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <Spinner size={16} />
            Signing in…
          </>
        ) : (
          'Sign in'
        )}
      </button>
    </form>
  );
}
