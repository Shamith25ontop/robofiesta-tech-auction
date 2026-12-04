'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Lock, Volume2, VolumeX, Trophy, ArrowLeft } from 'lucide-react';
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
      <div className="h-screen w-screen flex items-center justify-center bg-[#060411] text-zinc-400 text-sm font-medium">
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
    <div className="relative h-screen w-screen overflow-hidden flex flex-col bg-[#060411] text-[#F4F4F6] select-none">
      <AuctionBackdrop />

      {/* Full-screen Custom Announcement Overlay */}
      {st.broadcast_fullscreen && st.broadcast_message && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#060411]/95 p-12 text-center backdrop-blur">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#48E5E2]">
            ROBOFIESTA · TECH AUCTION
          </p>
          <h1 className="mt-6 max-w-4xl text-5xl sm:text-7xl font-semibold text-white leading-tight">
            {st.broadcast_message}
          </h1>
        </div>
      )}

      {/* Compact Header */}
      <header className="relative z-10 shrink-0 flex items-center justify-between border-b border-[#241D44] bg-[#070415]/90 px-6 py-2.5 backdrop-blur-md">
        <Link href="/" className="flex items-center gap-3.5 group" title="Back to Overview">
          <img
            src="/images/robofiesta-logo.jpg"
            alt="ROBOFIESTA 26'"
            className="h-8 w-auto rounded-md border border-[#3B2E6B] object-cover group-hover:border-[#48E5E2]/60 transition-colors"
          />
          <div className="border-l border-[#2D2454] pl-3.5">
            <img
              src="/images/tech-auction.gif"
              onError={(e) => {
                e.currentTarget.src = '/images/tech-auction-wordmark.png';
              }}
              alt="TECH AUCTION"
              className="h-7 w-auto object-contain drop-shadow-[0_0_10px_rgba(72,229,226,0.3)]"
            />
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <span className="rounded-full border border-[#2D2454] bg-[#0E0B22] px-3.5 py-1 text-xs font-medium text-[#D8D4EB]">
            {PHASE_LABELS[st.phase] || st.phase}
          </span>
          <ConnectionBadge status={connectionStatus} />
          <button
            onClick={() => setMuted((m) => !m)}
            className="rounded-lg border border-[#241D44] bg-[#0E0B22] p-1.5 text-zinc-400 hover:text-white transition-colors"
            title={muted ? 'Unmute audio cues' : 'Mute audio cues'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#241D44] bg-[#0E0B22] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:border-[#48E5E2]/50 hover:text-white transition-colors"
            title="Exit Projector View"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Exit
          </Link>
        </div>
      </header>

      {/* Non-fullscreen Broadcast Strip */}
      {!st.broadcast_fullscreen && st.broadcast_message && (
        <div className="relative z-10 shrink-0 border-b border-[#241D44] bg-[#0E0B22] px-6 py-2 text-center text-xs font-medium text-[#48E5E2]">
          {st.broadcast_message}
        </div>
      )}

      {/* Main Content: Locked to remaining viewport height so NOTHING clips */}
      <main className="relative z-10 flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 overflow-hidden">
        <div
          className={
            state.settings.show_balances_public
              ? 'lg:col-span-8 flex flex-col min-h-0 justify-center'
              : 'lg:col-span-12 flex flex-col min-h-0 justify-center'
          }
        >
          {/* PRE-EVENT */}
          {st.phase === 'pre_event' && (
            <div className="text-center space-y-5 max-w-3xl mx-auto">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[#9B95B8]">
                RV Institute of Technology and Management · Bengaluru
              </p>
              <div className="flex justify-center">
                <img
                  src="/images/tech-auction.gif"
                  onError={(e) => {
                    e.currentTarget.src = '/images/tech-auction-wordmark.png';
                  }}
                  alt="TECH AUCTION"
                  className="max-h-[42vh] w-auto object-contain drop-shadow-[0_0_36px_rgba(72,229,226,0.35)]"
                />
              </div>
              <p className="text-lg text-[#C8C2E3]">
                10,000 Demi Cash Starting Wallet · 40 Technologies · 4 Mystery Envelopes
              </p>
            </div>
          )}

          {/* AUCTION */}
          {st.phase === 'auction' && (
            <>
              {lot ? (
                <div className="flex flex-col justify-between rounded-2xl border border-[#2A2250] bg-[#0D0A1C]/92 p-6 lg:p-7 space-y-5 backdrop-blur-sm">
                  {/* Top Row: Category + Animated Brand/Status + Timer */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="rounded-md border border-[#2D2454] bg-[#151130] px-3 py-1 text-xs font-medium text-[#D8D4EB]">
                          {lot.type === 'envelope' ? 'MYSTERY ENVELOPE' : lot.category}
                        </span>
                        {st.status === 'going_once' && (
                          <span className="rounded-md border border-[#48E5E2]/50 bg-[#0E2429] px-3 py-1 text-xs font-semibold text-[#48E5E2] tracking-wider uppercase animate-pulse">
                            Going Once
                          </span>
                        )}
                        {st.status === 'going_twice' && (
                          <span className="rounded-md border border-[#C47979]/60 bg-[#261418] px-3 py-1 text-xs font-semibold text-[#F09A9A] tracking-wider uppercase animate-pulse">
                            Going Twice
                          </span>
                        )}
                        {st.status === 'paused' && (
                          <span className="rounded-md border border-[#241D44] bg-[#151130] px-3 py-1 text-xs font-medium text-zinc-400">
                            Paused
                          </span>
                        )}
                      </div>

                      <h1 className="mt-3 text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-white truncate">
                        {lot.name}
                      </h1>
                      {lot.description && (
                        <p className="mt-1 text-sm text-[#9B95B8] line-clamp-1">{lot.description}</p>
                      )}
                    </div>

                    <div className="shrink-0 rounded-xl border border-[#2D2454] bg-[#060411] px-6 py-3 text-center">
                      <p className="text-[10px] font-semibold uppercase tracking-widest text-[#8C85AB]">
                        Timer
                      </p>
                      <p
                        className={`font-mono text-3xl lg:text-4xl font-bold tabular-nums mt-0.5 ${
                          lotRemainingMs > 0 && lotRemainingMs <= 10000
                            ? 'text-[#F09A9A]'
                            : 'text-[#48E5E2]'
                        }`}
                      >
                        {formatCountdown(lotRemainingMs)}
                      </p>
                    </div>
                  </div>

                  {/* Mystery Envelope Sealed Visual */}
                  {lot.type === 'envelope' && st.status !== 'closing' && (
                    <div className="flex items-center gap-4 rounded-xl border border-[#3B2E6B] bg-[#140F2D] p-4">
                      <Lock className="h-6 w-6 text-[#C084FC] shrink-0" />
                      <div>
                        <p className="text-sm font-semibold text-white">Sealed Mystery Envelope</p>
                        <p className="text-xs text-[#B9B3D6] mt-0.5">
                          Contains an undisclosed Advantage or Disadvantage. Revealed upon auction conclusion.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* SOLD Banner OR Current Bid + Leading Team */}
                  {st.status === 'closing' ? (
                    <div className="rounded-xl border border-[#48E5E2]/40 bg-[#0E1E26] p-6 text-center space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#48E5E2]">
                        Lot Concluded · Sold
                      </p>
                      <p className="text-3xl sm:text-4xl font-bold text-white">
                        {leadingTeam?.name || 'Winner'}
                      </p>
                      <p className="font-mono text-3xl font-bold text-[#48E5E2] tabular-nums">
                        {formatDC(st.current_bid)}
                      </p>
                      {lot.type === 'envelope' && currentEnvSecret && (
                        <div className="mt-3 rounded-lg border border-[#2D2454] bg-[#060411] p-3.5 text-left">
                          <p className="text-sm font-semibold text-[#48E5E2]">
                            {currentEnvSecret.effect_title}
                          </p>
                          <p className="mt-1 text-xs text-zinc-300">{currentEnvSecret.effect_text}</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="rounded-xl border border-[#241D44] bg-[#060411] p-5">
                        <p className="text-xs font-medium uppercase tracking-wider text-[#8C85AB]">
                          {st.leading_team_id ? 'Current Leading Bid' : 'Opening Price'}
                        </p>
                        <p className="mt-1.5 font-mono text-4xl lg:text-5xl font-bold text-[#48E5E2] tabular-nums">
                          {formatDC(st.current_bid)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#241D44] bg-[#060411] p-5">
                        <p className="text-xs font-medium uppercase tracking-wider text-[#8C85AB]">
                          Leading Team
                        </p>
                        <p className="mt-1.5 text-2xl lg:text-3xl font-bold text-white truncate">
                          {leadingTeam?.name || 'No bids yet'}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Recent Bid Ticker */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#241D44] pt-3">
                    <div className="flex flex-wrap gap-2">
                      {state.recent_bids.length > 0 ? (
                        state.recent_bids.slice(0, 4).map((b) => {
                          const tm = state.teams.find((t) => t.id === b.team_id);
                          return (
                            <span
                              key={b.id}
                              className="rounded-md border border-[#241D44] bg-[#060411] px-3 py-1 text-xs text-[#D8D4EB]"
                            >
                              {tm?.name}:{' '}
                              <strong className="font-mono text-[#48E5E2] font-semibold">
                                {formatDC(b.amount)}
                              </strong>
                            </span>
                          );
                        })
                      ) : (
                        <span className="text-xs text-[#8C85AB]">
                          Waiting for opening bid...
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-16 rounded-2xl border border-[#241D44] bg-[#0D0A1C]/90">
                  <p className="text-xl font-medium text-[#9B95B8]">
                    Next lot will be presented shortly
                  </p>
                </div>
              )}
            </>
          )}

          {/* BUILD PHASE */}
          {st.phase === 'build' && (
            <div className="text-center space-y-5">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#48E5E2]">
                Round 3 · MVP Build Sprint
              </p>
              <p className="font-mono text-7xl sm:text-8xl font-bold text-white tabular-nums">
                {formatCountdown(round3RemainingMs)}
              </p>
              <p className="text-base text-[#9B95B8]">
                Integrate all acquired technologies meaningfully into your working core.
              </p>
            </div>
          )}

          {/* PRESENTATION PHASE */}
          {st.phase === 'presentation' && (
            <div className="rounded-2xl border border-[#241D44] bg-[#0D0A1C]/90 p-10 text-center space-y-5">
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#48E5E2]">
                Round 4 · Live Demonstration
              </p>
              <h1 className="text-4xl sm:text-5xl font-bold text-white">
                {state.teams.find((t) => t.id === st.presentation_team_id)?.name || 'Up Next'}
              </h1>
              <p className="font-mono text-5xl sm:text-6xl font-bold text-[#48E5E2] tabular-nums">
                {formatCountdown(presRemainingMs)}
              </p>
            </div>
          )}

          {/* RESULTS PHASE */}
          {st.phase === 'results' && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Trophy className="h-6 w-6 text-[#48E5E2]" />
                <h1 className="text-2xl font-bold text-white">Final Standings</h1>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {leaderboard.slice(0, st.revealed_rank_count).map((entry) => (
                  <div
                    key={entry.team_id}
                    className="flex items-center justify-between rounded-xl border border-[#241D44] bg-[#0D0A1C] px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-lg font-bold text-[#48E5E2]">
                        #{entry.rank}
                      </span>
                      <span className="text-base font-semibold text-white truncate">
                        {entry.team_name}
                      </span>
                    </div>
                    <span className="font-mono text-base font-semibold text-zinc-200 tabular-nums">
                      {entry.total_score}/100
                    </span>
                  </div>
                ))}
                {st.revealed_rank_count === 0 && (
                  <p className="col-span-2 text-base text-zinc-400">
                    Results will be revealed shortly...
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: All 12 Team Holdings in a 2-column grid so 100% fit on one screen */}
        {state.settings.show_balances_public && (
          <aside className="lg:col-span-4 flex flex-col min-h-0 rounded-2xl border border-[#2A2250] bg-[#0D0A1C]/92 p-4 backdrop-blur-sm">
            <div className="flex items-center justify-between mb-3 shrink-0">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9B95B8]">
                Team Holdings ({state.teams.length})
              </h2>
              <span className="font-mono text-[10px] text-[#48E5E2]">LIVE WALLETS</span>
            </div>
            <div className="grid grid-cols-2 gap-2 flex-1 min-h-0 content-start">
              {state.teams.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-col justify-between rounded-xl border border-[#241D44] bg-[#060411]/90 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">{t.name}</p>
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-1">
                    <span className="text-[10px] text-[#8C85AB]">{t.tech_count} tech</span>
                    <span className="font-mono text-xs font-bold text-[#48E5E2] tabular-nums">
                      {formatDC(t.balance)}
                    </span>
                  </div>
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
    <Suspense fallback={<div className="h-screen w-screen bg-[#060411]" />}>
      <ProjectorScreenInner />
    </Suspense>
  );
}
