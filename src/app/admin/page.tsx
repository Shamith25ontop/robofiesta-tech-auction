'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  LogOut,
  Monitor,
  RotateCcw,
  Plus,
  Shuffle,
  Download,
  Bot,
  Trash2,
  Printer,
  ArrowUp,
  ArrowDown,
  Lock,
  Unlock,
} from 'lucide-react';
import { useAuctionState } from '@/lib/useAuctionState';
import { formatCountdown, formatDC, PHASE_LABELS } from '@/lib/format';
import { ConnectionBadge } from '@/components/ConnectionBadge';
import {
  AuditLogEntry,
  EnvelopeSecret,
  EventPhase,
  Judge,
  LeaderboardEntry,
  Lot,
  PresentationSlot,
  Snapshot,
  Submission,
} from '@/lib/types';

type AdminTab = 'event' | 'auction' | 'lots' | 'teams' | 'judging' | 'safety';

interface AdminExtraData {
  teams: Array<{
    id: string;
    name: string;
    code: string;
    leader_name: string;
    members: string;
    quiz_score: number;
    status: 'active' | 'disabled';
    allow_multi_device: boolean;
    balance: number;
  }>;
  lots: Lot[];
  envelope_secrets: EnvelopeSecret[];
  submissions: Submission[];
  judges: Judge[];
  leaderboard: LeaderboardEntry[];
  presentation_order: PresentationSlot[];
  audit_log: AuditLogEntry[];
  snapshots: Snapshot[];
  practice_mode: boolean;
}

