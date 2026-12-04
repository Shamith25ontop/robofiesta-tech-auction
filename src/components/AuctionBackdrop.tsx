'use client';

import { useEffect, useState } from 'react';
import { Gavel, Cpu, Database, Cloud, Code2, Lock, Coins, Terminal } from 'lucide-react';

export function AuctionBackdrop() {
  const [cursor, setCursor] = useState({ x: 50, y: 20 });

  useEffect(() => {
    function onMove(e: MouseEvent) {
      const x = (e.clientX / window.innerWidth) * 100;
      const y = (e.clientY / window.innerHeight) * 100;
      setCursor({ x, y });
    }
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#060411]"
    >
      {/* Interactive Cursor Spotlight */}
      <div
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background: `radial-gradient(620px circle at ${cursor.x}% ${cursor.y}%, rgba(72, 229, 226, 0.10), rgba(139, 92, 246, 0.06) 40%, transparent 70%)`,
        }}
      />

      {/* Top & Side Cosmic Radial Glows matching the Tech Auction poster */}
      <div className="absolute -top-40 left-1/2 h-[540px] w-[920px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.20),transparent_70%)] blur-2xl" />
      <div className="absolute top-[28%] -left-40 h-[460px] w-[520px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(72,229,226,0.11),transparent_70%)] blur-2xl" />
      <div className="absolute bottom-[-120px] right-[-100px] h-[520px] w-[620px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(168,85,247,0.15),transparent_70%)] blur-2xl" />

      {/* Subtle architectural cyber-grid illuminated near cursor */}
      <div
        className="absolute inset-0 opacity-[0.20]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(72,229,226,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(139,92,246,0.18) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: `radial-gradient(ellipse 85% 75% at ${cursor.x}% ${Math.min(cursor.y + 10, 80)}%, #000 35%, transparent 100%)`,
          WebkitMaskImage: `radial-gradient(ellipse 85% 75% at ${cursor.x}% ${Math.min(cursor.y + 10, 80)}%, #000 35%, transparent 100%)`,
        }}
      />

      {/* Poster-inspired Floating Auction & Tech Symbols */}
      <div className="absolute inset-0 overflow-hidden opacity-[0.13]">
        <Gavel className="absolute left-[4%] top-[18%] h-14 w-14 -rotate-12 text-[#48E5E2]" />
        <Code2 className="absolute left-[11%] top-[68%] h-16 w-16 rotate-6 text-[#A855F7]" />
        <Database className="absolute left-[42%] top-[14%] h-11 w-11 -rotate-6 text-[#48E5E2]" />
        <Cpu className="absolute right-[6%] top-[24%] h-16 w-16 rotate-12 text-[#48E5E2]" />
        <Cloud className="absolute right-[14%] top-[74%] h-14 w-14 -rotate-6 text-[#A855F7]" />
        <Lock className="absolute left-[24%] bottom-[12%] h-10 w-10 rotate-12 text-[#C084FC]" />
        <Coins className="absolute right-[28%] top-[10%] h-10 w-10 -rotate-12 text-[#48E5E2]" />
        <Terminal className="absolute right-[4%] bottom-[18%] h-12 w-12 rotate-6 text-[#48E5E2]" />
      </div>

      {/* Subtle watermarked auction callouts */}
      <div className="font-pixel-sm hidden lg:block select-none opacity-[0.06] text-[#48E5E2]">
        <span className="absolute left-[6%] top-[44%] text-xs tracking-[0.25em] -rotate-90">
          500 DC · GOING ONCE
        </span>
        <span className="absolute right-[3%] top-[52%] text-xs tracking-[0.25em] rotate-90">
          BID · BUILD · WIN
        </span>
      </div>

      {/* Poster-inspired SVG Circuit Traces & Node Accents */}
      <svg
        className="absolute inset-0 h-full w-full opacity-35"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="circuit-cyan" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#48E5E2" stopOpacity="0" />
            <stop offset="50%" stopColor="#48E5E2" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#A855F7" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="circuit-violet" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#A855F7" stopOpacity="0" />
            <stop offset="50%" stopColor="#A855F7" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#48E5E2" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path
          d="M 0 140 L 140 140 L 190 190 L 360 190"
          fill="none"
          stroke="url(#circuit-cyan)"
          strokeWidth="1.2"
        />
        <circle cx="360" cy="190" r="3" fill="#48E5E2" opacity="0.7" />
        <circle cx="140" cy="140" r="2.5" fill="#A855F7" opacity="0.6" />

        <path
          d="M 1920 180 L 1660 180 L 1600 240 L 1420 240"
          fill="none"
          stroke="url(#circuit-violet)"
          strokeWidth="1.2"
        />
        <circle cx="1420" cy="240" r="3" fill="#A855F7" opacity="0.7" />

        <path
          d="M 0 680 L 180 680 L 240 620 L 420 620"
          fill="none"
          stroke="url(#circuit-violet)"
          strokeWidth="1.1"
        />
        <circle cx="420" cy="620" r="2.5" fill="#48E5E2" opacity="0.6" />

        <g fill="#48E5E2" opacity="0.45">
          <rect x="12%" y="12%" width="6" height="2" />
          <rect x="12%" y="12%" width="2" height="6" transform="translate(2,-2)" />
          <rect x="84%" y="16%" width="6" height="2" />
          <rect x="84%" y="16%" width="2" height="6" transform="translate(2,-2)" />
          <rect x="48%" y="8%" width="5" height="2" />
          <rect x="48%" y="8%" width="2" height="5" transform="translate(1.5,-1.5)" />
        </g>
        <g fill="#A855F7" opacity="0.5">
          <circle cx="26%" cy="22%" r="2" />
          <circle cx="72%" cy="11%" r="2" />
          <circle cx="91%" cy="38%" r="2" />
          <circle cx="7%" cy="48%" r="2" />
        </g>
      </svg>
    </div>
  );
}
