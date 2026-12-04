'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Trophy,
  Clock,
  MapPin,
  Users,
  ShieldCheck,
  Monitor,
  ArrowRight,
  Check,
  Gavel,
} from 'lucide-react';
import { SEED_TECHNOLOGIES } from '@/lib/catalog';
import { formatCountdown } from '@/lib/format';
import { AuctionBackdrop } from '@/components/AuctionBackdrop';
import { InteractiveAuctionDemo } from '@/components/InteractiveAuctionDemo';
import { InteractivePosterCard } from '@/components/InteractivePosterCard';

const EVENT_ROUNDS = [
  {
    step: 'Round 1 · 1 hr',
    title: 'Quiz Qualifier',
    desc: 'Pen-and-paper + Mentimeter MCQ sprint. Top 12 teams qualify for the live auction arena.',
    tip: 'Score high in MCQs to lock your Top-12 slot before the 10,000 DC wallets are distributed.',
  },
  {
    step: 'Round 2 · 1 hr 30 min',
    title: 'Live Tech Auction',
    desc: 'Bid from 10,000 DC. Technologies open at 500 DC. 4 blind Mystery Envelopes drop unannounced.',
    tip: 'Budget wisely — soft-close resets timers to 10s on late bids, and envelopes can swing your entire stack.',
  },
  {
    step: 'Round 3 · 3 hrs',
    title: 'MVP Build Sprint',
    desc: 'Ship a working prototype using every purchased technology meaningfully, adhering to your envelope effect.',
    tip: 'Every auctioned tech must be core to your architecture — peripheral/unused logos will lose 40% of judging points.',
  },
  {
    step: 'Round 4 · 30 min',
    title: 'Demo & Judging',
    desc: '5-minute live pitch and execution demonstration per team. Scored out of 100 total points.',
    tip: 'Demonstrate live working flows and highlight how each purchased tech & envelope shaped your build.',
  },
];