export default function AdminConsolePage() {
  const router = useRouter();
  const [authChecked, setAuthChecked] = useState(false);
  const { state, connectionStatus, serverNowMs, refresh } = useAuctionState({ role: 'admin' });
  const [extra, setExtra] = useState<AdminExtraData | null>(null);
  const [tab, setTab] = useState<AdminTab>('event');
  const [toast, setToast] = useState('');

  // Form states
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [broadcastFs, setBroadcastFs] = useState(false);
  const [r3Minutes, setR3Minutes] = useState('180');

  // Auction / Quick Sell / Behalf
  const [behalfTeamId, setBehalfTeamId] = useState('');
  const [behalfAmount, setBehalfAmount] = useState('');
  const [behalfOverride, setBehalfOverride] = useState(false);
  const [qsLotId, setQsLotId] = useState('');
  const [qsTeamId, setQsTeamId] = useState('');
  const [qsPrice, setQsPrice] = useState('500');
  const [queueSearch, setQueueSearch] = useState('');

  // Lots CRUD
  const [showAddLot, setShowAddLot] = useState(false);
  const [newLotName, setNewLotName] = useState('');
  const [newLotCat, setNewLotCat] = useState('General');
  const [newLotType, setNewLotType] = useState<'tech' | 'envelope'>('tech');
  const [newLotPrice, setNewLotPrice] = useState('500');
  const [newLotPlace, setNewLotPlace] = useState<'now' | 'next' | 'end'>('end');
  const [envKind, setEnvKind] = useState<'advantage' | 'disadvantage'>('advantage');
  const [envTitle, setEnvTitle] = useState('');
  const [envText, setEnvText] = useState('');
  const [bulkText, setBulkText] = useState('');

  // Teams & Money
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamCode, setNewTeamCode] = useState('');
  const [newTeamLeader, setNewTeamLeader] = useState('');
  const [csvTeams, setCsvTeams] = useState('');
  const [adjTeamId, setAdjTeamId] = useState('');
  const [adjDelta, setAdjDelta] = useState('');
  const [adjNote, setAdjNote] = useState('');
  const [generatedCreds, setGeneratedCreds] = useState<Array<{ name: string; code: string; pin: string }>>([]);
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [editTeamForm, setEditTeamForm] = useState({ code: '', name: '', leader_name: '', members: '' });
  const [confirmSaveEditTeam, setConfirmSaveEditTeam] = useState(false);
  const [confirmDeleteTeamId, setConfirmDeleteTeamId] = useState<string | null>(null);

  // Judging
  const [newJudgeName, setNewJudgeName] = useState('');
  const [newJudgeCode, setNewJudgeCode] = useState('');
  const [overrideTeamId, setOverrideTeamId] = useState('');
  const [overrideScore, setOverrideScore] = useState('');
  const [overrideReason, setOverrideReason] = useState('');

  // Safety
  const [snapLabel, setSnapLabel] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');

  const loadExtra = useCallback(async () => {
    const res = await fetch('/api/admin', { cache: 'no-store' });
    if (res.ok) {
      setExtra(await res.json());
    }
  }, []);

  useEffect(() => {
    fetch('/api/auth/session?role=admin')
      .then((r) => r.json())
      .then((d) => {
        if (!d.session || d.session.role !== 'admin') {
          router.replace('/login?role=admin');
        } else {
          setAuthChecked(true);
          loadExtra();
        }
      })
      .catch(() => router.replace('/login?role=admin'));
  }, [router, loadExtra]);

  useEffect(() => {
    if (authChecked && state) loadExtra();
  }, [authChecked, state?.auction_state.version, loadExtra]);

  async function callAdmin(action: string, payload: Record<string, unknown> = {}) {
    setToast('');
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...payload }),
    });
    if (res.status === 401 || res.status === 403) {
      router.replace('/login?role=admin');
      return { ok: false, error: 'Session expired' };
    }
    const data = await res.json();
    if (!res.ok) {
      setToast(`Error: ${data.error}`);
    } else {
      setToast(`Success: ${action.replaceAll('_', ' ')}`);
      refresh();
      loadExtra();
    }
    return data;
  }

  async function callHost(action: string, payload: Record<string, unknown> = {}) {
    setToast('');
    const res = await fetch('/api/host', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...payload }),
    });
    if (res.status === 401 || res.status === 403) {
      router.replace('/login?role=admin');
      return { ok: false, error: 'Session expired' };
    }
    const data = await res.json();
    if (!res.ok) {
      setToast(`Error: ${data.error}`);
    } else {
      setToast(`Done: ${action.replaceAll('_', ' ')}`);
      refresh();
      loadExtra();
    }
    return data;
  }

  if (!authChecked || !state || !extra) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090B] text-zinc-400">
        Loading Admin Console...
      </div>
    );
  }

  const st = state.auction_state;
  const lot = state.current_lot;
  const lotRemainingMs =
    st.status === 'paused'
      ? st.paused_remaining_ms ?? 0
      : st.timer_ends_at
      ? Math.max(0, new Date(st.timer_ends_at).getTime() - serverNowMs)
      : 0;

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 pb-16">
      {/* Persistent Live Status Strip */}
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-[#09090B]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#24242A] bg-[#18181C] text-zinc-300">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-semibold text-white">Admin Console</h1>
                {extra.practice_mode && (
                  <span className="rounded bg-[#18181C] border border-[#24242A] px-2 py-0.5 text-[10px] font-medium text-[#E2D9C8]">
                    PRACTICE MODE
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-500">
                {PHASE_LABELS[st.phase]} · {lot ? `${lot.name} (${formatDC(st.current_bid)})` : 'Idle'} ·{' '}
                <span className="font-mono text-zinc-400">{formatCountdown(lotRemainingMs)}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ConnectionBadge status={connectionStatus} />
            <button
              onClick={() => callHost(st.status === 'paused' ? 'resume' : 'pause')}
              className="rounded-lg border border-[#24242A] bg-[#121215] px-3 py-1.5 text-xs font-medium text-white hover:border-zinc-600 transition-colors"
            >
              {st.status === 'paused' ? 'Resume' : 'Pause'}
            </button>
            <button
              onClick={() => {
                if (confirm('Undo last sale and refund team?')) callHost('undo_last_sale');
              }}
              className="rounded-lg border border-[#24242A] bg-[#121215] px-3 py-1.5 text-xs font-medium text-[#E2D9C8] hover:border-zinc-600 inline-flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Undo Sale
            </button>
            <Link
              href="/screen"
              target="_blank"
              className="rounded-lg border border-[#24242A] bg-[#121215] px-3 py-1.5 text-xs text-zinc-300 hover:text-white inline-flex items-center gap-1 transition-colors"
            >
              <Monitor className="h-3.5 w-3.5" /> Screen
            </Link>
            <button
              onClick={async () => {
                await fetch('/api/auth/logout', { method: 'POST' });
                router.push('/login?role=admin');
              }}
              className="rounded-lg border border-[#24242A] bg-[#121215] p-2 text-zinc-400 hover:text-white transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto max-w-7xl flex border-t border-[#24242A] overflow-x-auto px-4">
          {[
            { id: 'event', label: 'A. Event Control' },
            { id: 'auction', label: 'B. Live Auction' },
            { id: 'lots', label: `C. Lots & Envelopes (${extra.lots.length})` },
            { id: 'teams', label: `D. Teams & Money (${extra.teams.length})` },
            { id: 'judging', label: 'E. Judging & Results' },
            { id: 'safety', label: 'F. Safety & Settings' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as AdminTab)}
              className={`px-4 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 transition-colors ${
                tab === t.id
                  ? 'border-[#E2D9C8] text-[#E2D9C8]'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 space-y-6">
        {toast && (
          <div className="rounded-lg border border-[#24242A] bg-[#121215] px-4 py-2.5 text-xs font-medium text-[#E2D9C8]">
            {toast}
          </div>
        )}

        {/* TAB A: EVENT CONTROL */}
        {tab === 'event' && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-xl border border-[#24242A] bg-[#121215] p-5 space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Phase Control (Jump Freely)
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(['pre_event', 'auction', 'build', 'presentation', 'results'] as EventPhase[]).map((p) => (
                  <button
                    key={p}
                    onClick={() => callAdmin('set_phase', { phase: p })}
                    className={`rounded-lg px-3 py-2.5 text-xs font-medium transition-colors ${
                      st.phase === p
                        ? 'bg-[#E2D9C8] text-zinc-950 font-semibold'
                        : 'border border-[#24242A] bg-[#09090B] text-zinc-300 hover:border-zinc-600'
                    }`}
                  >
                    {PHASE_LABELS[p]}
                  </button>
                ))}
              </div>

              <div className="pt-3 border-t border-zinc-800 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Round 3 Build Timer
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => callAdmin('round3_timer', { op: 'start', minutes: Number(r3Minutes) })}
                    className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-zinc-950"
                  >
                    Start ({r3Minutes}m)
                  </button>
                  <button
                    onClick={() => callAdmin('round3_timer', { op: 'pause' })}
                    className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-semibold"
                  >
                    Pause
                  </button>
                  <button
                    onClick={() => callAdmin('round3_timer', { op: 'resume' })}
                    className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-semibold"
                  >
                    Resume
                  </button>
                  <button
                    onClick={() => callAdmin('round3_timer', { op: 'extend', minutes: 5 })}
                    className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-semibold"
                  >
                    +5 min
                  </button>
                  <input
                    type="number"
                    value={r3Minutes}
                    onChange={(e) => setR3Minutes(e.target.value)}
                    className="w-20 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs"
                  />
                  <button
                    onClick={() => callAdmin('round3_timer', { op: 'set_exact_minutes', minutes: Number(r3Minutes) })}
                    className="rounded-lg border border-amber-500/40 px-3 py-2 text-xs text-amber-300"
                  >
                    Set Exact
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
                Broadcast & Public Visibility
              </h2>
              <div className="space-y-2">
                <input
                  type="text"
                  value={broadcastMsg}
                  onChange={(e) => setBroadcastMsg(e.target.value)}
                  placeholder="Announcement for all teams & projector..."
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white"
                />
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-zinc-300">
                    <input
                      type="checkbox"
                      checked={broadcastFs}
                      onChange={(e) => setBroadcastFs(e.target.checked)}
                    />
                    Full-screen on Projector (/screen)
                  </label>
                  <div className="flex gap-2">
                    <button
                      onClick={() => callAdmin('broadcast', { message: '', fullscreen: false })}
                      className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300"
                    >
                      Clear
                    </button>
                    <button
                      onClick={() => callAdmin('broadcast', { message: broadcastMsg, fullscreen: broadcastFs })}
                      className="rounded-lg bg-amber-500 px-4 py-1.5 text-xs font-bold text-zinc-950"
                    >
                      Send Broadcast
                    </button>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-800 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Visibility Toggles
                </p>
                {[
                  { key: 'show_balances_public', label: 'Show Team Balances Publicly' },
                  { key: 'show_queue_public', label: 'Show Upcoming 3 Lots to Teams' },
                  { key: 'show_leaderboard_public', label: 'Show Leaderboard Publicly' },
                ].map((tog) => (
                  <label key={tog.key} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs">
                    <span>{tog.label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean((state.settings as unknown as Record<string, unknown>)[tog.key])}
                      onChange={(e) =>
                        callAdmin('update_settings', { settings: { [tog.key]: e.target.checked } })
                      }
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB B: LIVE AUCTION */}
        {tab === 'auction' && (
          <div className="space-y-6">
            {/* Prominent Live Lot Spotlight */}
            <div
              className={`rounded-2xl border p-5 sm:p-6 ${
                lot
                  ? 'border-[#48E5E2]/50 bg-[#0D111A]'
                  : 'border-zinc-800 bg-zinc-900/60'
              }`}
            >
              {lot ? (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#48E5E2]/40 bg-[#48E5E2]/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#48E5E2]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#48E5E2] animate-pulse" />
                        {st.status === 'going_once'
                          ? 'Going Once'
                          : st.status === 'going_twice'
                          ? 'Going Twice'
                          : st.status === 'paused'
                          ? 'Paused'
                          : st.status === 'closing'
                          ? 'Sold'
                          : 'Currently Auctioning'}
                      </span>
                      <span className="rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                        {lot.type === 'envelope' ? 'Mystery Envelope' : lot.category}
                      </span>
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                      {lot.name}
                    </h2>
                    {lot.description && (
                      <p className="text-xs text-zinc-400 max-w-2xl">{lot.description}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-left min-w-[130px]">
                      <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                        {st.leading_team_id ? 'Current Bid' : 'Opening Bid'}
                      </p>
                      <p className="font-mono text-xl font-bold text-[#E2D9C8] tabular-nums">
                        {formatDC(st.current_bid)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-left min-w-[140px]">
                      <p className="text-[10px] uppercase tracking-wider text-zinc-500">
                        Leading Team
                      </p>
                      <p className="text-sm font-semibold text-white truncate">
                        {extra.teams.find((t) => t.id === st.leading_team_id)?.name || 'No bids yet'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-center min-w-[90px]">
                      <p className="text-[10px] uppercase tracking-wider text-zinc-500">Timer</p>
                      <p
                        className={`font-mono text-xl font-bold tabular-nums ${
                          lotRemainingMs > 0 && lotRemainingMs <= 10000
                            ? 'text-rose-400'
                            : 'text-[#48E5E2]'
                        }`}
                      >
                        {formatCountdown(lotRemainingMs)}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Live Stage Idle
                    </p>
                    <h2 className="mt-1 text-lg font-bold text-white">
                      No technology is currently being auctioned
                    </h2>
                    <p className="text-xs text-zinc-400">
                      Click Start Next Lot below or choose any technology from the queue to put it live immediately.
                    </p>
                  </div>
                  <button
                    onClick={() => callHost('start_next_lot')}
                    className="rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-amber-400"
                  >
                    Start Next Lot
                  </button>
                </div>
              )}
            </div>

            <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
                Auctioneer Controls
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button onClick={() => callHost('start_next_lot')} className="rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-zinc-950">Start Next Lot</button>
                <button onClick={() => callHost('going_once')} className="rounded-xl border border-amber-500/40 bg-amber-500/10 py-2.5 text-xs font-bold text-amber-300">Going Once</button>
                <button onClick={() => callHost('going_twice')} className="rounded-xl border border-rose-500/40 bg-rose-500/10 py-2.5 text-xs font-bold text-rose-300">Going Twice</button>
                <button onClick={() => callHost('sold')} className="rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-zinc-950">SOLD / Force Sold</button>
                <button onClick={() => callHost('unsold')} className="rounded-xl border border-rose-500/40 py-2.5 text-xs font-bold text-rose-300">Mark Unsold</button>
                <button onClick={() => callHost('restart_lot')} className="rounded-xl border border-zinc-700 py-2.5 text-xs font-semibold">Restart Lot</button>
                <button onClick={() => callHost('extend_timer', { seconds: 15 })} className="rounded-xl border border-zinc-700 py-2.5 text-xs font-semibold">+15s Timer</button>
                <button onClick={() => callHost('skip_lot')} className="rounded-xl border border-zinc-700 py-2.5 text-xs font-semibold">Skip Lot</button>
              </div>

              <div className="pt-3 border-t border-zinc-800 space-y-2">
                <h3 className="text-xs font-bold uppercase text-zinc-400">Bid on Behalf (with Override)</h3>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={behalfTeamId}
                    onChange={(e) => setBehalfTeamId(e.target.value)}
                    className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                  >
                    <option value="">Select team...</option>
                    {extra.teams.map((t) => (
                      <option key={t.id} value={t.id}>{t.code} · {t.name}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    value={behalfAmount}
                    onChange={(e) => setBehalfAmount(e.target.value)}
                    placeholder="Amount DC"
                    className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-zinc-400">
                    <input
                      type="checkbox"
                      checked={behalfOverride}
                      onChange={(e) => setBehalfOverride(e.target.checked)}
                    />
                    Override validation rules
                  </label>
                  <button
                    onClick={async () => {
                      if (!lot || !behalfTeamId || !behalfAmount) return;
                      const res = await fetch('/api/bid', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          lot_id: lot.id,
                          team_id: behalfTeamId,
                          amount: Number(behalfAmount),
                          override_validation: behalfOverride,
                        }),
                      });
                      const d = await res.json();
                      setToast(res.ok ? 'Placed bid on behalf' : `Error: ${d.error}`);
                      refresh();
                    }}
                    className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950"
                  >
                    Place Bid
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Sell (Offline Fallback) */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
                Quick Sell (Offline Fallback)
              </h2>
              <p className="text-xs text-zinc-400">
                Immediately sell any lot to any team at a specified price and deduct from their ledger.
              </p>
              <select
                value={qsLotId}
                onChange={(e) => setQsLotId(e.target.value)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-xs"
              >
                <option value="">Select lot...</option>
                {extra.lots.filter((l) => l.status !== 'sold').map((l) => (
                  <option key={l.id} value={l.id}>{l.name} ({l.status})</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={qsTeamId}
                  onChange={(e) => setQsTeamId(e.target.value)}
                  className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-xs"
                >
                  <option value="">Select team...</option>
                  {extra.teams.map((t) => (
                    <option key={t.id} value={t.id}>{t.code} · {t.name}</option>
                  ))}
                </select>
                <input
                  type="number"
                  value={qsPrice}
                  onChange={(e) => setQsPrice(e.target.value)}
                  placeholder="Price DC"
                  className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 font-mono text-xs"
                />
              </div>
              <button
                onClick={() => callHost('quick_sell', { lot_id: qsLotId, team_id: qsTeamId, price: Number(qsPrice) })}
                className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-zinc-950"
              >
                Execute Quick Sell
              </button>
            </div>
            </div>

            {/* Auction Queue Order & Quick Pick */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
                    Auction Queue & Order ({extra.lots.filter((l) => l.status === 'queued' || l.status === 'unsold').length} remaining)
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Reorder technologies with the arrows, pin one as Next, or click Auction Now to put it live immediately.
                  </p>
                </div>
                <input
                  type="text"
                  value={queueSearch}
                  onChange={(e) => setQueueSearch(e.target.value)}
                  placeholder="Search technology..."
                  className="rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2 text-xs text-white placeholder:text-zinc-500 w-full sm:w-64"
                />
              </div>

              <div className="max-h-96 overflow-y-auto divide-y divide-zinc-800/70 rounded-xl border border-zinc-800 bg-zinc-950/60">
                {(() => {
                  const orderedAll = extra.lots;
                  const upcoming = orderedAll.filter(
                    (l) =>
                      (l.status === 'queued' || l.status === 'unsold') &&
                      (!queueSearch.trim() ||
                        l.name.toLowerCase().includes(queueSearch.trim().toLowerCase()) ||
                        l.category.toLowerCase().includes(queueSearch.trim().toLowerCase()))
                  );
                  if (upcoming.length === 0) {
                    return (
                      <p className="p-4 text-xs text-zinc-500">
                        No matching queued or unsold technologies.
                      </p>
                    );
                  }
                  return upcoming.map((l, idx) => {
                    const globalIdx = orderedAll.findIndex((x) => x.id === l.id);
                    const firstQueuedIdx = orderedAll.findIndex((x) => x.status === 'queued');
                    return (
                      <div
                        key={l.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-zinc-900/60"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono text-[11px] text-zinc-500 w-7">
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-white truncate">
                              {l.name}{' '}
                              {l.status === 'unsold' && (
                                <span className="ml-1.5 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] text-rose-300">
                                  unsold
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              {l.type === 'envelope' ? 'Mystery Envelope' : l.category} · Base{' '}
                              {formatDC(l.base_price)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              if (globalIdx <= 0) return;
                              const ids = orderedAll.map((x) => x.id);
                              [ids[globalIdx - 1], ids[globalIdx]] = [ids[globalIdx], ids[globalIdx - 1]];
                              callAdmin('reorder_lots', { ordered_ids: ids });
                            }}
                            disabled={globalIdx <= 0}
                            className="rounded border border-zinc-700 p-1.5 text-zinc-400 hover:text-white disabled:opacity-30"
                            title="Move up in order"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              if (globalIdx >= orderedAll.length - 1) return;
                              const ids = orderedAll.map((x) => x.id);
                              [ids[globalIdx + 1], ids[globalIdx]] = [ids[globalIdx], ids[globalIdx + 1]];
                              callAdmin('reorder_lots', { ordered_ids: ids });
                            }}
                            disabled={globalIdx >= orderedAll.length - 1}
                            className="rounded border border-zinc-700 p-1.5 text-zinc-400 hover:text-white disabled:opacity-30"
                            title="Move down in order"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          {l.status === 'queued' && firstQueuedIdx !== -1 && globalIdx !== firstQueuedIdx && (
                            <button
                              onClick={() => {
                                const ids = orderedAll.map((x) => x.id).filter((id) => id !== l.id);
                                const insertAt = firstQueuedIdx > globalIdx ? firstQueuedIdx - 1 : firstQueuedIdx;
                                ids.splice(insertAt, 0, l.id);
                                callAdmin('reorder_lots', { ordered_ids: ids });
                              }}
                              className="rounded border border-zinc-700 px-2.5 py-1 text-[11px] font-medium text-zinc-200 hover:border-zinc-500"
                              title="Make this the next lot"
                            >
                              Move to Next
                            </button>
                          )}
                          <button
                            onClick={() => callHost('start_lot', { lot_id: l.id })}
                            className="rounded bg-[#48E5E2] px-3 py-1 text-[11px] font-semibold text-[#060411] hover:bg-[#6BF0ED]"
                          >
                            Auction Now
                          </button>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </div>
        )}

        {/* TAB C: LOTS & ENVELOPES */}
        {tab === 'lots' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setShowAddLot(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950"
                >
                  <Plus className="h-4 w-4" /> Add Lot NOW
                </button>
                <button
                  onClick={() => callAdmin('shuffle_queue')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-semibold"
                >
                  <Shuffle className="h-4 w-4" /> Shuffle Queue
                </button>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-zinc-400">Envelope Reveal:</span>
                <select
                  value={state.settings.envelope_reveal_mode}
                  onChange={(e) =>
                    callAdmin('update_settings', {
                      settings: { envelope_reveal_mode: e.target.value },
                    })
                  }
                  className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs"
                >
                  <option value="winner_only">Winner Only</option>
                  <option value="public">Public on Screen</option>
                </select>
              </div>
            </div>

            {/* Bulk Add */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 flex flex-col sm:flex-row gap-3">
              <textarea
                rows={2}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder="Bulk add technologies (one per line, e.g. FastAPI, GraphQL, Rust)..."
                className="flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
              />
              <button
                onClick={async () => {
                  await callAdmin('bulk_add_lots', { text: bulkText, base_price: state.settings.starting_bid });
                  setBulkText('');
                }}
                className="rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-300"
              >
                Bulk Add
              </button>
            </div>

            {/* Lots Table */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-800 text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Lot</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Base</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {extra.lots.map((l, idx) => {
                    const envSec = extra.envelope_secrets.find((e) => e.lot_id === l.id);
                    const owner = extra.teams.find((t) => t.id === l.sold_to_team);
                    return (
                      <tr key={l.id} className="hover:bg-zinc-900/80">
                        <td className="px-4 py-2.5 font-mono text-zinc-500">{idx + 1}</td>
                        <td className="px-4 py-2.5">
                          <p className="font-bold text-white">{l.name}</p>
                          {envSec && (
                            <p className="text-[11px] text-amber-300">
                              [{envSec.kind.toUpperCase()}] {envSec.effect_title}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-zinc-400">{l.category}</td>
                        <td className="px-4 py-2.5 font-mono">{formatDC(l.base_price)}</td>
                        <td className="px-4 py-2.5">
                          <span className="rounded bg-zinc-800 px-2 py-0.5 font-medium">
                            {l.status}
                            {owner ? ` → ${owner.code} (${formatDC(l.sold_price)})` : ''}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 flex flex-wrap gap-1.5">
                          {l.status === 'queued' && (
                            <button
                              onClick={() => callHost('start_lot', { lot_id: l.id })}
                              className="rounded bg-amber-500/20 px-2 py-1 text-amber-300 font-semibold"
                            >
                              Put Live
                            </button>
                          )}
                          {l.type === 'envelope' && l.status === 'queued' && (
                            <button
                              onClick={() => callAdmin('release_envelope_now', { lot_id: l.id })}
                              className="rounded bg-emerald-500/20 px-2 py-1 text-emerald-300 font-semibold"
                            >
                              Release Now
                            </button>
                          )}
                          {idx > 0 && (
                            <button
                              onClick={() => {
                                const ids = extra.lots.map((x) => x.id);
                                [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
                                callAdmin('reorder_lots', { ordered_ids: ids });
                              }}
                              className="rounded border border-zinc-700 p-1 text-zinc-400"
                              title="Move up"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                          )}
                          {idx < extra.lots.length - 1 && (
                            <button
                              onClick={() => {
                                const ids = extra.lots.map((x) => x.id);
                                [ids[idx], ids[idx + 1]] = [ids[idx + 1], ids[idx]];
                                callAdmin('reorder_lots', { ordered_ids: ids });
                              }}
                              className="rounded border border-zinc-700 p-1 text-zinc-400"
                              title="Move down"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            onClick={() =>
                              callAdmin('update_lot', {
                                lot_id: l.id,
                                status: l.status === 'withdrawn' ? 'queued' : 'withdrawn',
                              })
                            }
                            className="rounded border border-zinc-700 px-2 py-1 text-zinc-300"
                          >
                            {l.status === 'withdrawn' ? 'Restore' : 'Withdraw'}
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Delete ${l.name}?`)) callAdmin('delete_lot', { lot_id: l.id });
                            }}
                            className="rounded border border-rose-500/30 p-1 text-rose-400"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB D: TEAMS & MONEY */}
        {tab === 'teams' && (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-3">
                <h2 className="text-sm font-bold uppercase text-zinc-300">Add Team / CSV Import</h2>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    value={newTeamName}
                    onChange={(e) => setNewTeamName(e.target.value)}
                    placeholder="Team Name"
                    className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                  />
                  <input
                    value={newTeamCode}
                    onChange={(e) => setNewTeamCode(e.target.value)}
                    placeholder="Code (T13)"
                    className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-mono"
                  />
                  <input
                    value={newTeamLeader}
                    onChange={(e) => setNewTeamLeader(e.target.value)}
                    placeholder="Leader"
                    className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                  />
                </div>
                <button
                  onClick={async () => {
                    const res = await callAdmin('create_team', {
                      name: newTeamName,
                      code: newTeamCode,
                      leader_name: newTeamLeader,
                    });
                    if (res.ok) {
                      setGeneratedCreds((prev) => [...prev, { name: newTeamName, code: res.code, pin: res.pin }]);
                      setNewTeamName('');
                      setNewTeamCode('');
                      setNewTeamLeader('');
                    }
                  }}
                  className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950"
                >
                  Create Team (Auto-PIN)
                </button>

                <textarea
                  rows={2}
                  value={csvTeams}
                  onChange={(e) => setCsvTeams(e.target.value)}
                  placeholder="CSV: TeamName, Leader, Members, QuizScore"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                />
                <button
                  onClick={async () => {
                    const res = await callAdmin('import_teams_csv', { csv: csvTeams });
                    if (res.created) setGeneratedCreds((prev) => [...prev, ...res.created]);
                    setCsvTeams('');
                  }}
                  className="rounded-xl border border-zinc-700 px-4 py-2 text-xs font-semibold"
                >
                  Import CSV
                </button>
              </div>

              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-3">
                <h2 className="text-sm font-bold uppercase text-zinc-300">Adjust Team Balance (Ledger)</h2>
                <select
                  value={adjTeamId}
                  onChange={(e) => setAdjTeamId(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                >
                  <option value="">Select team...</option>
                  {extra.teams.map((t) => (
                    <option key={t.id} value={t.id}>{t.code} · {t.name} ({formatDC(t.balance)})</option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    value={adjDelta}
                    onChange={(e) => setAdjDelta(e.target.value)}
                    placeholder="Delta (+/- e.g. 500 or -500)"
                    className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs"
                  />
                  <input
                    value={adjNote}
                    onChange={(e) => setAdjNote(e.target.value)}
                    placeholder="Mandatory reason..."
                    className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                  />
                </div>
                <button
                  onClick={() => callAdmin('adjust_balance', { team_id: adjTeamId, delta: Number(adjDelta), note: adjNote })}
                  className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950"
                >
                  Apply Ledger Adjustment
                </button>
              </div>
            </div>

            {generatedCreds.length > 0 && (
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-emerald-300">Generated Credentials (Print / Save Now)</p>
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1 text-xs text-emerald-300 underline"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print Sheet
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                  {generatedCreds.map((c, i) => (
                    <div key={i} className="rounded bg-zinc-950 p-2">
                      {c.name}: <strong>{c.code}</strong> / PIN <strong>{c.pin}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-800 text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Team</th>
                    <th className="px-4 py-3">Balance</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {extra.teams.map((t) => {
                    const isEditing = editingTeamId === t.id;
                    const isConfirmingDelete = confirmDeleteTeamId === t.id;
                    return (
                      <tr key={t.id}>
                        <td className="px-4 py-2.5 font-mono font-bold text-amber-400">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editTeamForm.code}
                              onChange={(e) =>
                                setEditTeamForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))
                              }
                              className="w-20 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono text-xs text-white"
                            />
                          ) : (
                            t.code
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-white">
                          {isEditing ? (
                            <div className="space-y-1.5">
                              <input
                                type="text"
                                value={editTeamForm.name}
                                onChange={(e) => setEditTeamForm((f) => ({ ...f, name: e.target.value }))}
                                placeholder="Team name"
                                className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-white"
                              />
                              <div className="flex gap-1.5">
                                <input
                                  type="text"
                                  value={editTeamForm.leader_name}
                                  onChange={(e) =>
                                    setEditTeamForm((f) => ({ ...f, leader_name: e.target.value }))
                                  }
                                  placeholder="Leader"
                                  className="w-1/2 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-200"
                                />
                                <input
                                  type="text"
                                  value={editTeamForm.members}
                                  onChange={(e) =>
                                    setEditTeamForm((f) => ({ ...f, members: e.target.value }))
                                  }
                                  placeholder="Members"
                                  className="w-1/2 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-200"
                                />
                              </div>
                            </div>
                          ) : (
                            <div>
                              <p>{t.name}</p>
                              {(t.leader_name || t.members) && (
                                <p className="text-[11px] font-normal text-zinc-500">
                                  {t.leader_name}
                                  {t.leader_name && t.members ? ' · ' : ''}
                                  {t.members}
                                </p>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-mono font-bold">{formatDC(t.balance)}</td>
                        <td className="px-4 py-2.5">{t.status}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {isEditing ? (
                              <>
                                {!confirmSaveEditTeam ? (
                                  <button
                                    onClick={() => setConfirmSaveEditTeam(true)}
                                    className="rounded bg-[#E2D9C8] px-2.5 py-1 text-xs font-semibold text-zinc-950 hover:bg-[#D5CBBA]"
                                  >
                                    Save
                                  </button>
                                ) : (
                                  <button
                                    onClick={async () => {
                                      const res = await callAdmin('update_team', {
                                        team_id: t.id,
                                        code: editTeamForm.code,
                                        name: editTeamForm.name,
                                        leader_name: editTeamForm.leader_name,
                                        members: editTeamForm.members,
                                      });
                                      if (res?.ok) {
                                        setEditingTeamId(null);
                                        setConfirmSaveEditTeam(false);
                                      }
                                    }}
                                    className="rounded bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                                  >
                                    Confirm Save
                                  </button>
                                )}
                                <button
                                  onClick={() => {
                                    setEditingTeamId(null);
                                    setConfirmSaveEditTeam(false);
                                  }}
                                  className="rounded border border-zinc-700 px-2 py-1 text-zinc-300 hover:text-white"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : isConfirmingDelete ? (
                              <>
                                <button
                                  onClick={async () => {
                                    await callAdmin('delete_team', { team_id: t.id });
                                    setConfirmDeleteTeamId(null);
                                  }}
                                  className="rounded bg-rose-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-400"
                                >
                                  Confirm Delete
                                </button>
                                <button
                                  onClick={() => setConfirmDeleteTeamId(null)}
                                  className="rounded border border-zinc-700 px-2 py-1 text-zinc-300 hover:text-white"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  onClick={() => {
                                    setConfirmDeleteTeamId(null);
                                    setConfirmSaveEditTeam(false);
                                    setEditingTeamId(t.id);
                                    setEditTeamForm({
                                      code: t.code,
                                      name: t.name,
                                      leader_name: t.leader_name || '',
                                      members: t.members || '',
                                    });
                                  }}
                                  className="rounded border border-zinc-700 px-2 py-1 hover:border-zinc-500"
                                >
                                  Edit
                                </button>
                                <button
                                  onClick={async () => {
                                    const r = await callAdmin('regenerate_pin', { team_id: t.id });
                                    if (r.pin) setGeneratedCreds((prev) => [...prev, { name: t.name, code: r.code, pin: r.pin }]);
                                  }}
                                  className="rounded border border-zinc-700 px-2 py-1 hover:border-zinc-500"
                                >
                                  New PIN
                                </button>
                                <button
                                  onClick={() =>
                                    callAdmin('update_team', {
                                      team_id: t.id,
                                      status: t.status === 'active' ? 'disabled' : 'active',
                                    })
                                  }
                                  className="rounded border border-zinc-700 px-2 py-1 hover:border-zinc-500"
                                >
                                  {t.status === 'active' ? 'Disable' : 'Enable'}
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingTeamId(null);
                                    setConfirmDeleteTeamId(t.id);
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-rose-300 hover:bg-rose-500/20"
                                >
                                  <Trash2 className="h-3 w-3" /> Delete
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB E: JUDGING & RESULTS */}
        {tab === 'judging' && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
              <h2 className="text-sm font-bold uppercase text-zinc-300">Round 3 & 4 Controls</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => callAdmin('lock_submission', { all: true, locked: true })}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300"
                >
                  <Lock className="h-3.5 w-3.5" /> Lock All Submissions
                </button>
                <button
                  onClick={() => callAdmin('lock_submission', { all: true, locked: false })}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-semibold"
                >
                  <Unlock className="h-3.5 w-3.5" /> Unlock All
                </button>
                <button
                  onClick={() => callAdmin('set_presentation_order', { mode: 'random' })}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-zinc-950"
                >
                  <Shuffle className="h-3.5 w-3.5" /> Draw Presentation Order
                </button>
              </div>

              {extra.presentation_order.length > 0 && (
                <div className="space-y-1.5 pt-2">
                  <p className="text-xs font-semibold text-zinc-400">Presentation Queue (5 min each)</p>
                  {extra.presentation_order.map((slot) => {
                    const tm = extra.teams.find((t) => t.id === slot.team_id);
                    return (
                      <div key={slot.team_id} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs">
                        <span>#{slot.position} · {tm?.name} ({slot.status})</span>
                        <button
                          onClick={() => callAdmin('control_presentation', { op: 'start_team', team_id: slot.team_id })}
                          className="text-amber-400 font-semibold hover:underline"
                        >
                          Start 5m Timer
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="pt-3 border-t border-zinc-800 space-y-2">
                <p className="text-xs font-semibold text-zinc-400">Create Judge</p>
                <div className="flex gap-2">
                  <input
                    value={newJudgeName}
                    onChange={(e) => setNewJudgeName(e.target.value)}
                    placeholder="Judge Name"
                    className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                  />
                  <input
                    value={newJudgeCode}
                    onChange={(e) => setNewJudgeCode(e.target.value)}
                    placeholder="J03"
                    className="w-24 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs"
                  />
                  <button
                    onClick={async () => {
                      const r = await callAdmin('create_judge', { name: newJudgeName, code: newJudgeCode });
                      if (r.pin) setGeneratedCreds((prev) => [...prev, { name: newJudgeName, code: r.code, pin: r.pin }]);
                      setNewJudgeName('');
                      setNewJudgeCode('');
                    }}
                    className="rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-zinc-950"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase text-zinc-300">Leaderboard & Reveal</h2>
                <div className="flex gap-2">
                  <button
                    onClick={() => callAdmin('reveal_next_rank')}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-zinc-950"
                  >
                    Reveal Next Rank ({st.revealed_rank_count})
                  </button>
                  <button
                    onClick={() => callAdmin('publish_results', { published: !st.results_published })}
                    className="rounded-lg border border-emerald-500/40 px-3 py-1.5 text-xs font-semibold text-emerald-300"
                  >
                    {st.results_published ? 'Unpublish' : 'Publish All'}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {extra.leaderboard.map((row) => (
                  <div key={row.team_id} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs">
                    <span>
                      <strong className="text-amber-400 mr-2">#{row.rank}</strong>
                      {row.team_name}
                    </span>
                    <span className="font-mono font-bold text-emerald-400">{row.total_score} / 100</span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-zinc-800 space-y-2">
                <p className="text-xs font-semibold text-zinc-400">Override Final Score</p>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={overrideTeamId}
                    onChange={(e) => setOverrideTeamId(e.target.value)}
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-xs"
                  >
                    <option value="">Team...</option>
                    {extra.teams.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    value={overrideScore}
                    onChange={(e) => setOverrideScore(e.target.value)}
                    placeholder="Score"
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 font-mono text-xs"
                  />
                  <input
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="Reason"
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-xs"
                  />
                </div>
                <button
                  onClick={() =>
                    callAdmin('override_score', {
                      team_id: overrideTeamId,
                      score: Number(overrideScore),
                      reason: overrideReason,
                    })
                  }
                  className="rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs font-semibold text-amber-300"
                >
                  Apply Score Override
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB F: SAFETY & SETTINGS */}
        {tab === 'safety' && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
              <h2 className="text-sm font-bold uppercase text-zinc-300">Practice Mode & Bot Load Test</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => callAdmin('toggle_practice_mode', { enable: !extra.practice_mode })}
                  className={`rounded-xl px-4 py-2.5 text-xs font-bold ${
                    extra.practice_mode
                      ? 'bg-rose-500 text-white'
                      : 'bg-amber-500 text-zinc-950'
                  }`}
                >
                  {extra.practice_mode ? 'Exit Practice Mode & Restore' : 'Enter Practice Mode'}
                </button>
                <button
                  onClick={() => callAdmin('simulate_bots')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-xs font-semibold"
                >
                  <Bot className="h-4 w-4 text-amber-400" /> Simulate 12 Bots Bidding
                </button>
                <a
                  href="/api/admin?mode=export"
                  download="tech-auction-export.json"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-xs font-semibold"
                >
                  <Download className="h-4 w-4" /> Export JSON
                </a>
              </div>

              <div className="pt-3 border-t border-zinc-800 space-y-2">
                <h3 className="text-xs font-bold uppercase text-zinc-400">Snapshots & Restore</h3>
                <div className="flex gap-2">
                  <input
                    value={snapLabel}
                    onChange={(e) => setSnapLabel(e.target.value)}
                    placeholder="Snapshot label..."
                    className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                  />
                  <button
                    onClick={() => {
                      callAdmin('create_snapshot', { label: snapLabel || 'Manual snapshot' });
                      setSnapLabel('');
                    }}
                    className="rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-zinc-950"
                  >
                    Save Snapshot
                  </button>
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {extra.snapshots.map((s) => (
                    <div key={s.id} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs">
                      <span>{s.label}</span>
                      <button
                        onClick={() => {
                          if (confirm(`Restore snapshot "${s.label}"?`)) {
                            callAdmin('restore_snapshot', { snapshot_id: s.id });
                          }
                        }}
                        className="text-amber-400 font-semibold hover:underline"
                      >
                        Restore
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-rose-500/30 space-y-2">
                <p className="text-xs font-bold text-rose-400">Danger Zone: Reset Event</p>
                <div className="flex gap-2">
                  <input
                    value={resetConfirm}
                    onChange={(e) => setResetConfirm(e.target.value)}
                    placeholder='Type "RESET" to confirm'
                    className="flex-1 rounded-lg border border-rose-500/40 bg-zinc-950 px-3 py-2 text-xs"
                  />
                  <button
                    onClick={() => {
                      callAdmin('reset_event', { confirm: resetConfirm, with_demo_teams: true });
                      setResetConfirm('');
                    }}
                    className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white"
                  >
                    Reset Event
                  </button>
                </div>
              </div>
            </div>

            {/* Audit Log */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-3">
              <h2 className="text-sm font-bold uppercase text-zinc-300">Audit Log</h2>
              <div className="space-y-1.5 max-h-[420px] overflow-y-auto">
                {extra.audit_log.map((log) => (
                  <div key={log.id} className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs">
                    <div className="flex justify-between text-zinc-400">
                      <span className="font-semibold text-amber-400">{log.action}</span>
                      <span>{log.actor}</span>
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-zinc-500 truncate">
                      {JSON.stringify(log.payload)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Add Lot NOW Modal */}
      {showAddLot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 space-y-4">
            <h3 className="text-lg font-bold text-white">Add Lot NOW</h3>
            <input
              value={newLotName}
              onChange={(e) => setNewLotName(e.target.value)}
              placeholder="Lot Name (e.g. FastAPI)"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={newLotType}
                onChange={(e) => setNewLotType(e.target.value as 'tech' | 'envelope')}
                className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-xs"
              >
                <option value="tech">Technology</option>
                <option value="envelope">Mystery Envelope</option>
              </select>
              <input
                type="number"
                value={newLotPrice}
                onChange={(e) => setNewLotPrice(e.target.value)}
                placeholder="Base Price"
                className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 font-mono text-xs"
              />
            </div>
            {newLotType === 'tech' ? (
              <input
                value={newLotCat}
                onChange={(e) => setNewLotCat(e.target.value)}
                placeholder="Category"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm"
              />
            ) : (
              <div className="space-y-2">
                <select
                  value={envKind}
                  onChange={(e) => setEnvKind(e.target.value as 'advantage' | 'disadvantage')}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                >
                  <option value="advantage">Advantage</option>
                  <option value="disadvantage">Disadvantage</option>
                </select>
                <input
                  value={envTitle}
                  onChange={(e) => setEnvTitle(e.target.value)}
                  placeholder="Effect Title"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                />
                <textarea
                  rows={2}
                  value={envText}
                  onChange={(e) => setEnvText(e.target.value)}
                  placeholder="Effect Description"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs"
                />
              </div>
            )}
            <select
              value={newLotPlace}
              onChange={(e) => setNewLotPlace(e.target.value as 'now' | 'next' | 'end')}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-xs"
            >
              <option value="now">Put LIVE immediately</option>
              <option value="next">Add as NEXT in queue</option>
              <option value="end">Add to END of queue</option>
            </select>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowAddLot(false)}
                className="rounded-xl border border-zinc-700 px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await callHost('add_lot_now', {
                    name: newLotName,
                    type: newLotType,
                    category: newLotCat,
                    base_price: Number(newLotPrice),
                    placement: newLotPlace,
                    envelope_kind: envKind,
                    effect_title: envTitle,
                    effect_text: envText,
                  });
                  setShowAddLot(false);
                  setNewLotName('');
                }}
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950"
              >
                Create Lot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
