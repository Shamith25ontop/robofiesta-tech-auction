'use client';

import { useEffect, useState } from 'react';
import { Gavel, Lock, Sparkles, RotateCcw, Cpu, Database, Cloud, Code2 } from 'lucide-react';
import { formatDC } from '@/lib/format';

interface DemoLot {
  name: string;
  category: string;
  basePrice: number;
  icon: 'code' | 'db' | 'cloud' | 'ai';
  desc: string;
}

const DEMO_LOTS: DemoLot[] = [
  {
    name: 'Next.js',
    category: 'Programming & Web',
    basePrice: 500,
    icon: 'code',
    desc: 'Full-stack React framework with App Router and server actions.',
  },
  {
    name: 'PostgreSQL',
    category: 'Databases & Platforms',
    basePrice: 500,
    icon: 'db',
    desc: 'ACID-compliant relational database with row-level locking.',
  },
  {
    name: 'Docker',
    category: 'DevOps & Cloud',
    basePrice: 500,
    icon: 'cloud',
    desc: 'Containerized runtime for reproducible service deployments.',
  },
  {
    name: 'PyTorch',
    category: 'AI & Machine Learning',
    basePrice: 500,
    icon: 'ai',
    desc: 'Deep learning framework for neural inference and training.',
  },
];

const ENVELOPE_EXAMPLES = [
  {
    kind: 'ADVANTAGE',
    title: 'Angel Grant (+1,500 DC)',
    text: 'Instant +1,500 Demi Cash credited to your wallet for upcoming lots.',
  },
  {
    kind: 'DISADVANTAGE',
    title: 'Polyglot Constraint',
    text: 'Must integrate a second backend language or CLI tool into your MVP.',
  },
];

