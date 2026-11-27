'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Gavel, ArrowLeft, Lock } from 'lucide-react';

type LoginRole = 'team' | 'judge' | 'host' | 'admin';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRole = (searchParams.get('role') as LoginRole) || 'team';

  const [role, setRole] = useState<LoginRole>(
    ['team', 'judge', 'host', 'admin'].includes(initialRole) ? initialRole : 'team'
  );
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          role === 'team' || role === 'judge' ? { role, code, pin } : { role, password }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login failed');
        setLoading(false);
        return;
      }
      router.push(data.redirect || '/');
    } catch {
      setError('Network error — please try again');
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#09090B] px-6 py-12 text-[#F4F4F6]">
      <div className="w-full max-w-sm">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Overview
        </Link>

        <div className="rounded-xl border border-[#24242A] bg-[#121215] p-7">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#24242A] bg-[#18181C] text-zinc-300">
              <Gavel className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
                ROBOFIESTA
              </p>
              <h1 className="text-base font-semibold text-white">Tech Auction Access</h1>
            </div>
          </div>

          {/* Role Switcher */}
          <div className="mt-6 grid grid-cols-4 gap-1 rounded-lg bg-[#09090B] p-1 border border-[#24242A]">
            {(['team', 'judge', 'host', 'admin'] as LoginRole[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => {
                  setRole(r);
                  setError('');
                }}
                className={`rounded-md py-1.5 text-xs capitalize transition-colors ${
                  role === r
                    ? 'bg-[#E2D9C8] text-zinc-950 font-medium'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {role === 'team' || role === 'judge' ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    {role === 'team' ? 'Team Identifier (e.g. T01)' : 'Judge Identifier (e.g. J01)'}
                  </label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder={role === 'team' ? 'T01' : 'J01'}
                    className="w-full rounded-lg border border-[#24242A] bg-[#09090B] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Security PIN
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    required
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="4-6 digit PIN"
                    className="w-full rounded-lg border border-[#24242A] bg-[#09090B] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none transition-colors"
                  />
                </div>
              </>
            ) : (
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  {role === 'admin' ? 'Administrator Password' : 'Auctioneer Host Password'}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 h-3.5 w-3.5 text-zinc-500" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full rounded-lg border border-[#24242A] bg-[#09090B] pl-9 pr-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none transition-colors"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-[#482D2D] bg-[#1C1414] px-3.5 py-2.5 text-xs text-[#C47979]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#E2D9C8] py-2.5 text-sm font-medium text-zinc-950 hover:bg-[#D5CBBA] disabled:opacity-50 transition-colors mt-2"
            >
              {loading ? 'Authenticating...' : `Sign in as ${role.toUpperCase()}`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#09090B]" />}>
      <LoginForm />
    </Suspense>
  );
}
