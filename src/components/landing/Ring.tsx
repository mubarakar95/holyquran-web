"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import DotNumber from "@/components/glass/DotNumber";
import { surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";
import { crown, type Crown } from "./solid/crown";
import Stage from "./solid/Stage";

const TOUR = 2400;

/** The whole Quran as one light: a blade of glass for each surah, as long as its ayahs. */
export default function Ring({ full }: { full: boolean }) {
  const router = useRouter();
  const place = useRef<HTMLDivElement>(null);
  const state = useRef<Crown>({ on: 0, rays: new Float32Array(SURAHS.length * 4) });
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
    state.current.on = at;
    place.current!.querySelector("canvas")!.dispatchEvent(new Event("redraw"));
  }, [at]);

  /** The blade nearest to the pointer, if there is one by it. */
  const under = (e: PointerEvent) => {
    const { left, top } = place.current!.getBoundingClientRect();
    const [x, y] = [e.clientX - left, e.clientY - top];
    const { rays } = state.current;
    let [near, found] = [e.pointerType === "mouse" ? 18 : 30, -1];
    for (let i = 0; i < SURAHS.length; i++) {
      const [x1, y1, x2, y2] = rays.subarray(i * 4, i * 4 + 4);
      const [dx, dy] = [x2 - x1, y2 - y1];
      const t = Math.min(1, Math.max(0, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
      const away = Math.hypot(x - x1 - dx * t, y - y1 - dy * t);
      if (away < near) [near, found] = [away, i];
    }
    return found;
  };
  const point = (e: PointerEvent) => {
    const found = under(e);
    setHeld(found >= 0);
    if (found >= 0) setAt(found);
  };

  return (
    <div
      ref={place}
      className="crown"
      data-held={held || undefined}
      onPointerMove={point}
      onPointerDown={point}
      onPointerLeave={() => setHeld(false)}
      onClick={(e) => held && (e.nativeEvent as globalThis.PointerEvent).pointerType === "mouse" && router.push(surahHref(at + 1))}
    >
      <Stage scene={crown} state={state} full={full} />
      <Link href={surahHref(at + 1)} prefetch={false} aria-label={`Surah ${surah.name}`} onClick={(e) => e.stopPropagation()}>
        <DotNumber text={`${at + 1}`} height={28} />
        <span key={at} lang="ar" className="arabic">{surah.arabic}</span>
        <b>{surah.name}</b>
        <small>{surah.meaning}, {surah.ayahs} ayahs</small>
      </Link>
    </div>
  );
}
