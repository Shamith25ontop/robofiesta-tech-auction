'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Award, CheckCircle2, ExternalLink, LogOut } from 'lucide-react';
import { EnvelopeSecret, Lot, PresentationSlot, PublicTeam, Score, Submission } from '@/lib/types';

interface JudgeData {
  teams: PublicTeam[];
  lots: Lot[];
  envelope_secrets: EnvelopeSecret[];
  submissions: Submission[];
  scores: Score[];
  presentation_order: PresentationSlot[];
}

export default function JudgePanelPage() {
  const router = useRouter();
  const [data, setData] = useState<JudgeData | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [innovation, setInnovation] = useState(0);
  const [functionality, setFunctionality] = useState(0);
  const [techUsage, setTechUsage] = useState(0);
  const [presentation, setPresentation] = useState(0);
  const [comment, setComment] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [locked, setLocked] = useState(false);

  const loadData = useCallback(async () => {
    const res = await fetch('/api/judge', { cache: 'no-store' });
    if (res.status === 401 || res.status === 403) {
      router.replace('/login?role=judge');
      return;
    }
    if (res.ok) {
      const d = (await res.json()) as JudgeData;
      setData(d);
      if (!selectedTeamId && d.teams.length > 0) {
        setSelectedTeamId(d.teams[0].id);
      }
    }
  }, [router, selectedTeamId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!data || !selectedTeamId) return;
    const existing = data.scores.find((s) => s.team_id === selectedTeamId);
    if (existing) {
      setInnovation(existing.innovation);
      setFunctionality(existing.functionality);
      setTechUsage(existing.tech_usage);
      setPresentation(existing.presentation);
      setComment(existing.comment);
      setLocked(existing.locked);
    } else {
      setInnovation(0);
      setFunctionality(0);
      setTechUsage(0);
      setPresentation(0);
      setComment('');
      setLocked(false);
    }
    setSavedMsg('');
  }, [data, selectedTeamId]);

  async function saveScore(e: React.FormEvent) {
    e.preventDefault();
    setSavedMsg('');
    const res = await fetch('/api/judge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        team_id: selectedTeamId,
        innovation,
        functionality,
        tech_usage: techUsage,
        presentation,
        comment,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      setSavedMsg('Score saved!');
      loadData();
    } else {
      setSavedMsg(d.error || 'Failed to save');
    }
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090B] text-zinc-400">
        Loading Judge Panel...
      </div>
    );
  }

  const team = data.teams.find((t) => t.id === selectedTeamId);
  const teamLots = data.lots.filter((l) => l.sold_to_team === selectedTeamId);
  const teamSub = data.submissions.find((s) => s.team_id === selectedTeamId);
  const total = innovation + functionality + techUsage + presentation;

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 pb-16">
      <header className="sticky top-0 z-20 border-b border-zinc-800 bg-[#09090B]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-amber-400" />
            <div>
              <h1 className="text-sm font-bold text-white">ROBOFIESTA × Tech Auction — Judge Panel</h1>
              <p className="text-[11px] text-zinc-400">Scores are private until Admin publishes results.</p>
            </div>
          </div>
          <button
            onClick={async () => {
              await fetch('/api/auth/logout', { method: 'POST' });
              router.push('/login?role=judge');
            }}
            className="rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 grid gap-6 md:grid-cols-12">
        {/* Team Selector */}
        <aside className="md:col-span-4 space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-2">
            Teams ({data.teams.length})
          </h2>
          {data.teams.map((t) => {
            const scored = data.scores.find((s) => s.team_id === t.id);
            const sum = scored
              ? scored.innovation + scored.functionality + scored.tech_usage + scored.presentation
              : null;
            return (
              <button
                key={t.id}
                onClick={() => setSelectedTeamId(t.id)}
                className={`w-full flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition ${
                  t.id === selectedTeamId
                    ? 'border-amber-500 bg-amber-500/10'
                    : 'border-zinc-800 bg-zinc-900/50 hover:border-zinc-700'
                }`}
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    <span className="font-mono text-xs text-amber-400 mr-1.5">{t.code}</span>
                    {t.name}
                  </p>
                  <p className="text-[11px] text-zinc-400">{t.tech_count} techs</p>
                </div>
                {sum !== null && (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-xs font-bold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" /> {sum}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        {/* Team Details & Scoring Form */}
        {team && (
          <section className="md:col-span-8 space-y-5">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-extrabold text-white">{team.name}</h2>
                  <p className="text-xs text-zinc-400">
                    Leader: {team.leader_name || '—'} · Members: {team.members || '—'}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-right">
                  <p className="text-[10px] uppercase text-amber-300">Your Score</p>
                  <p className="font-mono text-2xl font-black text-amber-400 tabular-nums">
                    {total} / 100
                  </p>
                </div>
              </div>

              {/* Purchased Techs & Envelopes */}
              <div>
                <p className="text-xs font-bold uppercase text-zinc-400 mb-2">
                  Purchased Technologies & Envelopes
                </p>
                <div className="flex flex-wrap gap-2">
                  {teamLots.length === 0 ? (
                    <span className="text-xs text-zinc-500">None purchased.</span>
                  ) : (
                    teamLots.map((l) => {
                      const sec = data.envelope_secrets.find((e) => e.lot_id === l.id);
                      return (
                        <div
                          key={l.id}
                          className="rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs"
                        >
                          <span className="font-semibold text-white">{l.name}</span>
                          {sec && (
                            <span className="ml-2 text-amber-400">
                              ({sec.kind}: {sec.effect_title})
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Submission Links & Notes */}
              {teamSub ? (
                <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 space-y-2 text-xs">
                  <div className="flex flex-wrap gap-4">
                    {teamSub.repo_url && (
                      <a
                        href={teamSub.repo_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-amber-400 hover:underline"
                      >
                        Repository <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    {teamSub.demo_url && (
                      <a
                        href={teamSub.demo_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-400 hover:underline"
                      >
                        Live Demo <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  {teamSub.description && <p className="text-zinc-300">{teamSub.description}</p>}
                  {Object.entries(teamSub.tech_notes || {}).map(([tech, note]) => (
                    <p key={tech} className="text-zinc-400">
                      <strong className="text-zinc-200">{tech}:</strong> {note}
                    </p>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-zinc-500">No Round 3 submission uploaded yet.</p>
              )}
            </div>

            {/* Scoring Form */}
            <form
              onSubmit={saveScore}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase text-zinc-300">Scorecard</h3>
                {locked && (
                  <span className="rounded bg-rose-500/15 px-2.5 py-1 text-xs font-semibold text-rose-300">
                    Scoring Locked
                  </span>
                )}
              </div>

              {[
                { label: 'Innovation & Problem Solving', max: 25, val: innovation, set: setInnovation },
                { label: 'Functionality / Working Prototype', max: 25, val: functionality, set: setFunctionality },
                { label: 'Effective Use of Purchased Technologies', max: 40, val: techUsage, set: setTechUsage },
                { label: 'Presentation & Demo', max: 10, val: presentation, set: setPresentation },
              ].map((c) => (
                <div key={c.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-zinc-200">{c.label}</span>
                    <span className="font-mono font-bold text-amber-400">
                      {c.val} / {c.max}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={c.max}
                      disabled={locked}
                      value={c.val}
                      onChange={(e) => c.set(Number(e.target.value))}
                      className="flex-1 accent-amber-500"
                    />
                    <input
                      type="number"
                      min={0}
                      max={c.max}
                      disabled={locked}
                      value={c.val}
                      onChange={(e) => c.set(Math.min(c.max, Math.max(0, Number(e.target.value))))}
                      className="w-16 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono text-xs text-center"
                    />
                  </div>
                </div>
              ))}

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Optional Comment</label>
                <textarea
                  rows={2}
                  disabled={locked}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-emerald-400">{savedMsg}</span>
                <button
                  type="submit"
                  disabled={locked}
                  className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-zinc-950 hover:bg-amber-400 disabled:opacity-40"
                >
                  Save Score
                </button>
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
