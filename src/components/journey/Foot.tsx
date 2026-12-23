"use client";

import Link from "next/link";
import { forwardRef } from "react";
import { IconButton } from "@/components/glass/kit";
import Qalam from "@/components/glass/Qalam";
import { useTheme } from "@/components/glass/useTheme";
import { COLUMNS } from "@/components/site/SiteFooter";
import type { Theme } from "@/lib/aura";
import { SITE_NAME } from "@/lib/site";
import { wearTheme } from "@/lib/theme";

const WINDOW = "M3 78V36C3 19 17 13 28 2C39 13 53 19 53 36V78Z";
/** The same view at three hours: its sky from top to bottom, its hills, and its sun or moon. */
const HOURS: { theme: Theme; name: string; sky: [string, string]; hill: string; sun: string; at: [x: number, y: number] }[] = [
  { theme: "light", name: "Light", sky: ["#a9b4ff", "#ffd3dc"], hill: "#e58aa0", sun: "#fff6d8", at: [36, 30] },
  { theme: "creme", name: "Creme", sky: ["#ffb566", "#fff0c4"], hill: "#cf7a3c", sun: "#fffbe6", at: [28, 52] },
  { theme: "dark", name: "Dark", sky: ["#0e0b3a", "#5a45a8"], hill: "#241a63", sun: "#ffe9b8", at: [20, 28] },
];

interface Props {
  on: boolean;
  go: { href: string; label: string };
  onBack: () => void;
  onAgain: () => void;
}

/** The quay that the city stands behind, which comes up as you go on past it. Journey.tsx moves it. */
const Foot = forwardRef<HTMLElement, Props>(function Foot({ on, go, onBack, onAgain }, ref) {
  const theme = useTheme();
  return (
    <footer ref={ref} className="journey-foot" inert={!on}>
      <svg aria-hidden className="foot-wall" width="100%" height="72">
        <defs>
          <pattern id="foot-crest" width="40" height="28" patternUnits="userSpaceOnUse">
            <path d="M0 28V21C9 21 5 11 20 1C35 11 31 21 40 21V28Z" />
          </pattern>
          <pattern id="foot-tiles" y="28" width="88" height="44" patternUnits="userSpaceOnUse">
            <rect width="88" height="44" fill="#0c4f4b" />
            {[0, 1].map((i) => (
              <g key={i} transform={`translate(${22 + i * 44} 22)`}>
                <path d="M-22-22-11-22-22-11ZM22-22V-11L11-22ZM22 22H11L22 11ZM-22 22V11L-11 22Z" fill="#e8a13c" />
                <path d="M-11-11H11V11H-11ZM0-15.6 15.6 0 0 15.6-15.6 0Z" fill={i ? "#2b4f9e" : "#d5472f"} stroke="#ffd98f" strokeWidth="1.6" />
                <circle r="5" fill="#ffd98f" />
                <circle r="2" fill={i ? "#d5472f" : "#0c4f4b"} />
              </g>
            ))}
          </pattern>
        </defs>
        <rect width="100%" height="28" fill="url(#foot-crest)" />
        <rect y="28" width="100%" height="44" fill="url(#foot-tiles)" />
        <path d="M0 28H9999M0 72H9999" stroke="#ffd98f" strokeWidth="2" />
      </svg>
      <div className="foot-in">
        <div className="foot-lead">
          <h2><span>Read it.</span> <span>Hear it.</span> <span>Keep it.</span></h2>
          <p>The Quran in Arabic, English and Malayalam, with tools for learning it by heart.</p>
          <span>
            <Link href={go.href} className="foot-go">{go.label} <Qalam name="arrowRight" size={20} nuqta="#c2392b" /></Link>
            <button type="button" className="foot-again" onClick={onAgain}><Qalam name="replay" size={19} nuqta="#ffd98f" /> Watch again</button>
          </span>
        </div>
        {COLUMNS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <h3>{c.title}</h3>
            {c.title === "Site" && <Link href="/" prefetch={false}>Front page</Link>}
            {c.links.map(([label, href]) => <Link key={href} href={href} prefetch={false}>{label}</Link>)}
          </nav>
        ))}
        <div role="group" aria-labelledby="foot-light" className="foot-light">
          <h3 id="foot-light">Light of the site</h3>
          {HOURS.map(({ theme: own, name, sky, hill, sun, at }) => (
            <button key={own} type="button" aria-pressed={theme === own} onClick={() => wearTheme(own)}>
              <svg viewBox="0 0 56 80" aria-hidden>
                <defs>
                  <linearGradient id={`sky-${own}`} x2="0" y2="1"><stop stopColor={sky[0]} /><stop offset="0.85" stopColor={sky[1]} /></linearGradient>
                  <clipPath id={`pane-${own}`}><path d={WINDOW} /></clipPath>
                </defs>
                <g clipPath={`url(#pane-${own})`}>
                  <path d={WINDOW} fill={`url(#sky-${own})`} />
                  <circle cx={at[0]} cy={at[1]} r="7" fill={sun} />
                  <path d="M0 62C14 52 24 54 34 60S50 62 56 56V80H0Z" fill={hill} />
                </g>
                <path d={WINDOW} className="foot-frame" />
              </svg>
              {name}
            </button>
          ))}
        </div>
      </div>
      <p className="foot-name" aria-hidden>{SITE_NAME}</p>
      <IconButton icon="chevronDown" label="Back to the city" className="foot-back" onClick={onBack} />
    </footer>
  );
});
export default Foot;