export function InteractiveAuctionDemo() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [bidPrice, setBidPrice] = useState(800);
  const [leader, setLeader] = useState('NullPointers (T02)');
  const [timerSec, setTimerSec] = useState(14);
  const [bidHistory, setBidHistory] = useState<Array<{ team: string; amount: number }>>([
    { team: 'NullPointers', amount: 800 },
    { team: 'QuantumForge', amount: 600 },
  ]);

  const [envRevealed, setEnvRevealed] = useState(false);
  const [envIdx, setEnvIdx] = useState(0);

  const activeLot = DEMO_LOTS[selectedIdx];

  useEffect(() => {
    const t = setInterval(() => {
      setTimerSec((prev) => (prev > 1 ? prev - 1 : 18));
    }, 1000);
    return () => clearInterval(t);
  }, []);

  function selectLot(idx: number) {
    setSelectedIdx(idx);
    setBidPrice(DEMO_LOTS[idx].basePrice);
    setLeader('Opening Bid');
    setTimerSec(30);
    setBidHistory([]);
  }

  function simulateBid(inc: number) {
    const nextPrice = leader === 'Opening Bid' && inc === 0 ? activeLot.basePrice : bidPrice + inc;
    setBidPrice(nextPrice);
    setLeader('Your Squad (Demo)');
    setTimerSec((prev) => Math.max(prev, 10)); // Soft-close reset to 10s
    setBidHistory((prev) => [{ team: 'Your Squad', amount: nextPrice }, ...prev].slice(0, 4));
  }

  function simulateRivalBid() {
    const rivals = ['ByteBandits', 'KernelPanic', 'NeuralNinjas', 'RootAccess'];
    const rival = rivals[Math.floor(Math.random() * rivals.length)];
    const nextPrice = bidPrice + 100;
    setBidPrice(nextPrice);
    setLeader(rival);
    setTimerSec((prev) => Math.max(prev, 10));
    setBidHistory((prev) => [{ team: rival, amount: nextPrice }, ...prev].slice(0, 4));
  }

  function renderIcon(icon: DemoLot['icon']) {
    switch (icon) {
      case 'code':
        return <Code2 className="h-4 w-4 text-[#48E5E2]" />;
      case 'db':
        return <Database className="h-4 w-4 text-[#48E5E2]" />;
      case 'cloud':
        return <Cloud className="h-4 w-4 text-[#A855F7]" />;
      case 'ai':
        return <Cpu className="h-4 w-4 text-[#A855F7]" />;
    }
  }

  const currentEnv = ENVELOPE_EXAMPLES[envIdx];

  return (
    <section className="relative z-10 mx-auto max-w-6xl px-6 py-16">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-pixel-sm text-[10px] uppercase tracking-[0.2em] text-[#48E5E2]">
            Interactive Arena Preview
          </p>
          <h2 className="font-pixel mt-1 text-2xl font-bold tracking-wide text-white sm:text-3xl">
            EXPERIENCE LIVE BIDDING
          </h2>
        </div>
        <p className="text-xs text-[#9B95B8]">
          Test soft-close resets (+10s) and blind Mystery Envelopes before logging in.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Left: Interactive Lot Sandbox */}
        <div className="lg:col-span-7 rounded-2xl border border-[#2A2250] bg-[#0D0A1C]/90 p-6 backdrop-blur-sm space-y-6">
          {/* Tech Pedestal Selector */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DEMO_LOTS.map((lot, idx) => (
              <button
                key={lot.name}
                type="button"
                onClick={() => selectLot(idx)}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-all ${
                  selectedIdx === idx
                    ? 'border-[#48E5E2]/60 bg-[#151130] text-white shadow-[0_0_20px_-6px_rgba(72,229,226,0.35)]'
                    : 'border-[#241D44] bg-[#090616] text-[#9B95B8] hover:border-[#3A2F6E] hover:text-white'
                }`}
              >
                {renderIcon(lot.icon)}
                <span className="truncate">{lot.name}</span>
              </button>
            ))}
          </div>

          {/* Active Demo Lot Stage */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#241D44] pb-5">
            <div>
              <span className="rounded border border-[#2D2454] bg-[#14102B] px-2.5 py-0.5 text-[11px] font-medium text-[#B9B3D6]">
                {activeLot.category}
              </span>
              <h3 className="font-pixel mt-2.5 text-3xl font-bold text-white">{activeLot.name}</h3>
              <p className="mt-1 text-xs text-[#9B95B8]">{activeLot.desc}</p>
            </div>

            <div className="rounded-xl border border-[#241D44] bg-[#060411] px-4 py-2 text-center min-w-[88px]">
              <p className="font-pixel-sm text-[9px] uppercase tracking-wider text-[#8C85AB]">Soft Close</p>
              <p
                className={`font-pixel text-2xl font-bold tabular-nums ${
                  timerSec <= 10 ? 'text-[#48E5E2]' : 'text-white'
                }`}
              >
                00:{String(timerSec).padStart(2, '0')}
              </p>
            </div>
          </div>

          {/* Price + Leader */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#241D44] bg-[#060411] p-4">
              <p className="font-pixel-sm text-[9px] uppercase tracking-wider text-[#8C85AB]">Current Bid</p>
              <p className="font-pixel mt-1 text-3xl font-bold text-[#48E5E2] tabular-nums">
                {formatDC(bidPrice)}
              </p>
            </div>
            <div className="rounded-xl border border-[#241D44] bg-[#060411] p-4">
              <p className="font-pixel-sm text-[9px] uppercase tracking-wider text-[#8C85AB]">Leading Squad</p>
              <p className="mt-1 text-lg font-semibold text-white truncate">{leader}</p>
            </div>
          </div>

          {/* Interactive Bid Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {[100, 250, 500].map((inc) => (
              <button
                key={inc}
                type="button"
                onClick={() => simulateBid(inc)}
                className="rounded-lg bg-[#48E5E2] px-3.5 py-2 font-mono text-xs font-semibold text-[#060411] hover:bg-[#6BF0ED] active:scale-[0.98] transition-all"
              >
                +{inc} ({formatDC(bidPrice + inc)})
              </button>
            ))}
            <button
              type="button"
              onClick={simulateRivalBid}
              className="rounded-lg border border-[#3A2F6E] bg-[#151130] px-3.5 py-2 text-xs font-medium text-[#D8D4EB] hover:border-[#A855F7]/60 hover:text-white transition-colors"
            >
              <Gavel className="mr-1.5 inline h-3.5 w-3.5 text-[#A855F7]" />
              Simulate Rival Outbid
            </button>
            <button
              type="button"
              onClick={() => selectLot(selectedIdx)}
              className="ml-auto rounded-lg border border-[#241D44] p-2 text-[#8C85AB] hover:text-white transition-colors"
              title="Reset demo lot"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Mini Ticker */}
          {bidHistory.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {bidHistory.map((b, i) => (
                <span
                  key={`${b.team}-${b.amount}-${i}`}
                  className="rounded-md border border-[#241D44] bg-[#060411] px-2.5 py-1 text-[11px] text-[#B9B3D6]"
                >
                  {b.team}: <strong className="font-mono text-[#48E5E2]">{formatDC(b.amount)}</strong>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Right: Interactive Mystery Envelope Flip Card */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-[#2A2250] bg-[#0D0A1C]/90 p-6 backdrop-blur-sm">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#3B2E6B] bg-[#161032] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#C084FC]">
                <Sparkles className="h-3 w-3" />
                Mystery Envelope
              </span>
              <span className="font-mono text-xs text-[#8C85AB]">4 Total in Round 2</span>
            </div>

            <div
              onClick={() => setEnvRevealed((v) => !v)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setEnvRevealed((v) => !v);
                }
              }}
              className={`mt-5 cursor-pointer rounded-xl border p-6 transition-all ${
                envRevealed
                  ? 'border-[#48E5E2]/50 bg-[#090616]'
                  : 'border-[#3A2F6E] bg-gradient-to-br from-[#140F2D] to-[#090616] hover:border-[#A855F7]/70'
              }`}
            >
              {!envRevealed ? (
                <div className="py-6 text-center space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#3B2E6B] bg-[#161032] text-[#C084FC]">
                    <Lock className="h-6 w-6" />
                  </div>
                  <p className="text-base font-semibold text-white">Sealed Mystery Envelope #1</p>
                  <p className="text-xs text-[#9B95B8]">
                    Auctioned blind at unannounced gaps. Click to preview how the reveal works after sale.
                  </p>
                </div>
              ) : (
                <div className="py-3 space-y-3">
                  <span
                    className={`inline-block rounded px-2 py-0.5 text-[10px] font-bold tracking-wider ${
                      currentEnv.kind === 'ADVANTAGE'
                        ? 'bg-[#48E5E2]/15 text-[#48E5E2] border border-[#48E5E2]/40'
                        : 'bg-[#A855F7]/15 text-[#C084FC] border border-[#A855F7]/40'
                    }`}
                  >
                    {currentEnv.kind}
                  </span>
                  <h4 className="text-lg font-bold text-white">{currentEnv.title}</h4>
                  <p className="text-sm leading-relaxed text-[#B9B3D6]">{currentEnv.text}</p>
                  <p className="pt-2 text-[11px] text-[#8C85AB]">Click card to seal again</p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between gap-2 pt-3 border-t border-[#241D44]">
            <button
              type="button"
              onClick={() => {
                setEnvRevealed(true);
                setEnvIdx((i) => (i === 0 ? 1 : 0));
              }}
              className="rounded-lg border border-[#2D2454] bg-[#14102B] px-3.5 py-2 text-xs font-medium text-[#E5E2F5] hover:border-[#48E5E2]/50 transition-colors"
            >
              Preview {envIdx === 0 ? 'Disadvantage' : 'Advantage'} Example
            </button>
            <button
              type="button"
              onClick={() => setEnvRevealed((v) => !v)}
              className="text-xs font-medium text-[#48E5E2] hover:underline"
            >
              {envRevealed ? 'Hide Contents' : 'Reveal Envelope →'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