export default function LandingPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeRound, setActiveRound] = useState(1);
  const [inspectedTech, setInspectedTech] = useState<(typeof SEED_TECHNOLOGIES)[number] | null>(
    SEED_TECHNOLOGIES[0]
  );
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

  const tickerItems = useMemo(
    () => [
      ...SEED_TECHNOLOGIES.slice(0, 12).map((t) => `${t.name.toUpperCase()} · ${t.base_price} DC`),
      'MYSTERY ENVELOPE #1 · BLIND',
      'SOFT CLOSE · +10S RESET',
    ],
    []
  );

  const msUntilStart = Math.max(0, new Date(eventStartIso).getTime() - now);

  return (
    <div className="font-cyber relative min-h-screen text-[#F4F4F8] selection:bg-[#48E5E2] selection:text-[#060411]">
      <AuctionBackdrop />

      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#48E5E2]/20 bg-[#070415]/85 backdrop-blur-md">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(72,229,226,0.12),rgba(139,92,246,0.06)_50%,transparent_80%)]"
        />
        <div className="relative mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <Link href="/" className="flex items-center gap-3.5 group">
            <img
              src="/images/robofiesta-logo.jpg"
              alt="ROBOFIESTA 26'"
              className="h-9 w-auto rounded-md border border-[#3B2E6B] object-cover shadow-[0_0_16px_-4px_rgba(168,85,247,0.45)] transition-transform group-hover:scale-[1.02]"
            />
            <div className="hidden sm:flex items-center gap-3 border-l border-[#2D2454] pl-3.5">
              <img
                src="/images/tech-auction-wordmark.png"
                alt="TECH AUCTION"
                className="h-8 w-auto object-contain drop-shadow-[0_0_10px_rgba(72,229,226,0.35)]"
              />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#48E5E2]/30 bg-[#0E0B22] px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#48E5E2]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#48E5E2] animate-pulse" />
                LIVE ARENA
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-2.5">
            <Link
              href="/screen"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#2D2454] bg-[#0E0B22]/90 px-3.5 py-2 text-xs font-medium text-[#D8D4EB] hover:border-[#48E5E2]/60 hover:text-white hover:shadow-[0_0_16px_-6px_rgba(72,229,226,0.5)] transition-all"
            >
              <Monitor className="h-3.5 w-3.5 text-[#48E5E2]" />
              Projector
            </Link>
            {resultsPublished && (
              <Link
                href="/results"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2D2454] bg-[#0E0B22]/90 px-3.5 py-2 text-xs font-medium text-[#D8D4EB] hover:border-[#48E5E2]/60 transition-all"
              >
                <Trophy className="h-3.5 w-3.5 text-[#48E5E2]" />
                Results
              </Link>
            )}
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#48E5E2] px-4 py-2 text-xs font-semibold text-[#060411] shadow-[0_0_20px_-4px_rgba(72,229,226,0.55)] hover:bg-[#6BF0ED] active:scale-[0.98] transition-all"
            >
              Team Login
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero (fits complete poster above the fold without scrolling) */}
      <section className="relative z-10 border-b border-[#241D44]">
        <div className="mx-auto max-w-6xl px-6 py-6 sm:py-8 lg:py-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            {/* Left Copy */}
            <div className="lg:col-span-7">
              <h1 className="sr-only">TECH AUCTION</h1>
              <img
                src="/images/tech-auction-wordmark.png"
                alt="TECH AUCTION"
                className="w-[230px] sm:w-[290px] lg:w-[320px] h-auto object-contain drop-shadow-[0_0_28px_rgba(72,229,226,0.28)]"
              />
              <p className="mt-4 text-sm font-semibold tracking-[0.25em] uppercase text-[#C8C2E3]">
                BID · BUILD · WIN
              </p>

              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#9B95B8]">
                Qualify in the MCQ blitz, outbid rival squads using{' '}
                <span className="font-mono font-semibold text-[#48E5E2]">10,000 Demi Cash</span>{' '}
                to assemble your core stack, gamble on blind Mystery Envelopes, and ship a working
                MVP in 3 hours.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#48E5E2] px-5 py-3 text-sm font-semibold text-[#060411] shadow-[0_0_24px_-4px_rgba(72,229,226,0.5)] hover:bg-[#6BF0ED] active:scale-[0.98] transition-all"
                >
                  Enter Auction Arena
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/screen"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#2D2454] bg-[#0E0B1E]/90 px-4 py-3 text-sm font-medium text-[#E5E2F5] hover:border-[#48E5E2]/50 hover:text-white transition-colors"
                >
                  <Monitor className="h-4 w-4 text-[#48E5E2]" />
                  Live Projector Display
                </Link>
                <Link
                  href="/login?role=admin"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#241D44] bg-[#090616]/90 px-4 py-3 text-sm font-medium text-[#9B95B8] hover:border-[#3D3170] hover:text-white transition-colors"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Admin Console
                </Link>
              </div>
            </div>

            {/* Right Interactive Poster Artwork (100% visible above the fold) */}
            <div className="lg:col-span-5 flex justify-center lg:justify-end">
              <InteractivePosterCard />
            </div>
          </div>

          {/* Key Metrics */}
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            <div className="rounded-xl border border-[#241D44] bg-[#0D0A1C]/90 p-5 backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-[#48E5E2]/45">
              <p className="font-pixel-sm text-[10px] uppercase tracking-wider text-[#8C85AB]">
                Starting Wallet
              </p>
              <p className="font-pixel mt-2 text-2xl sm:text-3xl font-bold text-[#48E5E2] tabular-nums">
                10,000 DC
              </p>
            </div>
            <div className="rounded-xl border border-[#241D44] bg-[#0D0A1C]/90 p-5 backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-[#48E5E2]/45">
              <p className="font-pixel-sm text-[10px] uppercase tracking-wider text-[#8C85AB]">
                Prize Pool
              </p>
              <p className="font-pixel mt-2 text-2xl sm:text-3xl font-bold text-white tabular-nums">
                ₹4,000
              </p>
              <p className="mt-0.5 text-xs text-[#8C85AB]">₹3,000 1st · ₹1,000 2nd</p>
            </div>
            <div className="rounded-xl border border-[#241D44] bg-[#0D0A1C]/90 p-5 backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-[#48E5E2]/45">
              <p className="font-pixel-sm text-[10px] uppercase tracking-wider text-[#8C85AB]">
                Finalists
              </p>
              <p className="font-pixel mt-2 text-2xl sm:text-3xl font-bold text-white tabular-nums">
                Top 12
              </p>
              <p className="mt-0.5 text-xs text-[#8C85AB]">₹200 / team registration</p>
            </div>
            <div className="rounded-xl border border-[#241D44] bg-[#0D0A1C]/90 p-5 backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-[#48E5E2]/45">
              <p className="font-pixel-sm text-[10px] uppercase tracking-wider text-[#8C85AB]">
                {msUntilStart > 0 ? 'Starts In' : 'Duration'}
              </p>
              <p className="font-pixel mt-2 text-2xl sm:text-3xl font-bold text-[#E5E2F5] tabular-nums">
                {msUntilStart > 0 ? formatCountdown(msUntilStart) : '6 Hours'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Scrolling Tech Auction Ticker */}
      <div className="relative z-10 overflow-hidden border-b border-[#241D44] bg-[#0A0718]/90 py-2.5">
        <div className="animate-auction-marquee">
          {[...tickerItems, ...tickerItems].map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="mx-5 inline-flex items-center gap-2 font-mono text-[11px] tracking-wider text-[#B9B3D6]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#48E5E2]/70" />
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* Interactive Live Auction & Envelope Preview */}
      <InteractiveAuctionDemo />

      {/* Interactive 4-Round Format */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 py-12 sm:py-16">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-pixel text-xl font-bold tracking-wide text-white sm:text-2xl">
              EVENT FORMAT
            </h2>
            <p className="mt-1 text-sm text-[#9B95B8]">
              Click any round below to inspect strategy notes across the 6-hour competition.
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {EVENT_ROUNDS.map((r, idx) => {
            const isSelected = activeRound === idx;
            return (
              <button
                key={r.title}
                type="button"
                onClick={() => setActiveRound(idx)}
                className={`rounded-xl border p-5 text-left backdrop-blur-sm transition-all ${
                  isSelected
                    ? 'border-[#48E5E2]/70 bg-[#14102E] shadow-[0_0_24px_-8px_rgba(72,229,226,0.4)] -translate-y-0.5'
                    : 'border-[#241D44] bg-[#0D0A1C]/90 hover:border-[#3A2F6E]'
                }`}
              >
                <span className="font-pixel-sm text-[10px] tracking-wide uppercase text-[#48E5E2]">
                  {r.step}
                </span>
                <h3 className="font-pixel mt-3 text-lg font-bold text-white">{r.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#9B95B8]">{r.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Active Round Strategy Note */}
        <div className="mt-4 rounded-xl border border-[#2D2454] bg-[#0D0A1C]/90 px-5 py-3.5 text-xs text-[#D8D4EB] flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-semibold text-[#48E5E2] mr-2">
              {EVENT_ROUNDS[activeRound].title} Strategy:
            </span>
            {EVENT_ROUNDS[activeRound].tip}
          </div>
          <span className="font-mono text-[11px] text-[#8C85AB]">
            Stage {activeRound + 1} / {EVENT_ROUNDS.length}
          </span>
        </div>
      </section>

      {/* Judging & Rules */}
      <section className="relative z-10 border-y border-[#241D44] bg-[#090617]/90 backdrop-blur-sm">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 lg:grid-cols-2">
          <div>
            <h2 className="font-pixel text-xl font-bold tracking-wide text-white sm:text-2xl">
              JUDGING CRITERIA (100 PTS)
            </h2>
            <div className="mt-6 space-y-3">
              {[
                { label: 'Effective Use of Purchased Technologies', pts: 40 },
                { label: 'Innovation & Problem Solving', pts: 25 },
                { label: 'Functionality / Working Prototype', pts: 25 },
                { label: 'Presentation & Demo', pts: 10 },
              ].map((c) => (
                <div
                  key={c.label}
                  className="rounded-lg border border-[#241D44] bg-[#0D0A1C] px-4 py-3 space-y-2 transition-colors hover:border-[#48E5E2]/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-[#D8D4EB]">{c.label}</span>
                    <span className="font-mono text-sm font-semibold text-[#48E5E2] tabular-nums">
                      {c.pts} pts
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1B1536]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#48E5E2] to-[#A855F7]"
                      style={{ width: `${c.pts}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="font-pixel text-xl font-bold tracking-wide text-white sm:text-2xl">
              CORE RULES
            </h2>
            <ul className="mt-6 space-y-3.5 text-sm text-[#9B95B8]">
              {[
                'Each qualifying team receives an initial grant of 10,000 Demi Cash (DC).',
                'Technologies open at 500 DC with a minimum increment of 100 DC.',
                '4 Mystery Envelopes (2 Advantage, 2 Disadvantage) are auctioned blind.',
                'Teams must meaningfully integrate every purchased technology into their MVP core.',
                'Teams must strictly comply with any Mystery Envelope effects awarded to their stack.',
              ].map((rule) => (
                <li key={rule} className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[#342B5E] text-[#48E5E2]">
                    <Check className="h-2.5 w-2.5" />
                  </div>
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Interactive Technology Catalogue */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 py-16">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-pixel text-xl font-bold tracking-wide text-white sm:text-2xl">
              TECHNOLOGY CATALOGUE ({SEED_TECHNOLOGIES.length})
            </h2>
            <p className="mt-1 text-sm text-[#9B95B8]">
              Click any technology to inspect its lot details. Base opening bid 500 DC each.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#48E5E2] text-[#060411] font-semibold'
                    : 'border border-[#241D44] bg-[#0D0A1C] text-[#9B95B8] hover:border-[#48E5E2]/40 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Lot Inspector Bar */}
        {inspectedTech && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#48E5E2]/35 bg-[#0E0B22]/95 px-5 py-4 backdrop-blur-sm">
            <div className="flex items-center gap-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#3A2F6E] bg-[#161133] text-[#48E5E2]">
                <Gavel className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-semibold text-white">{inspectedTech.name}</span>
                  <span className="rounded bg-[#181336] px-2 py-0.5 text-[11px] text-[#B9B3D6]">
                    {inspectedTech.category}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#9B95B8]">{inspectedTech.description}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider text-[#8C85AB]">Opening Bid</p>
              <p className="font-mono text-lg font-semibold text-[#48E5E2] tabular-nums">
                {inspectedTech.base_price} DC
              </p>
            </div>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
          {filteredTechs.map((tech) => {
            const isSelected = inspectedTech?.name === tech.name;
            return (
              <button
                key={tech.name}
                type="button"
                onClick={() => setInspectedTech(tech)}
                className={`rounded-lg border px-4 py-3 text-left transition-all ${
                  isSelected
                    ? 'border-[#48E5E2]/60 bg-[#151130] shadow-[0_0_16px_-6px_rgba(72,229,226,0.35)] -translate-y-0.5'
                    : 'border-[#241D44] bg-[#0D0A1C]/90 hover:border-[#3A2F6E] hover:-translate-y-0.5'
                }`}
              >
                <p className="text-sm font-medium text-[#F4F4F8]">{tech.name}</p>
                <p className="mt-0.5 text-xs text-[#8C85AB]">{tech.category}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-[#241D44] bg-[#060411]/95">
        <div className="mx-auto grid max-w-6xl gap-8 px-6 py-12 md:grid-cols-3">
          <div>
            <img
              src="/images/robofiesta-logo.jpg"
              alt="ROBOFIESTA 26'"
              className="h-10 w-auto rounded-md border border-[#2D2454] object-cover"
            />
            <p className="mt-3 text-sm text-[#8C85AB] leading-relaxed">
              Tech Auction — Official live auction and rapid prototyping platform.
            </p>
          </div>
          <div className="flex items-start gap-3 text-sm text-[#9B95B8]">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#48E5E2]" />
            <div>
              <p className="font-medium text-white">Venue</p>
              <p className="mt-0.5 text-[#8C85AB]">
                First Floor Seminar Hall, RVITM, JP Nagar 8th Phase, Bengaluru
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 text-sm text-[#9B95B8]">
            <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#48E5E2]" />
            <div>
              <p className="font-medium text-white">Coordinators & Timing</p>
              <p className="mt-0.5 text-[#8C85AB] flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#48E5E2]" /> 6-Hour Event · Registration ₹200/team
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
