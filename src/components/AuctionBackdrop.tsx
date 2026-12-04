'use client';

import { useEffect, useState } from 'react';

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
          background: `radial-gradient(600px circle at ${cursor.x}% ${cursor.y}%, rgba(72, 229, 226, 0.09), rgba(139, 92, 246, 0.05) 40%, transparent 70%)`,
        }}
      />

      {/* Top & Side Cosmic Radial Glows matching the Tech Auction poster */}
      <div className="absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.18),transparent_70%)] blur-2xl" />
      <div className="absolute top-[28%] -left-40 h-[460px] w-[520px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(72,229,226,0.10),transparent_70%)] blur-2xl" />
      <div className="absolute bottom-[-120px] right-[-100px] h-[520px] w-[620px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(168,85,247,0.14),transparent_70%)] blur-2xl" />

      {/* Subtle architectural cyber-grid illuminated near cursor */}
      <div
        className="absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(72,229,226,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(139,92,246,0.16) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: `radial-gradient(ellipse 85% 70% at ${cursor.x}% ${Math.min(cursor.y + 10, 80)}%, #000 35%, transparent 100%)`,
          WebkitMaskImage: `radial-gradient(ellipse 85% 70% at ${cursor.x}% ${Math.min(cursor.y + 10, 80)}%, #000 35%, transparent 100%)`,
        }}
      />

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
