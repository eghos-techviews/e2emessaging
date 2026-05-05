import { useState } from 'react';
import { Spinner } from '../ui/Spinner';
import { register } from '../../api/auth';
import { generateKeypair, exportPublicKey, wrapPrivateKey, generateSalt } from '../../crypto/keys';

interface Props {
  onSuccess: () => void;
}

export function RegisterForm({ onSuccess }: Props) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setError('');
    setLoading(true);

    try {
      setStep('Generating RSA-2048 keypair…');
      const keypair = await generateKeypair();

      setStep('Deriving wrapping key (PBKDF2 × 600k)…');
      const salt = generateSalt();
      const { wrappedKey, salt: saltB64 } = await wrapPrivateKey(keypair.privateKey, password, salt);
      const publicKeyB64 = await exportPublicKey(keypair.publicKey);

      setStep('Registering with server…');
      await register({
        username: username.trim(),
        display_name: displayName.trim() || username.trim(),
        password,
        public_key: publicKeyB64,
        wrapped_private_key: wrappedKey,
        pbkdf2_salt: saltB64,
      });

      setStep('');
      onSuccess();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'Registration failed.';
      setError(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setLoading(false);
      setStep('');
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
          pattern="[a-zA-Z0-9_]{3,32}"
          title="3–32 characters: letters, numbers, underscores"
          className="w-full bg-[#1a1d27] border border-[#2a2d3e] rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-600 outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-600/40 transition-all"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-400 mb-1.5 font-medium">Display name</label>
        <input
          type="text"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Alice"
          maxLength={64}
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
          autoComplete="new-password"
          required
          minLength={8}
          className="w-full bg-[#1a1d27] border border-[#2a2d3e] rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-600 outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-600/40 transition-all"
        />
      </div>
      <div>
        <label className="block text-xs text-slate-400 mb-1.5 font-medium">Confirm password</label>
        <input
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="••••••••"
          autoComplete="new-password"
          required
          className="w-full bg-[#1a1d27] border border-[#2a2d3e] rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-600 outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-600/40 transition-all"
        />
      </div>

      {error && (
        <div className="bg-red-950/50 border border-red-800/60 rounded-xl px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {step && (
        <div className="flex items-center gap-2 text-xs text-slate-400 bg-[#1a1d27] rounded-xl px-4 py-3">
          <Spinner size={12} />
          {step}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="mt-1 w-full bg-violet-600 hover:bg-violet-500 disabled:opacity-60 disabled:cursor-not-allowed text-white rounded-xl py-3 text-sm font-semibold transition-all flex items-center justify-center gap-2"
      >
        {loading && <Spinner size={16} />}
        {loading ? 'Creating account…' : 'Create account'}
      </button>

      <p className="text-xs text-slate-600 text-center">
        Your keypair is generated locally. The private key never leaves your device unencrypted.
      </p>
    </form>
  );
}
