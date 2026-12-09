'use client';
// Neo = the green orb, our AI buddy (D-94). No character art — just the living orb from the assistant (`.pw-orb`).
// `pulse` (a changing number) gives a short glow burst, e.g. when the user finishes something.
import { useEffect, useState } from 'react';

export function NeoOrb({ size = 72, pulse = 0, className = '' }: { size?: number; pulse?: number; className?: string }) {
  const [burst, setBurst] = useState(0);
  useEffect(() => { if (pulse) setBurst((b) => b + 1); }, [pulse]);
  return (
    <span className={`relative inline-block shrink-0 ${className}`} style={{ width: size, height: size }} aria-hidden>
      <span className="absolute -inset-[18%] rounded-full pw-orb-halo" />
      {burst > 0 && <span key={burst} className="absolute inset-0 rounded-full nd-orb-burst" />}
      <span className="relative block w-full h-full rounded-full pw-orb overflow-hidden" />
    </span>
  );
}
