'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Gavel,
  Trophy,
  Clock,
  MapPin,
  Users,
  ShieldCheck,
  Monitor,
  ArrowRight,
  Check,
} from 'lucide-react';
import { SEED_TECHNOLOGIES } from '@/lib/catalog';
import { formatCountdown } from '@/lib/format';

export default function LandingPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [now, setNow] = useState(0);
  const [eventStartIso, setEventStartIso] = useState('2026-11-28T09:30:00+05:30');
  const [resultsPublished, setResultsPublished] = useState(false);

  useEffect(() => {
    fetch('/api/state')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.settings?.event_start_iso) {
          setEventStartIso(data.settings.event_start_iso);
        }
        if (data?.auction_state?.results_published) {
          setResultsPublished(true);
        }
      })
      .catch(() => {});

    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(SEED_TECHNOLOGIES.map((t) => t.category)))],
    []
  );

  const filteredTechs = useMemo(
    () =>
      selectedCategory === 'All'
        ? SEED_TECHNOLOGIES
        : SEED_TECHNOLOGIES.filter((t) => t.category === selectedCategory),
    [selectedCategory]
  );

  const msUntilStart = Math.max(0, new Date(eventStartIso).getTime() - now);

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F6] selection:bg-[#E2D9C8] selection:text-zinc-950">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#24242A] bg-[#09090B]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#24242A] bg-[#121215] text-zinc-300">
              <Gavel className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-zinc-400">
                ROBOFIESTA
              </p>
              <p className="text-sm font-semibold tracking-tight text-[#F4F4F6]">Tech Auction</p>
            </div>
          </div>

          <nav className="flex items-center gap-2.5">
            <Link
              href="/screen"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#24242A] bg-[#121215] px-3.5 py-2 text-xs font-medium text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors"
            >
              <Monitor className="h-3.5 w-3.5 text-zinc-400" />
              Projector
            </Link>
            {resultsPublished && (
              <Link
                href="/results"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#24242A] bg-[#121215] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-600 transition-colors"
              >
                <Trophy className="h-3.5 w-3.5 text-zinc-400" />
                Results
              </Link>
            )}
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E2D9C8] px-4 py-2 text-xs font-medium text-zinc-950 hover:bg-[#D5CBBA] transition-colors"
            >
              Team Login
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative border-b border-[#24242A]">
        <div className="mx-auto max-w-6xl px-6 py-20 sm:py-28">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#24242A] bg-[#121215] px-3 py-1 text-xs text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
              RV Institute of Technology and Management · Bengaluru
            </div>
            <h1 className="mt-6 text-4xl font-semibold tracking-tight text-white sm:text-6xl">
              Live Technology <br />
              <span className="text-[#E2D9C8]">Auction Platform</span>
            </h1>
            <p className="mt-6 text-base leading-relaxed text-zinc-400 sm:text-lg">
              Qualify in the MCQ round, outbid competitor squads using{' '}
              <span className="font-mono text-zinc-200 font-medium">10,000 Demi Cash</span>{' '}
              to curate your stack, bid on blind Mystery Envelopes, and ship a functional MVP in 3 hours.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg bg-[#E2D9C8] px-5 py-3 text-sm font-medium text-zinc-950 hover:bg-[#D5CBBA] transition-colors"
              >
                Enter Auction Arena
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/screen"
                className="inline-flex items-center gap-2 rounded-lg border border-[#24242A] bg-[#121215] px-4 py-3 text-sm font-medium text-zinc-300 hover:border-zinc-600 hover:text-white transition-colors"
              >
                <Monitor className="h-4 w-4 text-zinc-400" />
                Live Projector Display
              </Link>
              <Link
                href="/login?role=admin"
                className="inline-flex items-center gap-2 rounded-lg border border-[#24242A] px-4 py-3 text-sm font-medium text-zinc-400 hover:border-zinc-600 hover:text-zinc-200 transition-colors"
              >
                <ShieldCheck className="h-4 w-4" />
                Admin Console
              </Link>
            </div>
          </div>

          {/* Key Metrics */}
          <div className="mt-16 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            <div className="rounded-xl border border-[#24242A] bg-[#121215] p-5">
              <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Starting Wallet</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#E2D9C8] tabular-nums">
                10,000 DC
              </p>
            </div>
            <div className="rounded-xl border border-[#24242A] bg-[#121215] p-5">
              <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Prize Pool</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                ₹4,000
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">₹3,000 1st · ₹1,000 2nd</p>
            </div>
            <div className="rounded-xl border border-[#24242A] bg-[#121215] p-5">
              <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium">Finalists</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                Top 12
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">₹200 / team registration</p>
            </div>
            <div className="rounded-xl border border-[#24242A] bg-[#121215] p-5">
              <p className="text-xs uppercase tracking-wider text-zinc-500 font-medium">
                {msUntilStart > 0 ? 'Starts In' : 'Duration'}
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold text-zinc-200 tabular-nums">
                {msUntilStart > 0 ? formatCountdown(msUntilStart) : '6 Hours'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4-Round Format */}
      <section className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
        <div className="max-w-xl">
          <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">Event Format</h2>
          <p className="mt-2 text-sm text-zinc-400">Four structured rounds across 6 hours of strategy and engineering.</p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              step: 'Round 1 · 1 hr',
              title: 'Quiz Qualifier',
              desc: 'Pen-and-paper + Mentimeter MCQ sprint. Top 12 teams qualify for the live auction arena.',
            },
            {
              step: 'Round 2 · 1 hr 30 min',
              title: 'Live Tech Auction',
              desc: 'Bid from 10,000 DC. Technologies open at 500 DC. 4 blind Mystery Envelopes drop unannounced.',
            },
            {
              step: 'Round 3 · 3 hrs',
              title: 'MVP Build Sprint',
              desc: 'Ship a working prototype using every purchased technology meaningfully, adhering to your envelope effect.',
            },
            {
              step: 'Round 4 · 30 min',
              title: 'Demo & Judging',
              desc: '5-minute live pitch and execution demonstration per team. Scored out of 100 total points.',
            },
          ].map((r) => (
            <div key={r.title} className="rounded-xl border border-[#24242A] bg-[#121215] p-5">
              <span className="text-[11px] font-medium tracking-wide uppercase text-zinc-400">
                {r.step}
              </span>
              <h3 className="mt-3 text-base font-semibold text-white">{r.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">{r.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Judging & Rules */}
      <section className="border-y border-[#24242A] bg-[#0C0C0E]">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 lg:grid-cols-2">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">Judging Criteria (100 pts)</h2>
            <div className="mt-6 space-y-2.5">
              {[
                { label: 'Effective Use of Purchased Technologies', pts: 40 },
                { label: 'Innovation & Problem Solving', pts: 25 },
                { label: 'Functionality / Working Prototype', pts: 25 },
                { label: 'Presentation & Demo', pts: 10 },
              ].map((c) => (
                <div
                  key={c.label}
                  className="flex items-center justify-between rounded-lg border border-[#24242A] bg-[#121215] px-4 py-3"
                >
                  <span className="text-sm text-zinc-300">{c.label}</span>
                  <span className="font-mono text-sm font-semibold text-[#E2D9C8] tabular-nums">
                    {c.pts} pts
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">Core Rules</h2>
            <ul className="mt-6 space-y-3.5 text-sm text-zinc-400">
              {[
                'Each qualifying team receives an initial grant of 10,000 Demi Cash (DC).',
                'Technologies open at 500 DC with a minimum increment of 100 DC.',
                '4 Mystery Envelopes (2 Advantage, 2 Disadvantage) are auctioned blind.',
                'Teams must meaningfully integrate every purchased technology into their MVP core.',
                'Teams must strictly comply with any Mystery Envelope effects awarded to their stack.',
              ].map((rule) => (
                <li key={rule} className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#24242A] text-zinc-400">
                    <Check className="h-2.5 w-2.5" />
                  </div>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Technology Catalogue */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
              Technology Catalogue ({SEED_TECHNOLOGIES.length})
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Base opening bid 500 DC each. Additional lots may be inserted live by the host.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#E2D9C8] text-zinc-950 font-medium'
                    : 'border border-[#24242A] bg-[#121215] text-zinc-400 hover:border-zinc-600 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
          {filteredTechs.map((tech) => (
            <div
              key={tech.name}
              className="rounded-lg border border-[#24242A] bg-[#121215] px-4 py-3"
            >
              <p className="text-sm font-medium text-zinc-200">{tech.name}</p>
              <p className="mt-0.5 text-xs text-zinc-500">{tech.category}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#24242A] bg-[#09090B]">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-12 md:grid-cols-3">
          <div>
            <p className="text-xs font-semibold tracking-widest uppercase text-zinc-400">
              ROBOFIESTA × Tech Auction
            </p>
            <p className="mt-2 text-sm text-zinc-500 leading-relaxed">
              Official live auction and rapid prototyping platform.
            </p>
          </div>
          <div className="flex items-start gap-3 text-sm text-zinc-400">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
            <div>
              <p className="font-medium text-zinc-300">Venue</p>
              <p className="mt-0.5 text-zinc-500">First Floor Seminar Hall, RVITM, JP Nagar 8th Phase, Bengaluru</p>
            </div>
          </div>
          <div className="flex items-start gap-3 text-sm text-zinc-400">
            <Users className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
            <div>
              <p className="font-medium text-zinc-300">Coordinators & Timing</p>
              <p className="mt-0.5 text-zinc-500 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" /> 6-Hour Event · Registration ₹200/team
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
