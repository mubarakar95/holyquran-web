"use client";

import Link from "next/link";
import { forwardRef, useEffect, useRef } from "react";
import AuraCard from "@/components/glass/AuraCard";
import { Bead, Segments, SwitchRow, TINTS } from "@/components/glass/kit";
import Qalam from "@/components/glass/Qalam";
import { useTheme } from "@/components/glass/useTheme";
import ContinueReading from "@/components/site/ContinueReading";
import HomeFigures from "@/components/site/HomeFigures";
import Listen from "@/components/site/Listen";
import { outline } from "@/components/site/outline";
import { COLUMNS } from "@/components/site/SiteFooter";
import { auraOfSurah, auraStyle } from "@/lib/aura";
import { useLastRead } from "@/lib/reading";
import { wearTheme } from "@/lib/theme";

/** The surahs often read are on the shelf, where they can be heard too. */
const WAYS = COLUMNS.filter((c) => c.title !== "Often read").map((c) => (c.title === "Site" ? { ...c, links: [["Front page", "/"], ...c.links] } : c));

interface Props {
  on: boolean;
  pairs: number;
  full: boolean;
  onMotion: (full: boolean) => void;
  onBack: () => void;
  onAgain: () => void;
}

/** The stage of the site, with its tab, which comes up over the city as you go on past it. Journey.tsx moves it. */
const Foot = forwardRef<HTMLElement, Props>(function Foot({ on, pairs, full, onMotion, onBack, onAgain }, ref) {
  const theme = useTheme();
  const last = useLastRead();
  const lit = useRef<HTMLDivElement>(null);
  const rim = useRef<SVGPathElement>(null);
  const tab = useRef<HTMLButtonElement>(null);

  // One piece of glass with its tab, as the stage of the site is. Its lower corners are out of sight.
  useEffect(() => {
    const [pane, on, edge] = [lit.current!, tab.current!, rim.current!];
    const sized = new ResizeObserver(() => {
      const [w, h, x] = [pane.offsetWidth, pane.offsetHeight, on.offsetLeft];
      const d = outline(0, on.offsetHeight, w, h + 40, null, on.offsetWidth ? { y: 0, a: x, b: x + on.offsetWidth } : null);
      pane.style.clipPath = `path("${d}")`;
      edge.setAttribute("d", d);
    });
    sized.observe(pane);
    sized.observe(on);
    return () => sized.disconnect();
  }, []);

  return (
    <footer ref={ref} className="journey-foot" style={auraStyle(auraOfSurah(last ? +last.split(":")[0] : 1))} inert={!on}>
      <div ref={lit} className="foot-lit" aria-hidden />
      <svg className="foot-rim" aria-hidden><path ref={rim} /></svg>
      <button ref={tab} type="button" className="foot-tab" onClick={onBack}>
        <Qalam name="chevronDown" size={21} nuqta="var(--mid)" />
        <span>The city <small>Go back to it</small></span>
      </button>
      <div className="foot-stage">
        <div className="stage-head">
          <h2 className="stage-title">Read it. Hear it. Keep it.</h2>
          <HomeFigures pairs={pairs} />
        </div>
        <div className="foot-bento">
          <ContinueReading className="foot-go" />
          <section aria-label="Pages" className="card foot-ways">
            {WAYS.map((c) => (
              <nav key={c.title} aria-label={c.title}>
                <h3>{c.title}</h3>
                {c.links.map(([label, href]) => <Link key={href} href={href} prefetch={false}>{label}</Link>)}
              </nav>
            ))}
          </section>
          <section aria-label="How it looks" className="card panel foot-looks">
            <div className="panel-head"><h2>How it looks</h2></div>
            <div className="px-3">
              <Segments
                label="Theme"
                options={[{ value: "light", label: "Light" }, { value: "creme", label: "Creme" }, { value: "dark", label: "Dark" }]}
                value={theme}
                onChange={wearTheme}
              />
            </div>
            <SwitchRow icon="layers" tint={TINTS.plum} label="Motion" note="Moves as you scroll" checked={full} onChange={() => onMotion(!full)} />
          </section>
          <Listen className="foot-listen" />
          <AuraCard aura="spark" radius={28} className="foot-again" onClick={onAgain}>
            <span className="flex h-full items-end justify-between gap-3">
              <span>
                <span className="block text-[19px] leading-tight font-bold tracking-[-0.03em]">Watch again</span>
                <span className="mt-0.5 block text-[13px]">From the first page</span>
              </span>
              <Bead icon="replay" size={44} />
            </span>
          </AuraCard>
        </div>
      </div>
    </footer>
  );
});
export default Foot;
