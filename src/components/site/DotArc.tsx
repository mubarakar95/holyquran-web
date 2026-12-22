import type { ReactNode } from "react";

const DOTS = 44;
const SWEEP = 280;

/** How far something has come, in dots around what is written in the middle. */
export default function DotArc({ share, size = 150, children }: { share: number; size?: number; children: ReactNode }) {
  const lit = share > 0 ? Math.max(1, Math.round(share * DOTS)) : 0;
  return (
    <span className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="-50 -50 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
        {Array.from({ length: DOTS }, (_, i) => {
          const angle = ((-90 - SWEEP / 2 + (SWEEP * i) / (DOTS - 1)) * Math.PI) / 180;
          return (
            <circle
              key={i}
              // Rounded, so that the server and the browser write the same number.
              cx={(46 * Math.cos(angle)).toFixed(2)}
              cy={(46 * Math.sin(angle)).toFixed(2)}
              r={i < lit ? 1.9 : 1.15}
              fill="currentColor"
              opacity={i < lit ? 1 : 0.32}
            />
          );
        })}
      </svg>
      {children}
    </span>
  );
}
