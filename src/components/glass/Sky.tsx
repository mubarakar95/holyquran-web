"use client";

import { useEffect, useMemo, useRef } from "react";
import { mix, skyOf, type AuraName, type Rgb } from "@/lib/aura";
import { moves } from "@/lib/light";
import { useTheme } from "./useTheme";
import { useLight } from "./useLight";

const TURN = 1100;
const css = (c: Rgb) => `rgb(${c.map((v) => Math.round(v * 255)).join(" ")})`;

/**
 * The page behind a screen: a gradient that drifts, follows the scroll a
 * little, and turns to the colour of `aura`. `still` holds it where it is,
 * behind the mushaf, where the glass over it would be blurred anew each time.
 */
export default function Sky({ aura, still = false }: { aura: AuraName; still?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();
  const to = useMemo(() => skyOf(aura, theme), [aura, theme]);
  const now = useRef<Rgb[] | null>(null);
  const scroll = useRef(0);

  const draw = useLight(
    canvas,
    "sky",
    () => {
      const [a, b, c, d] = now.current ?? to;
      return {
        uA: a,
        uB: b,
        uC: c,
        uD: d,
        uSilk: theme === "dark" ? 0.028 : 0.055,
        uScroll: Math.min(0.9, Math.max(-0.1, scroll.current / 2600)),
      };
    },
    { moving: !still, scale: 0.5 },
  );

  // Turns from the colours it has to the new ones.
  useEffect(() => {
    const from = now.current;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = css(mix(to[0], to[1], 0.5));

    if (!from || !moves()) {
      now.current = to;
      draw();
      return;
    }
    let frame = 0;
    const since = performance.now();
    const turn = () => {
      const t = Math.min(1, (performance.now() - since) / TURN);
      const eased = t * t * (3 - 2 * t);
      now.current = from.map((c, i) => mix(c, to[i], eased));
      draw();
      if (t < 1) frame = requestAnimationFrame(turn);
    };
    turn();
    return () => cancelAnimationFrame(frame);
  }, [to, draw]);

  useEffect(() => {
    if (still) return;
    const follow = (e: Event) => {
      if (e.target === document) scroll.current = window.scrollY;
      else if ((e.target as Element).classList.contains("main-scroll")) scroll.current = (e.target as Element).scrollTop;
    };
    document.addEventListener("scroll", follow, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", follow, { capture: true });
  }, [still]);

  return <canvas ref={canvas} className="sky" aria-hidden />;
}
