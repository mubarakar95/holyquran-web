"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import DotNumber from "@/components/glass/DotNumber";
import { AURAS, rgb } from "@/lib/aura";
import { ambient, paint } from "@/lib/light";
import { surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";

const INNER = 292;
const RAYS = SURAHS.map((s, i) => {
  const angle = (i / SURAHS.length) * Math.PI * 2;
  const end = INNER + 24 + 168 * Math.sqrt(s.ayahs / 286);
  const at = (r: number) => [(Math.sin(angle) * r).toFixed(1), (-Math.cos(angle) * r).toFixed(1)];
  return { from: at(INNER), to: at(end) };
});
const TOUR = 2400;

/** The whole Quran as one light: a ray for each surah, as long as its ayahs. */
export default function Ring({ full }: { full: boolean }) {
  const router = useRouter();
  const light = useRef<HTMLCanvasElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const [seen, setSeen] = useState(false);
  const surah = SURAHS[at];

  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting));
    watch.observe(place.current!);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (!seen || held || !full) return;
    const on = setInterval(() => !document.hidden && setAt((n) => (n + 1) % SURAHS.length), TOUR);
    return () => clearInterval(on);
  }, [seen, held, full]);

  useEffect(() => {
    if (!seen) return;
    const draw = () => {
      const canvas = light.current;
      if (!canvas) return;
      const size = canvas.clientWidth;
      const { edge, shift, mid, glow, core } = AURAS.clay;
      paint("aura", canvas, size, size, 0.6, {
        uTouch: [0, 0], uPress: 0, uHeart: [size / 2, size / 2, size * 0.19, size * 0.19], uSpread: size * 0.24, uRadius: 0, uAlpha: 1, uDay: 0.1, uBevel: 0,
        uEdge: rgb(edge), uShift: rgb(shift), uMid: rgb(mid), uGlow: rgb(glow), uCore: rgb(core),
      });
    };
    draw();
    return full ? ambient.listen(draw) : undefined;
  }, [seen, full]);

  const under = (e: PointerEvent) => {
    // It turns and grows as the page goes by, so its own transform is taken off first.
    const box = place.current!.getBoundingClientRect();
    const now = new DOMMatrix(getComputedStyle(place.current!).transform);
    const unit = (Math.hypot(now.a, now.b) * place.current!.offsetWidth) / 1000;
    const x = (e.clientX - box.left - box.width / 2) / unit;
    const y = (e.clientY - box.top - box.height / 2) / unit;
    const far = Math.hypot(x, y);
    if (far < INNER - 30 || far > 500) return null;
    const round = (Math.atan2(x, -y) - Math.atan2(now.b, now.a)) / (Math.PI * 2) + 2;
    return Math.round((round % 1) * SURAHS.length) % SURAHS.length;
  };
  const move = (e: PointerEvent) => {
    const found = under(e);
    setHeld(found !== null);
    if (found !== null) setAt(found);
  };

  return (
    <div
      ref={place}
      className="surah-ring"
      data-held={held || undefined}
      onPointerMove={move}
      onPointerDown={move}
      onPointerLeave={() => setHeld(false)}
      onClick={(e) => held && (e.nativeEvent as globalThis.PointerEvent).pointerType === "mouse" && router.push(surahHref(at + 1))}
    >
      <canvas ref={light} aria-hidden />
      <svg aria-hidden viewBox="-500 -500 1000 1000">
        {RAYS.map(({ from, to }, i) => (
          <line key={i} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} pathLength={1} data-on={i === at || undefined} data-madinan={SURAHS[i].madinan || undefined} style={{ "--i": i } as CSSProperties} />
        ))}
      </svg>
      <Link href={surahHref(at + 1)} prefetch={false} aria-label={`Surah ${surah.name}`}>
        <DotNumber text={`${at + 1}`} height={28} />
        <span key={at} lang="ar" className="arabic">{surah.arabic}</span>
        <b>{surah.name}</b>
        <small>{surah.meaning}, {surah.ayahs} ayahs</small>
      </Link>
    </div>
  );
}
