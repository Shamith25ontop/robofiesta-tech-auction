'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Trophy, ArrowLeft, Lock } from 'lucide-react';
import { LeaderboardEntry } from '@/lib/types';

export default function ResultsPage() {
  const [published, setPublished] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/results', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        setPublished(Boolean(d.published));
        setLeaderboard(d.leaderboard || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 px-4 py-10">
      <div className="mx-auto max-w-4xl space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to ROBOFIESTA × Tech Auction
        </Link>

        <div className="flex items-center gap-3">
          <Trophy className="h-8 w-8 text-amber-400" />
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
              ROBOFIESTA × Tech Auction
            </p>
            <h1 className="text-3xl font-extrabold text-white">Final Results</h1>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-zinc-400">Loading results...</p>
        ) : !published ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-10 text-center space-y-3">
            <Lock className="mx-auto h-10 w-10 text-zinc-500" />
            <h2 className="text-xl font-bold text-white">Results Not Yet Published</h2>
            <p className="text-sm text-zinc-400">
              Judging is underway. Final standings will appear here once Admin publishes them.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {leaderboard.map((row) => (
              <div
                key={row.team_id}
                className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 ${
                  row.rank === 1
                    ? 'border-amber-500/60 bg-amber-500/10'
                    : row.rank === 2
                    ? 'border-zinc-500/50 bg-zinc-800/40'
                    : 'border-zinc-800 bg-zinc-900/60'
                }`}
              >
                <div className="flex items-center gap-4">
                  <span className="font-mono text-2xl font-black text-amber-400 w-10">
                    #{row.rank}
                  </span>
                  <div>
                    <p className="text-lg font-bold text-white">{row.team_name}</p>
                    <p className="text-xs text-zinc-400">
                      Inno {row.innovation}/25 · Func {row.functionality}/25 · Tech {row.tech_usage}/40 · Pres {row.presentation}/10
                    </p>
                  </div>
                </div>
                <span className="font-mono text-2xl font-black text-emerald-400 tabular-nums">
                  {row.total_score} / 100
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
