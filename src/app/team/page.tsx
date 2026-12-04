'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Gavel,
  Volume2,
  VolumeX,
  LogOut,
  CheckCircle2,
  Sparkles,
  AlertTriangle,
  Clock,
  Send,
  Trophy,
} from 'lucide-react';
import { useAuctionState } from '@/lib/useAuctionState';
import { formatCountdown, formatDC, PHASE_LABELS } from '@/lib/format';
import { ConnectionBadge } from '@/components/ConnectionBadge';
import { playTone } from '@/lib/sound';
import { SessionPayload } from '@/lib/types';

export default function TeamDashboardPage() {
  const router = useRouter();
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const { state, connectionStatus, serverNowMs, refresh } = useAuctionState({ role: 'team' });

  const [muted, setMuted] = useState(false);
  const [customAmount, setCustomAmount] = useState('');
  const [pendingBidAmount, setPendingBidAmount] = useState<number | null>(null);
  const [bidFeedback, setBidFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [bidding, setBidding] = useState(false);
  const [activeTab, setActiveTab] = useState<'inventory' | 'bids' | 'queue' | 'teams'>('inventory');

  // Round 3 Submission state
  const [repoUrl, setRepoUrl] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [description, setDescription] = useState('');
  const [techNotes, setTechNotes] = useState<Record<string, string>>({});
  const [subLocked, setSubLocked] = useState(false);
  const [subSavedMsg, setSubSavedMsg] = useState('');

  const lastBidIdRef = useRef<string | null>(null);

  useEffect(() => {
    fetch('/api/auth/session?role=team')
      .then((r) => r.json())
      .then((d) => {
        if (!d.session || d.session.role !== 'team') {
          router.replace('/login');
        } else {
          setSession(d.session);
          setAuthChecked(true);
        }
      })
      .catch(() => router.replace('/login'));
  }, [router]);

  // Load submission when in build phase or on mount
  useEffect(() => {
    if (!authChecked) return;
    fetch('/api/team/submission')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.submission) {
          setRepoUrl(d.submission.repo_url || '');
          setDemoUrl(d.submission.demo_url || '');
          setDescription(d.submission.description || '');
          setTechNotes(d.submission.tech_notes || {});
          setSubLocked(Boolean(d.submission.locked));
        }
      })
      .catch(() => {});
  }, [authChecked]);

  // Sound cues on new bid or sold
  useEffect(() => {
    if (!state) return;
    const topBid = state.recent_bids[0];
    if (topBid && topBid.id !== lastBidIdRef.current) {
      if (lastBidIdRef.current !== null) {
        playTone('bid', muted);
      }
      lastBidIdRef.current = topBid.id;
    }
    if (state.auction_state.status === 'closing') {
      playTone('sold', muted);
    }
  }, [state, muted]);

  const myTeam = useMemo(
    () =>
      state?.teams.find(
        (t) => t.id === session?.id || (session?.code && t.code === session.code)
      ) ?? null,
    [state, session]
  );

  const effectiveTeamId = myTeam?.id ?? session?.id;

  const myLots = useMemo(
    () => (state?.lots ?? []).filter((l) => l.sold_to_team === effectiveTeamId && l.status === 'sold'),
    [state, effectiveTeamId]
  );

  const myTechs = useMemo(() => myLots.filter((l) => l.type === 'tech'), [myLots]);
  const myEnvelopes = useMemo(() => myLots.filter((l) => l.type === 'envelope'), [myLots]);

  const st = state?.auction_state;
  const lot = state?.current_lot ?? null;
  const settings = state?.settings;

  const isLeading = Boolean(st?.leading_team_id && st.leading_team_id === effectiveTeamId);
  const leadingTeamName =
    state?.teams.find((t) => t.id === st?.leading_team_id)?.name ?? 'No bids yet';

  const minValidBid = useMemo(() => {
    if (!lot || !st || !settings) return 0;
    return st.leading_team_id === null
      ? Math.max(lot.base_price, 1)
      : st.current_bid + settings.min_increment;
  }, [lot, st, settings]);

  const lotRemainingMs =
    st?.status === 'paused'
      ? st.paused_remaining_ms ?? 0
      : st?.timer_ends_at
      ? Math.max(0, new Date(st.timer_ends_at).getTime() - serverNowMs)
      : 0;

  const round3RemainingMs =
    st?.round3_paused_remaining_ms !== null && st?.round3_paused_remaining_ms !== undefined
      ? st.round3_paused_remaining_ms
      : st?.round3_ends_at
      ? Math.max(0, new Date(st.round3_ends_at).getTime() - serverNowMs)
      : 0;

  const disabledReason = useMemo(() => {
    if (!st || !lot || !myTeam || !settings) return 'Waiting for auction';
    if (st.phase !== 'auction') return 'Auction is not active';
    if (!['live', 'going_once', 'going_twice'].includes(st.status)) {
      return `Bidding is ${st.status}`;
    }
    if (myTeam.status !== 'active') return 'Team is disabled by Admin';
    if (settings.prevent_self_outbid && isLeading) return 'You are already leading';
    if (myTeam.balance < minValidBid) return 'Insufficient Demi Cash';
    return null;
  }, [st, lot, myTeam, settings, isLeading, minValidBid]);

  // Clear pending bid confirmation if lot changes, bidding is disabled, or someone outbids the pending amount
  useEffect(() => {
    setPendingBidAmount(null);
  }, [lot?.id, disabledReason]);

  useEffect(() => {
    if (pendingBidAmount !== null && pendingBidAmount < minValidBid) {
      setPendingBidAmount(null);
    }
  }, [pendingBidAmount, minValidBid]);

  function requestBidConfirmation(amount: number) {
    if (!lot || bidding || disabledReason) return;
    if (!Number.isFinite(amount) || amount < minValidBid) {
      setBidFeedback({ type: 'err', text: `Minimum valid bid is ${formatDC(minValidBid)}` });
      return;
    }
    if (myTeam && amount > myTeam.balance) {
      setBidFeedback({ type: 'err', text: 'Insufficient Demi Cash for this bid' });
      return;
    }
    setBidFeedback(null);
    setPendingBidAmount(amount);
  }

  async function placeBid(amount: number) {
    if (!lot || bidding || disabledReason) return;
    setBidding(true);
    setBidFeedback(null);
    const idempotencyKey = `${session?.id}-${lot.id}-${amount}-${Date.now()}`;
    try {
      const res = await fetch('/api/bid', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lot_id: lot.id,
          amount,
          idempotency_key: idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        playTone('error', muted);
        setBidFeedback({ type: 'err', text: data.error || 'Bid rejected' });
      } else {
        setBidFeedback({ type: 'ok', text: `Bid accepted: ${formatDC(amount)}` });
        setCustomAmount('');
        refresh();
      }
    } catch {
      setBidFeedback({ type: 'err', text: 'Network error placing bid' });
    } finally {
      setPendingBidAmount(null);
      setBidding(false);
    }
  }

  async function saveSubmission(e: React.FormEvent) {
    e.preventDefault();
    setSubSavedMsg('');
    const res = await fetch('/api/team/submission', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repo_url: repoUrl,
        demo_url: demoUrl,
        description,
        tech_notes: techNotes,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setSubSavedMsg('Submission saved!');
    } else {
      setSubSavedMsg(d.error || 'Failed to save');
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'team' }),
    });
    router.push('/login');
  }

  if (!authChecked || !state || !st) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090B] text-zinc-400 text-sm">
        Loading team arena...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 pb-16">
      {/* Offline Banner */}
      {connectionStatus === 'disconnected' && (
        <div className="bg-rose-600 px-4 py-2 text-center text-xs font-bold text-white">
          Connection lost — attempting to reconnect (2s fallback polling active).
        </div>
      )}

      {/* Broadcast Banner */}
      {st.broadcast_message && (
        <div className="border-b border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-center text-sm font-semibold text-amber-200">
          {st.broadcast_message}
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-[#24242A] bg-[#09090B]/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="rounded bg-[#18181C] border border-[#24242A] px-2 py-0.5 font-mono text-xs font-medium text-[#E2D9C8]">
                {myTeam?.code}
              </span>
              <h1 className="truncate text-base font-semibold text-white">{myTeam?.name}</h1>
            </div>
            <p className="text-[11px] text-zinc-500">
              {PHASE_LABELS[st.phase] || st.phase}
              {state.practice_mode && ' · PRACTICE MODE'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="rounded-lg border border-[#24242A] bg-[#121215] px-3.5 py-1.5 text-right">
              <p className="text-[10px] uppercase tracking-wider text-zinc-500">Balance</p>
              <p className="font-mono text-sm sm:text-base font-semibold text-[#E2D9C8] tabular-nums">
                {formatDC(myTeam?.balance)}
              </p>
            </div>
            <ConnectionBadge status={connectionStatus} />
            <button
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              className="rounded-lg border border-[#24242A] bg-[#121215] p-2 text-zinc-400 hover:text-white transition-colors"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              onClick={handleLogout}
              aria-label="Logout"
              className="rounded-lg border border-[#24242A] bg-[#121215] p-2 text-zinc-400 hover:text-white transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 space-y-6">
        {/* PRE-EVENT */}
        {st.phase === 'pre_event' && (
          <div className="rounded-xl border border-[#24242A] bg-[#121215] p-8 text-center">
            <Gavel className="mx-auto h-8 w-8 text-[#E2D9C8]" />
            <h2 className="mt-4 text-xl font-semibold text-white">Waiting for Auction to Begin</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Your wallet is provisioned with <span className="font-mono text-[#E2D9C8]">{formatDC(myTeam?.balance)}</span>.
              Lots will appear automatically when the auctioneer opens Round 2.
            </p>
          </div>
        )}

        {/* ROUND 2: AUCTION */}
        {st.phase === 'auction' && (
          <>
            {lot ? (
              <div className="rounded-xl border border-[#24242A] bg-[#121215] p-6 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md border border-[#24242A] bg-[#18181C] px-2.5 py-0.5 text-xs font-medium text-zinc-300">
                        {lot.type === 'envelope' ? 'Mystery Envelope' : lot.category}
                      </span>
                      {st.status === 'going_once' && (
                        <span className="rounded-md border border-[#363640] bg-[#18181C] px-2.5 py-0.5 text-xs font-semibold text-[#E2D9C8] tracking-wider uppercase">
                          Going Once
                        </span>
                      )}
                      {st.status === 'going_twice' && (
                        <span className="rounded-md border border-[#482D2D] bg-[#1C1414] px-2.5 py-0.5 text-xs font-semibold text-[#C47979] tracking-wider uppercase">
                          Going Twice
                        </span>
                      )}
                      {st.status === 'paused' && (
                        <span className="rounded-md border border-[#24242A] bg-[#18181C] px-2.5 py-0.5 text-xs font-medium text-zinc-400">
                          Paused
                        </span>
                      )}
                      {st.status === 'closing' && (
                        <span className="rounded-md border border-[#24242A] bg-[#18181C] px-2.5 py-0.5 text-xs font-semibold text-[#92A895] uppercase tracking-wider">
                          Sold
                        </span>
                      )}
                    </div>
                    <h2 className="mt-3 text-2xl sm:text-3xl font-semibold text-white">
                      {lot.name}
                    </h2>
                    {lot.description && (
                      <p className="mt-1 text-sm text-zinc-400">{lot.description}</p>
                    )}
                  </div>

                  {/* Countdown */}
                  <div className="rounded-lg border border-[#24242A] bg-[#09090B] px-4 py-2 text-center min-w-[90px]">
                    <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-medium">Timer</p>
                    <p
                      className={`font-mono text-xl font-semibold tabular-nums mt-0.5 ${
                        lotRemainingMs > 0 && lotRemainingMs <= 10000
                          ? 'text-[#C47979]'
                          : 'text-[#A3B8CC]'
                      }`}
                    >
                      {formatCountdown(lotRemainingMs)}
                    </p>
                  </div>
                </div>

                {/* Current Bid & Leader */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-[#24242A] bg-[#09090B] p-4">
                    <p className="text-xs text-zinc-500 font-medium">
                      {st.leading_team_id ? 'Current Leading Bid' : 'Opening Base Price'}
                    </p>
                    <p className="mt-1 font-mono text-3xl font-semibold text-[#E2D9C8] tabular-nums">
                      {formatDC(st.current_bid)}
                    </p>
                  </div>

                  <div
                    className={`rounded-lg border p-4 ${
                      isLeading
                        ? 'border-[#92A895]/40 bg-[#121814]'
                        : 'border-[#24242A] bg-[#09090B]'
                    }`}
                  >
                    <p className="text-xs text-zinc-500 font-medium">Leading Team</p>
                    <p className="mt-1 text-lg font-semibold text-white flex items-center gap-2">
                      {isLeading && <CheckCircle2 className="h-4 w-4 text-[#92A895]" />}
                      {isLeading ? 'You are leading' : leadingTeamName}
                    </p>
                  </div>
                </div>

                {/* Bidding Controls */}
                <div className="space-y-3">
                  {pendingBidAmount !== null ? (
                    <div className="rounded-xl border border-[#E2D9C8]/40 bg-[#18181C] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs uppercase tracking-wider text-zinc-400">Confirm Bid</p>
                          <p className="mt-0.5 text-sm text-white">
                            Place <span className="font-mono font-semibold text-[#E2D9C8]">{formatDC(pendingBidAmount)}</span> on{' '}
                            <span className="font-semibold">{lot.name}</span>?
                          </p>
                        </div>
                        {myTeam && (
                          <p className="text-xs text-zinc-400 font-mono tabular-nums">
                            Balance if won: {formatDC(myTeam.balance - pendingBidAmount)}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2.5">
                        <button
                          type="button"
                          disabled={bidding}
                          onClick={() => placeBid(pendingBidAmount)}
                          className="flex-1 rounded-lg bg-[#E2D9C8] px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-[#D5CBBA] disabled:opacity-50 transition-colors"
                        >
                          {bidding ? 'Placing Bid...' : `Confirm ${formatDC(pendingBidAmount)}`}
                        </button>
                        <button
                          type="button"
                          disabled={bidding}
                          onClick={() => setPendingBidAmount(null)}
                          className="rounded-lg border border-[#24242A] bg-[#09090B] px-5 py-2.5 text-sm font-medium text-zinc-300 hover:border-zinc-500 hover:text-white disabled:opacity-50 transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <button
                          type="button"
                          disabled={Boolean(disabledReason) || bidding}
                          onClick={() => requestBidConfirmation(minValidBid)}
                          className="rounded-lg bg-[#E2D9C8] px-4 py-3 text-sm font-medium text-zinc-950 hover:bg-[#D5CBBA] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          Bid Min ({formatDC(minValidBid)})
                        </button>
                        {(settings?.quick_bid_increments ?? [100, 250, 500]).map((inc) => {
                          const target =
                            st.leading_team_id === null
                              ? lot.base_price + inc
                              : st.current_bid + inc;
                          const tooHigh = (myTeam?.balance ?? 0) < target;
                          return (
                            <button
                              key={inc}
                              type="button"
                              disabled={Boolean(disabledReason) || tooHigh || bidding}
                              onClick={() => requestBidConfirmation(target)}
                              className="rounded-lg border border-[#24242A] bg-[#18181C] px-4 py-3 font-mono text-sm font-medium text-zinc-200 hover:border-zinc-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                            >
                              +{inc} ({formatDC(target)})
                            </button>
                          );
                        })}
                      </div>

                      {/* Custom Amount */}
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={minValidBid}
                          step={50}
                          value={customAmount}
                          onChange={(e) => setCustomAmount(e.target.value)}
                          placeholder={`Custom bid (min ${minValidBid} DC)`}
                          className="flex-1 rounded-lg border border-[#24242A] bg-[#09090B] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-zinc-600 focus:border-zinc-500 focus:outline-none transition-colors"
                        />
                        <button
                          type="button"
                          disabled={Boolean(disabledReason) || bidding || !customAmount}
                          onClick={() => requestBidConfirmation(Number(customAmount))}
                          className="rounded-lg border border-[#24242A] bg-[#18181C] px-5 py-2.5 text-sm font-medium text-[#E2D9C8] hover:border-zinc-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          Place Custom Bid
                        </button>
                      </div>
                    </>
                  )}

                  {disabledReason && (
                    <p className="text-xs font-medium text-zinc-400">{disabledReason}</p>
                  )}

                  {bidFeedback && (
                    <div
                      className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
                        bidFeedback.type === 'ok'
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                          : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                      }`}
                    >
                      {bidFeedback.text}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-8 text-center">
                <p className="text-base font-semibold text-zinc-200">
                  Waiting for the Host to start the next lot...
                </p>
              </div>
            )}
          </>
        )}

        {/* ROUND 3: BUILD & SUBMISSION */}
        {st.phase === 'build' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-400">
                  Round 3 · Project Build
                </p>
                <h2 className="mt-1 text-2xl font-bold text-white">Build Your MVP</h2>
                <p className="text-sm text-zinc-400">
                  Meaningfully integrate every technology you won below.
                </p>
              </div>
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 px-5 py-3 text-center">
                <p className="text-[11px] text-zinc-500 flex items-center justify-center gap-1">
                  <Clock className="h-3 w-3" /> Time Remaining
                </p>
                <p className="font-mono text-3xl font-bold text-emerald-400 tabular-nums">
                  {formatCountdown(round3RemainingMs)}
                </p>
              </div>
            </div>

            {/* Pinned Envelopes */}
            {myEnvelopes.length > 0 && (
              <div className="space-y-2">
                {myEnvelopes.map((env) => {
                  const sec = state.envelope_secrets.find((s) => s.lot_id === env.id);
                  return (
                    <div
                      key={env.id}
                      className={`rounded-xl border p-4 ${
                        sec?.kind === 'advantage'
                          ? 'border-emerald-500/40 bg-emerald-500/10'
                          : 'border-rose-500/40 bg-rose-500/10'
                      }`}
                    >
                      <p className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                        {sec?.kind === 'advantage' ? (
                          <Sparkles className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-rose-400" />
                        )}
                        {env.name}: {sec?.effect_title || 'Effect'}
                      </p>
                      <p className="mt-1 text-sm text-zinc-200">{sec?.effect_text}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Submission Form */}
            <form
              onSubmit={saveSubmission}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">Project Submission</h3>
                {subLocked && (
                  <span className="rounded bg-rose-500/15 px-2.5 py-1 text-xs font-semibold text-rose-300">
                    Locked by Admin
                  </span>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    GitHub / Repo URL
                  </label>
                  <input
                    type="url"
                    disabled={subLocked}
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    placeholder="https://github.com/..."
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">
                    Demo / Video URL
                  </label>
                  <input
                    type="url"
                    disabled={subLocked}
                    value={demoUrl}
                    onChange={(e) => setDemoUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white disabled:opacity-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">
                  Project Description
                </label>
                <textarea
                  rows={3}
                  disabled={subLocked}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What problem does your MVP solve?"
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white disabled:opacity-50"
                />
              </div>

              {myTechs.length > 0 && (
                <div className="space-y-3 pt-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Must-Use Technology Checklist ({myTechs.length})
                  </p>
                  {myTechs.map((tech) => (
                    <div key={tech.id}>
                      <label className="block text-xs font-medium text-zinc-300 mb-1">
                        How we used <span className="text-white font-semibold">{tech.name}</span>
                      </label>
                      <input
                        type="text"
                        disabled={subLocked}
                        value={techNotes[tech.name] || ''}
                        onChange={(e) =>
                          setTechNotes((prev) => ({ ...prev, [tech.name]: e.target.value }))
                        }
                        placeholder={`Describe ${tech.name}'s core role...`}
                        className="w-full rounded-lg border border-[#24242A] bg-[#09090B] px-3.5 py-2 text-sm text-white disabled:opacity-50"
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-[#92A895]">{subSavedMsg}</span>
                <button
                  type="submit"
                  disabled={subLocked}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#E2D9C8] px-5 py-2.5 text-sm font-medium text-zinc-950 hover:bg-[#D5CBBA] disabled:opacity-40 transition-colors"
                >
                  <Send className="h-4 w-4" />
                  Save Submission
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ROUND 4 & RESULTS */}
        {(st.phase === 'presentation' || st.phase === 'results') && (
          <div className="rounded-xl border border-[#24242A] bg-[#121215] p-6 text-center space-y-3">
            <Trophy className="mx-auto h-8 w-8 text-[#E2D9C8]" />
            <h2 className="text-xl font-semibold text-white">
              {st.phase === 'presentation' ? 'Round 4 · Presentations' : 'Final Results'}
            </h2>
            {st.presentation_team_id && (
              <p className="text-sm text-zinc-300">
                Currently Presenting:{' '}
                <span className="font-semibold text-white">
                  {state.teams.find((t) => t.id === st.presentation_team_id)?.name}
                </span>
              </p>
            )}
            {st.results_published && (
              <Link
                href="/results"
                className="inline-block rounded-lg bg-[#E2D9C8] px-5 py-2.5 text-sm font-medium text-zinc-950 hover:bg-[#D5CBBA] transition-colors"
              >
                View Leaderboard
              </Link>
            )}
          </div>
        )}

        {/* Clean 4-Tab Panel */}
        <section className="rounded-xl border border-[#24242A] bg-[#121215] overflow-hidden">
          <div className="flex border-b border-[#24242A] overflow-x-auto">
            {[
              { id: 'inventory', label: `My Inventory (${myLots.length})` },
              { id: 'bids', label: `Bid Feed (${state.recent_bids.length})` },
              { id: 'queue', label: 'Upcoming' },
              { id: 'teams', label: `Teams (${state.teams.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`px-4 py-3 text-xs font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-[#E2D9C8] text-[#E2D9C8] bg-[#18181C]'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-4 sm:p-5">
            {activeTab === 'inventory' && (
              <div className="space-y-3">
                {myLots.length === 0 ? (
                  <p className="text-sm text-zinc-500">No technologies or envelopes purchased yet.</p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {myLots.map((item) => {
                      const sec = state.envelope_secrets.find((s) => s.lot_id === item.id);
                      return (
                        <div
                          key={item.id}
                          className="rounded-lg border border-[#24242A] bg-[#09090B] p-3.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-white">{item.name}</span>
                            <span className="font-mono text-xs font-semibold text-[#E2D9C8]">
                              {formatDC(item.sold_price)}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-500 mt-0.5">{item.category}</p>
                          {sec && (
                            <div className="mt-2 rounded-md border border-[#24242A] bg-[#18181C] p-2.5 text-xs">
                              <p className="font-semibold text-[#E2D9C8]">
                                {sec.kind.toUpperCase()}: {sec.effect_title}
                              </p>
                              <p className="mt-0.5 text-zinc-300">{sec.effect_text}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'bids' && (
              <div className="space-y-2">
                {state.recent_bids.length === 0 ? (
                  <p className="text-sm text-zinc-500">No bids placed on the current lot yet.</p>
                ) : (
                  state.recent_bids.map((b) => {
                    const t = state.teams.find((tm) => tm.id === b.team_id);
                    return (
                      <div
                        key={b.id}
                        className="flex items-center justify-between rounded-lg border border-[#24242A] bg-[#09090B] px-3.5 py-2 text-xs"
                      >
                        <span className="font-medium text-zinc-200">
                          {t?.name || 'Team'}
                          {b.team_id === session?.id && (
                            <span className="ml-2 text-[10px] text-[#92A895]">(You)</span>
                          )}
                        </span>
                        <span className="font-mono font-semibold text-[#E2D9C8] tabular-nums">
                          {formatDC(b.amount)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {activeTab === 'queue' && (
              <div className="space-y-2">
                {!settings?.show_queue_public ? (
                  <p className="text-sm text-zinc-500">Queue preview is hidden by Admin.</p>
                ) : state.queue_preview.length === 0 ? (
                  <p className="text-sm text-zinc-500">No upcoming lots in queue.</p>
                ) : (
                  state.queue_preview.map((q, idx) => (
                    <div
                      key={q.id}
                      className="flex items-center justify-between rounded-lg border border-[#24242A] bg-[#09090B] px-3.5 py-2.5 text-xs"
                    >
                      <span className="text-zinc-200">
                        <span className="mr-2 font-mono text-xs text-zinc-500">#{idx + 1}</span>
                        {q.name}
                      </span>
                      <span className="text-xs text-zinc-500">{q.category}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            {activeTab === 'teams' && (
              <div className="grid gap-2 sm:grid-cols-2">
                {state.teams.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-lg border border-[#24242A] bg-[#09090B] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-medium text-zinc-100">
                        <span className="mr-1.5 font-mono text-xs text-zinc-500">{t.code}</span>
                        {t.name}
                      </p>
                      <p className="text-xs text-zinc-500 mt-0.5">{t.tech_count} technologies</p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#E2D9C8] tabular-nums">
                      {t.balance >= 0 ? formatDC(t.balance) : 'Hidden'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
