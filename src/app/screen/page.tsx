'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Lock, Volume2, VolumeX, Trophy } from 'lucide-react';
import { useAuctionState } from '@/lib/useAuctionState';
import { formatCountdown, formatDC, PHASE_LABELS } from '@/lib/format';
import { ConnectionBadge } from '@/components/ConnectionBadge';
import { AuctionBackdrop } from '@/components/AuctionBackdrop';
import { playTone } from '@/lib/sound';
import { LeaderboardEntry } from '@/lib/types';

function ProjectorScreenInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || undefined;
  const { state, connectionStatus, serverNowMs } = useAuctionState({
    view: 'screen',
    token,
  });

  const [muted, setMuted] = useState(true);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const lastBidIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!state) return;
    const topBid = state.recent_bids[0];
    if (topBid && topBid.id !== lastBidIdRef.current) {
      if (lastBidIdRef.current !== null) playTone('bid', muted);
      lastBidIdRef.current = topBid.id;
    }
    if (state.auction_state.status === 'closing') {
      playTone('sold', muted);
    }
    if (state.auction_state.phase === 'results') {
      fetch('/api/results')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.leaderboard) setLeaderboard(d.leaderboard);
        })
        .catch(() => {});
    }
  }, [state, muted]);

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090B] text-zinc-500 text-sm font-medium">
        Connecting to ROBOFIESTA Arena...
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

  const round3RemainingMs =
    st.round3_paused_remaining_ms !== null && st.round3_paused_remaining_ms !== undefined
      ? st.round3_paused_remaining_ms
      : st.round3_ends_at
      ? Math.max(0, new Date(st.round3_ends_at).getTime() - serverNowMs)
      : 0;

  const presRemainingMs =
    st.presentation_paused_remaining_ms !== null && st.presentation_paused_remaining_ms !== undefined
      ? st.presentation_paused_remaining_ms
      : st.presentation_ends_at
      ? Math.max(0, new Date(st.presentation_ends_at).getTime() - serverNowMs)
      : 0;

  const currentEnvSecret = lot
    ? state.envelope_secrets.find((e) => e.lot_id === lot.id)
    : undefined;

  return (
    <div className="relative min-h-screen flex flex-col bg-[#060411] text-[#F4F4F6] select-none">
      <AuctionBackdrop />
      {/* Full-screen Custom Announcement Overlay */}
      {st.broadcast_fullscreen && st.broadcast_message && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#09090B]/95 p-12 text-center backdrop-blur">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-zinc-400">
            ROBOFIESTA · TECH AUCTION
          </p>
          <h1 className="mt-6 max-w-4xl text-5xl sm:text-7xl font-semibold text-white leading-tight">
            {st.broadcast_message}
          </h1>
        </div>
      )}

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between border-b border-[#241D44] bg-[#070415]/85 px-10 py-4 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <img
            src="/images/robofiesta-logo.jpg"
            alt="ROBOFIESTA 26'"
            className="h-10 w-auto rounded-md border border-[#3B2E6B] object-cover"
          />
          <div className="border-l border-[#2D2454] pl-4">
            <img
              src="/images/tech-auction-wordmark.png"
              alt="TECH AUCTION"
              className="h-8 w-auto object-contain"
            />
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className="rounded-full border border-[#24242A] bg-[#121215] px-4 py-1.5 text-xs font-medium text-zinc-300">
            {PHASE_LABELS[st.phase] || st.phase}
          </span>
          <ConnectionBadge status={connectionStatus} />
          <button
            onClick={() => setMuted((m) => !m)}
            className="rounded-lg border border-[#24242A] bg-[#121215] p-2 text-zinc-400 hover:text-white transition-colors"
            title={muted ? 'Unmute audio cues' : 'Mute audio cues'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Non-fullscreen Broadcast Strip */}
      {!st.broadcast_fullscreen && st.broadcast_message && (
        <div className="border-b border-[#24242A] bg-[#121215] px-8 py-3 text-center text-sm font-medium text-[#E2D9C8]">
          {st.broadcast_message}
        </div>
      )}

      {/* Main Content */}
      <main className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 p-10">
        <div className={state.settings.show_balances_public ? 'lg:col-span-8 flex flex-col justify-center' : 'lg:col-span-12 flex flex-col justify-center'}>
          {/* PRE-EVENT */}
          {st.phase === 'pre_event' && (
            <div className="text-center space-y-6 max-w-3xl mx-auto">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#9B95B8]">
                RV Institute of Technology and Management · Bengaluru
              </p>
              <div className="flex justify-center py-2">
                <img
                  src="/images/tech-auction.gif"
                  onError={(e) => {
                    e.currentTarget.src = '/images/tech-auction-wordmark.png';
                  }}
                  alt="TECH AUCTION"
                  className="max-h-[280px] w-auto object-contain drop-shadow-[0_0_36px_rgba(72,229,226,0.35)] animate-pulse"
                />
              </div>
              <p className="text-xl text-[#C8C2E3] font-normal">
                10,000 Demi Cash Starting Wallet · 40 Technologies · 4 Mystery Envelopes
              </p>
            </div>
          )}

          {/* AUCTION */}
          {st.phase === 'auction' && (
            <>
              {lot ? (
                <div className="rounded-2xl border border-[#24242A] bg-[#121215] p-10 space-y-8">
                  <div className="flex items-start justify-between gap-6">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="rounded-md border border-[#24242A] bg-[#18181C] px-3 py-1 text-xs font-medium text-zinc-300">
                          {lot.type === 'envelope' ? 'MYSTERY ENVELOPE' : lot.category}
                        </span>
                        {st.status === 'going_once' && (
                          <span className="rounded-md border border-[#363640] bg-[#18181C] px-3.5 py-1 text-xs font-semibold text-[#E2D9C8] tracking-wider uppercase">
                            Going Once
                          </span>
                        )}
                        {st.status === 'going_twice' && (
                          <span className="rounded-md border border-[#482D2D] bg-[#1C1414] px-3.5 py-1 text-xs font-semibold text-[#C47979] tracking-wider uppercase">
                            Going Twice
                          </span>
                        )}
                        {st.status === 'paused' && (
                          <span className="rounded-md border border-[#24242A] bg-[#18181C] px-3 py-1 text-xs font-medium text-zinc-400">
                            Paused
                          </span>
                        )}
                      </div>

                      <h1 className="mt-5 text-5xl sm:text-6xl font-semibold tracking-tight text-white">
                        {lot.name}
                      </h1>
                    </div>

                    <div className="rounded-xl border border-[#24242A] bg-[#09090B] px-8 py-5 text-center">
                      <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500">Timer</p>
                      <p
                        className={`font-mono text-4xl sm:text-5xl font-semibold tabular-nums mt-1 ${
                          lotRemainingMs > 0 && lotRemainingMs <= 10000
                            ? 'text-[#C47979]'
                            : 'text-[#A3B8CC]'
                        }`}
                      >
                        {formatCountdown(lotRemainingMs)}
                      </p>
                    </div>
                  </div>

                  {/* Mystery Envelope Sealed Visual */}
                  {lot.type === 'envelope' && st.status !== 'closing' && (
                    <div className="flex items-center gap-4 rounded-xl border border-[#24242A] bg-[#18181C] p-6">
                      <Lock className="h-6 w-6 text-[#E2D9C8] shrink-0" />
                      <div>
                        <p className="text-base font-semibold text-white">Sealed Mystery Envelope</p>
                        <p className="text-sm text-zinc-400 mt-0.5">
                          Contains an undisclosed Advantage or Disadvantage. Revealed upon auction conclusion.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* SOLD Banner */}
                  {st.status === 'closing' ? (
                    <div className="rounded-xl border border-[#24242A] bg-[#18181C] p-10 text-center space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#92A895]">
                        Lot Concluded · Sold
                      </p>
                      <p className="text-4xl sm:text-5xl font-semibold text-white">
                        {leadingTeam?.name || 'Winner'}
                      </p>
                      <p className="font-mono text-3xl font-semibold text-[#E2D9C8] tabular-nums pt-1">
                        {formatDC(st.current_bid)}
                      </p>
                      {lot.type === 'envelope' && currentEnvSecret && (
                        <div className="mt-6 rounded-lg border border-[#24242A] bg-[#09090B] p-5 text-left">
                          <p className="text-sm font-semibold text-[#E2D9C8]">
                            {currentEnvSecret.effect_title}
                          </p>
                          <p className="mt-1 text-sm text-zinc-300">{currentEnvSecret.effect_text}</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-5">
                      <div className="rounded-xl border border-[#24242A] bg-[#09090B] p-6">
                        <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
                          {st.leading_team_id ? 'Current Leading Bid' : 'Opening Price'}
                        </p>
                        <p className="mt-2 font-mono text-5xl font-semibold text-[#E2D9C8] tabular-nums">
                          {formatDC(st.current_bid)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#24242A] bg-[#09090B] p-6">
                        <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">Leading Team</p>
                        <p className="mt-2 text-3xl sm:text-4xl font-semibold text-white truncate">
                          {leadingTeam?.name || '—'}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Recent Bid Ticker */}
                  {state.recent_bids.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {state.recent_bids.slice(0, 4).map((b) => {
                        const tm = state.teams.find((t) => t.id === b.team_id);
                        return (
                          <span
                            key={b.id}
                            className="rounded-md border border-[#24242A] bg-[#09090B] px-3 py-1.5 text-xs text-zinc-300"
                          >
                            {tm?.name}:{' '}
                            <strong className="font-mono text-[#E2D9C8] font-medium">{formatDC(b.amount)}</strong>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-24 rounded-2xl border border-[#24242A] bg-[#121215]">
                  <p className="text-2xl font-medium text-zinc-400">Next lot will be presented shortly</p>
                </div>
              )}
            </>
          )}

          {/* BUILD PHASE */}
          {st.phase === 'build' && (
            <div className="text-center space-y-6">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-zinc-400">
                Round 3 · MVP Build Sprint
              </p>
              <p className="font-mono text-7xl sm:text-8xl font-semibold text-white tabular-nums">
                {formatCountdown(round3RemainingMs)}
              </p>
              <p className="text-base text-zinc-400">
                Integrate all acquired technologies meaningfully into your working core.
              </p>
            </div>
          )}

          {/* PRESENTATION PHASE */}
          {st.phase === 'presentation' && (
            <div className="rounded-2xl border border-[#24242A] bg-[#121215] p-12 text-center space-y-6">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-zinc-400">
                Round 4 · Live Demonstration
              </p>
              <h1 className="text-5xl font-semibold text-white">
                {state.teams.find((t) => t.id === st.presentation_team_id)?.name || 'Up Next'}
              </h1>
              <p className="font-mono text-6xl font-semibold text-[#A3B8CC] tabular-nums">
                {formatCountdown(presRemainingMs)}
              </p>
            </div>
          )}

          {/* RESULTS PHASE */}
          {st.phase === 'results' && (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <Trophy className="h-6 w-6 text-[#E2D9C8]" />
                <h1 className="text-3xl font-semibold text-white">Final Standings</h1>
              </div>
              <div className="space-y-2.5">
                {leaderboard.slice(0, st.revealed_rank_count).map((entry) => (
                  <div
                    key={entry.team_id}
                    className="flex items-center justify-between rounded-xl border border-[#24242A] bg-[#121215] px-6 py-4"
                  >
                    <div className="flex items-center gap-4">
                      <span className="font-mono text-xl font-semibold text-[#E2D9C8]">
                        #{entry.rank}
                      </span>
                      <span className="text-xl font-semibold text-white">{entry.team_name}</span>
                    </div>
                    <span className="font-mono text-xl font-semibold text-zinc-200 tabular-nums">
                      {entry.total_score} / 100
                    </span>
                  </div>
                ))}
                {st.revealed_rank_count === 0 && (
                  <p className="text-lg text-zinc-500">Results will be revealed shortly...</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Team Balances & Tech Counts */}
        {state.settings.show_balances_public && (
          <aside className="lg:col-span-4 rounded-2xl border border-[#24242A] bg-[#121215] p-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-4">
              Team Holdings ({state.teams.length})
            </h2>
            <div className="space-y-2">
              {state.teams.map((t) => (
                <div
                  key={t.id}
                  className={`flex items-center justify-between rounded-lg border px-4 py-3 transition-colors ${
                    t.id === st.leading_team_id
                      ? 'border-[#E2D9C8]/40 bg-[#18181C]'
                      : 'border-[#24242A] bg-[#09090B]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {t.id === st.leading_team_id && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#E2D9C8]" />
                      )}
                      <p className="truncate text-sm font-medium text-white">{t.name}</p>
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5">{t.tech_count} technologies</p>
                  </div>
                  <span className="font-mono text-sm font-medium text-[#E2D9C8] tabular-nums">
                    {formatDC(t.balance)}
                  </span>
                </div>
              ))}
            </div>
          </aside>
        )}
      </main>
    </div>
  );
}

export default function ProjectorScreenPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#09090B]" />}>
      <ProjectorScreenInner />
    </Suspense>
  );
}
