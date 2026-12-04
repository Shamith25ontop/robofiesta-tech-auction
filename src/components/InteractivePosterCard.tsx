'use client';

import { useState } from 'react';
import { Gavel } from 'lucide-react';

export function InteractivePosterCard() {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });
  const [gavelPulse, setGavelPulse] = useState(false);

  function handleMove(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 14;
    const rx = (0.5 - py) * 14;
    setTilt({ rx, ry, gx: px * 100, gy: py * 100 });
  }

  function handleLeave() {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 });
  }

  function triggerPulse() {
    setGavelPulse(true);
    setTimeout(() => setGavelPulse(false), 500);
  }

  return (
    <div
      className="relative w-full max-w-[340px] sm:max-w-[380px] [perspective:1000px]"
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      onClick={triggerPulse}
    >
      <div
        className={`relative cursor-pointer overflow-hidden rounded-2xl border transition-all duration-200 ease-out ${
          gavelPulse
            ? 'border-[#48E5E2] scale-[0.98] shadow-[0_0_55px_-5px_rgba(72,229,226,0.55)]'
            : 'border-[#2E2559] shadow-[0_24px_70px_-15px_rgba(72,229,226,0.22)]'
        } bg-[#0B081A]`}
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        <img
          src="/images/tech-auction-hero.webp"
          alt="TECH AUCTION — ROBOFIESTA 26' Official Artwork"
          className="block w-full h-auto object-cover select-none"
        />

        {/* Specular holographic glare */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(72,229,226,0.18), rgba(168,85,247,0.08) 35%, transparent 65%)`,
          }}
        />

        {/* Subtle interactive badge on bottom corner */}
        <div className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-[#48E5E2]/40 bg-[#060411]/85 px-2.5 py-1 text-[10px] font-medium text-[#48E5E2] backdrop-blur-md">
          <Gavel className={`h-3 w-3 ${gavelPulse ? 'animate-bounce' : ''}`} />
          {gavelPulse ? 'GOING ONCE!' : 'INTERACTIVE 3D'}
        </div>
      </div>
    </div>
  );
}
