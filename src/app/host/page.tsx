'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Gavel,
  Play,
  Pause,
  SkipForward,
  Plus,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Clock,
  LogOut,
  Monitor,
} from 'lucide-react';
import { useAuctionState } from '@/lib/useAuctionState';
import { formatCountdown, formatDC, PHASE_LABELS } from '@/lib/format';
import { ConnectionBadge } from '@/components/ConnectionBadge';

export default function HostConsolePage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const { state, connectionStatus, serverNowMs, refresh } = useAuctionState({ role: 'host' });

  const [feedback, setFeedback] = useState('');
  const [behalfTeamId, setBehalfTeamId] = useState('');
  const [behalfAmount, setBehalfAmount] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [newLotName, setNewLotName] = useState('');
  const [newLotCategory, setNewLotCategory] = useState('General');
  const [newLotBasePrice, setNewLotBasePrice] = useState('500');
  const [newLotPlacement, setNewLotPlacement] = useState<'now' | 'next' | 'end'>('next');

  useEffect(() => {
    fetch('/api/auth/session?role=host')
      .then((r) => r.json())
      .then((d) => {
        if (!d.session || !['host', 'admin'].includes(d.session.role)) {
          fetch('/api/auth/session?role=admin')
            .then((r2) => r2.json())
            .then((d2) => {
              if (!d2.session) router.replace('/login?role=host');
              else setAuthChecked(true);
            });
        } else {
          setAuthChecked(true);
        }
      })
      .catch(() => router.replace('/login?role=host'));
  }, [router]);

  const callHost = useCallback(
    async (action: string, payload: Record<string, unknown> = {}) => {
      setFeedback('');
      const res = await fetch('/api/host', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(`Error: ${data.error || 'Action failed'}`);
      } else {
        setFeedback(`Done: ${action.replaceAll('_', ' ')}`);
        refresh();
      }
    },
    [refresh]
  );

  // Keyboard shortcuts: Space=Start/Pause, G=Going Once/Twice, Enter=SOLD, U=Unsold, N=Next, A=Add Lot
  useEffect(() => {
    if (!authChecked || !state) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (showAddModal) return;

      const st = state.auction_state;
      if (e.code === 'Space') {
        e.preventDefault();
        if (st.status === 'paused') callHost('resume');
        else if (['live', 'going_once', 'going_twice'].includes(st.status)) callHost('pause');
        else callHost('start_next_lot');
      } else if (e.key.toLowerCase() === 'g') {
        e.preventDefault();
        if (st.status === 'going_once') callHost('going_twice');
        else callHost('going_once');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (st.current_lot_id) callHost('sold');
      } else if (e.key.toLowerCase() === 'u') {
        e.preventDefault();
        if (st.current_lot_id) callHost('unsold');
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        callHost('start_next_lot');
      } else if (e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setShowAddModal(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authChecked, state, showAddModal, callHost]);

  async function placeBehalfBid(e: React.FormEvent) {
    e.preventDefault();
    if (!state?.current_lot || !behalfTeamId || !behalfAmount) return;
    const res = await fetch('/api/bid', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lot_id: state.current_lot.id,
        team_id: behalfTeamId,
        amount: Number(behalfAmount),
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setFeedback(`Placed ${formatDC(Number(behalfAmount))} on behalf`);
      setBehalfAmount('');
      refresh();
    } else {
      setFeedback(`Error: ${d.error}`);
    }
  }

  async function handleAddLot(e: React.FormEvent) {
    e.preventDefault();
    await callHost('add_lot_now', {
      name: newLotName,
      category: newLotCategory,
      base_price: Number(newLotBasePrice || 500),
      placement: newLotPlacement,
    });
    setNewLotName('');
    setShowAddModal(false);
  }

  if (!authChecked || !state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090B] text-zinc-400">
        Loading Auctioneer Console...
      </div>
    );
  }

  const st = state.auction_state;
  const lot = state.current_lot;
  const leadingTeam = state.teams.find((t) => t.id === st.leading_team_id);
  const lotRemainingMs =
    st.status === 'paused'
      ? st.paused_remaining_ms ?? 0
      : st.timer_ends_at
      ? Math.max(0, new Date(st.timer_ends_at).getTime() - serverNowMs)
      : 0;

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 pb-12">
      <header className="sticky top-0 z-20 border-b border-[#24242A] bg-[#09090B]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#24242A] bg-[#121215] text-zinc-300">
              <Gavel className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-white">Auctioneer Console (/host)</h1>
              <p className="text-[11px] text-zinc-500">{PHASE_LABELS[st.phase] || st.phase}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ConnectionBadge status={connectionStatus} />
            <Link
              href="/screen"
              target="_blank"
              className="rounded-lg border border-[#24242A] bg-[#121215] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <Monitor className="h-3.5 w-3.5" /> Screen
            </Link>
            <button
              onClick={async () => {
                await fetch('/api/auth/logout', { method: 'POST' });
                router.push('/login?role=host');
              }}
              className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:text-rose-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 space-y-6">
        {/* Shortcut Legend */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-2.5 text-xs text-zinc-400">
          <span className="font-semibold text-zinc-200 mr-1">Shortcuts:</span>
          <span><kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">Space</kbd> Start/Pause</span>
          <span><kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">G</kbd> Going Once/Twice</span>
          <span><kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">Enter</kbd> SOLD</span>
          <span><kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">U</kbd> Unsold</span>
          <span><kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">N</kbd> Next Lot</span>
          <span><kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">A</kbd> Add Lot</span>
        </div>

        {feedback && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-200">
            {feedback}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Live Lot Controls */}
          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                    {lot ? `${lot.category} · ${st.status.toUpperCase()}` : 'IDLE'}
                  </span>
                  <h2 className="mt-1 text-3xl font-extrabold text-white">
                    {lot ? lot.name : 'No Lot Active'}
                  </h2>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2 text-center">
                  <p className="text-[10px] text-zinc-500">TIMER</p>
                  <p className="font-mono text-3xl font-bold text-white tabular-nums">
                    {formatCountdown(lotRemainingMs)}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-4">
                <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
                  <p className="text-xs text-zinc-400">Current Bid</p>
                  <p className="font-mono text-2xl font-bold text-amber-400 tabular-nums">
                    {formatDC(st.current_bid)}
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
                  <p className="text-xs text-zinc-400">Leading Team</p>
                  <p className="text-xl font-bold text-white truncate">
                    {leadingTeam?.name || '—'}
                  </p>
                </div>
              </div>

              {/* Primary Action Buttons */}
              <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <button
                  onClick={() => callHost('start_next_lot')}
                  className="rounded-xl bg-amber-500 px-3 py-3 text-xs font-bold text-zinc-950 hover:bg-amber-400 inline-flex items-center justify-center gap-1.5"
                >
                  <SkipForward className="h-4 w-4" /> Next Lot
                </button>
                {st.status === 'paused' ? (
                  <button
                    onClick={() => callHost('resume')}
                    className="rounded-xl bg-emerald-500 px-3 py-3 text-xs font-bold text-zinc-950 hover:bg-emerald-400 inline-flex items-center justify-center gap-1.5"
                  >
                    <Play className="h-4 w-4" /> Resume
                  </button>
                ) : (
                  <button
                    onClick={() => callHost('pause')}
                    className="rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-3 text-xs font-bold text-white hover:bg-zinc-700 inline-flex items-center justify-center gap-1.5"
                  >
                    <Pause className="h-4 w-4" /> Pause
                  </button>
                )}
                <button
                  onClick={() => callHost('going_once')}
                  className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-3 text-xs font-bold text-amber-300 hover:bg-amber-500/25"
                >
                  Going Once
                </button>
                <button
                  onClick={() => callHost('going_twice')}
                  className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-3 text-xs font-bold text-rose-300 hover:bg-rose-500/25"
                >
                  Going Twice
                </button>
                <button
                  onClick={() => callHost('sold')}
                  disabled={!lot}
                  className="rounded-xl bg-emerald-500 px-3 py-3 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="h-4 w-4" /> SOLD
                </button>
                <button
                  onClick={() => callHost('unsold')}
                  disabled={!lot}
                  className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-3 text-xs font-bold text-rose-300 hover:bg-rose-500/20 disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                >
                  <XCircle className="h-4 w-4" /> Mark Unsold
                </button>
                <button
                  onClick={() => callHost('extend_timer', { seconds: 15 })}
                  disabled={!lot}
                  className="rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-3 text-xs font-semibold text-zinc-200 hover:bg-zinc-700 disabled:opacity-40 inline-flex items-center justify-center gap-1.5"
                >
                  <Clock className="h-4 w-4" /> +15s
                </button>
                <button
                  onClick={() => callHost('undo_last_sale')}
                  className="rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-3 text-xs font-semibold text-zinc-200 hover:bg-zinc-700 inline-flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="h-4 w-4" /> Undo Sale
                </button>
              </div>
            </div>

            {/* Bid on Behalf */}
            <form
              onSubmit={placeBehalfBid}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5 flex flex-wrap items-end gap-3"
            >
              <div className="flex-1 min-w-[180px]">
                <label className="block text-xs text-zinc-400 mb-1">Bid on Behalf of Team</label>
                <select
                  value={behalfTeamId}
                  onChange={(e) => setBehalfTeamId(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white"
                >
                  <option value="">Select team...</option>
                  {state.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} · {t.name} ({formatDC(t.balance)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="w-40">
                <label className="block text-xs text-zinc-400 mb-1">Amount (DC)</label>
                <input
                  type="number"
                  value={behalfAmount}
                  onChange={(e) => setBehalfAmount(e.target.value)}
                  placeholder="600"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 font-mono text-sm text-white"
                />
              </div>
              <button
                type="submit"
                disabled={!lot || !behalfTeamId || !behalfAmount}
                className="rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-zinc-950 disabled:opacity-40"
              >
                Place Bid
              </button>
            </form>
          </div>

          {/* Right: Queue & Recent Bids */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Up Next
                </h3>
                <button
                  onClick={() => setShowAddModal(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Lot NOW
                </button>
              </div>
              <div className="space-y-2">
                {state.queue_preview.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-white">{q.name}</span>
                    <button
                      onClick={() => callHost('start_lot', { lot_id: q.id })}
                      className="text-amber-400 hover:underline font-semibold"
                    >
                      Start
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-3">
                Recent Bids
              </h3>
              <div className="space-y-1.5">
                {state.recent_bids.slice(0, 6).map((b) => {
                  const tm = state.teams.find((t) => t.id === b.team_id);
                  return (
                    <div
                      key={b.id}
                      className="flex items-center justify-between rounded-lg border border-zinc-800/80 bg-zinc-950 px-3 py-2 text-xs"
                    >
                      <span>{tm?.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-amber-400">
                          {formatDC(b.amount)}
                        </span>
                        <button
                          onClick={() => callHost('void_bid', { bid_id: b.id, reason: 'Host void' })}
                          className="text-rose-400 hover:underline"
                        >
                          Void
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Add Lot NOW Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleAddLot}
            className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-white">Add Lot NOW</h3>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Technology / Lot Name</label>
              <input
                type="text"
                required
                autoFocus
                value={newLotName}
                onChange={(e) => setNewLotName(e.target.value)}
                placeholder="e.g. FastAPI"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Category</label>
                <input
                  type="text"
                  value={newLotCategory}
                  onChange={(e) => setNewLotCategory(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Base Price (DC)</label>
                <input
                  type="number"
                  value={newLotBasePrice}
                  onChange={(e) => setNewLotBasePrice(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 font-mono text-sm text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Placement</label>
              <select
                value={newLotPlacement}
                onChange={(e) => setNewLotPlacement(e.target.value as 'now' | 'next' | 'end')}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white"
              >
                <option value="now">Put LIVE immediately</option>
                <option value="next">Add as NEXT in queue</option>
                <option value="end">Add to END of queue</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-xl border border-zinc-700 px-4 py-2 text-xs font-semibold text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950"
              >
                Create Lot
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
