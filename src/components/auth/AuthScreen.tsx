import { useState } from 'react';
import { LoginForm } from './LoginForm';
import { RegisterForm } from './RegisterForm';
import { EncryptedBadge } from '../ui/EncryptedBadge';

export function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'register'>('login');

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#0f1117] px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-700 flex items-center justify-center mb-3 shadow-lg shadow-violet-900/40">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              <rect x="8" y="9" width="8" height="5" rx="1" fill="white" stroke="none" opacity="0.3" />
            </svg>
          </div>
          <h1 className="text-2xl font-semibold text-white tracking-tight">WhisperBox</h1>
          <p className="text-slate-500 text-sm mt-1">End-to-end encrypted messaging</p>
          <div className="mt-2">
            <EncryptedBadge />
          </div>
        </div>

        {/* Tab switcher */}
        <div className="flex bg-[#1a1d27] rounded-xl p-1 mb-6">
          <button
            onClick={() => setMode('login')}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
              mode === 'login'
                ? 'bg-[#252836] text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            Sign in
          </button>
          <button
            onClick={() => setMode('register')}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
              mode === 'register'
                ? 'bg-[#252836] text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            Create account
          </button>
        </div>

        {mode === 'login' ? <LoginForm /> : <RegisterForm onSuccess={() => setMode('login')} />}

        <p className="text-center text-xs text-slate-600 mt-6">
          Messages are encrypted on your device. WhisperBox servers never see your content.
        </p>
      </div>
    </div>
  );
}
