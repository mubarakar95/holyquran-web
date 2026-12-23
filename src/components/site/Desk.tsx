"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { auraOfSurah, auraStyle, type AuraName } from "@/lib/aura";
import { moves } from "@/lib/light";
import { inMushaf, openingAt, pageIn, turnTo, useOpening, useWhole } from "@/lib/mushaf";
import { JUZ_PAGES } from "@/lib/pages";
import { useLastRead } from "@/lib/reading";
import { HOME } from "@/lib/site";
import { SURAHS } from "@/lib/surahs";
import Rail, { type Open } from "./Rail";
import SiteFooter from "./SiteFooter";
import SiteHeader from "./SiteHeader";

const AURAS: Record<string, AuraName> = { search: "sky", bookmarks: "orchid", learn: "sage", mushtabihat: "orchid" };

function openAt(path: string, last: string | null): Open | null {
  const [, place, id] = path.split("/");
  if (place === "surah" || place === "juz") return { by: place, id: +id };
  return path === HOME ? { by: "surah", id: last ? +last.split(":")[0] : 1 } : null;
}

/**
 * The site in one window. It does not scroll: its header, the list of surahs
 * and the stage stay where they are, and what is long scrolls within them.
 * On a phone it is an ordinary page.
 */
export default function Desk({ children }: { children: ReactNode }) {
  const path = usePathname();
  const last = useLastRead();
  // What was pressed is lit at once, before its page has come.
  const [picked, setPicked] = useState<{ open: Open; from: string } | null>(null);
  const mushaf = inMushaf(path);
  const whole = useWhole() && mushaf;
  const opening = useOpening();
  const at = mushaf ? (opening ?? openingAt(pageIn(path) ?? 1)) : null;
  const open: Open | null = at ? { by: "surah", id: at.surah, juz: at.juz } : picked?.from === path ? picked.open : openAt(path, last);
  const aura = open ? (open.by === "juz" ? "sky" : auraOfSurah(open.id)) : (AURAS[path.split("/")[1]] ?? "sage");

  const desk = useFlow();
  useKeptScroll(path);

  return (
    <div className="site" data-home={path === HOME || undefined} data-mushaf={mushaf || undefined} data-whole={whole || undefined} style={auraStyle(aura)}>
      <SiteHeader />
      <div ref={desk} className="desk">
        <div className="flow" aria-hidden />
        <svg className="flow-rim" aria-hidden><path /></svg>
        <Rail
          open={open}
          mushaf={mushaf}
          onPick={(o, e) => {
            if (!mushaf) setPicked({ open: o, from: path });
            // The mushaf that is open turns to it, as a book does.
            else if (turnTo(o.by === "juz" ? JUZ_PAGES[o.id - 1] : SURAHS[o.id - 1].page, o.by === "surah" ? o.id : null)) e.preventDefault();
          }}
        />
        <main id="content" className="stage">{children}</main>
      </div>
      <SiteFooter />
    </div>
  );
}

const RADIUS = 34;
const FILLET = 18;
const TURN = 560;
/** How far the light of a row reaches into the stage. */
const BLOOM = 170;
/** While the site is opening, light is where it should be and does not travel there. */
const OPENING = 900;
const ease = (t: number) => 1 - (1 - t) ** 4;

/** The outline of the stage, joined to the row at `tongue` by soft corners. */
function outline(x0: number, y0: number, x1: number, y1: number, tongue: { x: number; a: number; b: number } | null) {
  const r = RADIUS;
  const right = `H${x1 - r}a${r} ${r} 0 0 1 ${r} ${r}V${y1 - r}a${r} ${r} 0 0 1 ${-r} ${r}`;
  if (!tongue) return `M${x0 + r} ${y0}${right}H${x0 + r}a${r} ${r} 0 0 1 ${-r} ${-r}V${y0 + r}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
  const { x, a, b } = tongue;
  // Near a corner of the stage there is less room for both curves.
  const [above, below] = [Math.max(0, a - y0), Math.max(0, y1 - b)];
  const [f1, f2] = [Math.min(FILLET, above / 2), Math.min(FILLET, below / 2)];
  const [r1, r2] = [Math.min(r, above - f1), Math.min(r, below - f2)];
  const t = Math.min(23, (b - a) / 2);
  return [
    `M${x0 + r1} ${y0}${right}`,
    `H${x0 + r2}a${r2} ${r2} 0 0 1 ${-r2} ${-r2}V${b + f2}a${f2} ${f2} 0 0 0 ${-f2} ${-f2}`,
    `H${x + t}a${t} ${t} 0 0 1 ${-t} ${-t}V${a + t}a${t} ${t} 0 0 1 ${t} ${-t}`,
    `H${x0 - f1}a${f1} ${f1} 0 0 0 ${f1} ${-f1}V${y0 + r1}a${r1} ${r1} 0 0 1 ${r1} ${-r1}Z`,
  ].join("");
}

/** Pours the light of the open row into the stage, as one piece of glass, wherever the list is scrolled to. */
function useFlow() {
  const desk = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = desk.current!;
    const lit = box.querySelector<HTMLElement>(".flow")!;
    const rim = box.querySelector(".flow-rim > path")!;
    const stage = box.querySelector<HTMLElement>(".stage")!;
    const list = box.querySelector<HTMLElement>(".rail-list")!;
    const wide = matchMedia("(min-width: 1024px)");
    let frame = 0;
    // Where in the list the light is, and where it is going.
    let at: number | null = null;
    let from = 0;
    let to: number | null = null;
    let since = 0;
    const born = performance.now();

    const draw = () => {
      frame = 0;
      if (!wide.matches) {
        delete box.dataset.lit;
        return;
      }
      const o = box.getBoundingClientRect();
      const s = stage.getBoundingClientRect();
      const l = list.getBoundingClientRect();
      const row = list.querySelector<HTMLElement>("[aria-current]");
      let tongue = null;
      if (row) {
        const now = performance.now();
        if (to !== row.offsetTop) {
          from = now - born < OPENING ? row.offsetTop : (at ?? row.offsetTop);
          to = row.offsetTop;
          since = now;
        }
        const t = moves() ? Math.min(1, (now - since) / TURN) : 1;
        at = from + (to - from) * ease(t);
        if (t < 1) soon();
        const top = l.top - o.top + at - list.scrollTop;
        const a = Math.max(top, l.top - o.top);
        const b = Math.min(top + row.offsetHeight, l.bottom - o.top);
        const x = row.getBoundingClientRect().left - o.left;
        if (b - a > 4) tongue = { x, a, b };
        // The core fills the row, and its corona burns out into the stage.
        const half = (s.left - o.left - x) / 2;
        lit.style.setProperty("--heart", `${x + half}px`);
        lit.style.setProperty("--y", `${top + row.offsetHeight / 2}px`);
        lit.style.setProperty("--reach", `${half + BLOOM}px`);
        lit.style.setProperty("--dark", `${((half / (half + BLOOM)) * 100 + 1).toFixed(1)}%`);
      } else at = to = null;
      const d = outline(s.left - o.left, s.top - o.top, s.right - o.left, s.bottom - o.top, tongue);
      lit.style.clipPath = `path("${d}")`;
      rim.setAttribute("d", d);
      box.dataset.lit = tongue ? "row" : "stage";
    };
    const soon = () => {
      frame ||= requestAnimationFrame(draw);
    };

    draw();
    list.addEventListener("scroll", draw, { passive: true });
    wide.addEventListener("change", soon);
    const sized = new ResizeObserver(soon);
    [box, stage, list].forEach((e) => sized.observe(e));
    const changed = new MutationObserver(soon);
    changed.observe(list, { childList: true, subtree: true, attributeFilter: ["aria-current"] });
    return () => {
      cancelAnimationFrame(frame);
      list.removeEventListener("scroll", draw);
      wide.removeEventListener("change", soon);
      sized.disconnect();
      changed.disconnect();
    };
  }, []);
  return desk;
}

/** A browser keeps the place in a page that scrolls, but not in a part of one. This keeps it for going back. */
function useKeptScroll(path: string) {
  const kept = useRef({ places: new Map<string, number>(), back: false });

  useEffect(() => {
    const k = kept.current;
    const scrolled = (e: Event) => {
      if (e.target instanceof HTMLElement && e.target.classList.contains("main-scroll")) k.places.set(location.pathname, e.target.scrollTop);
    };
    const popped = () => {
      k.back = true;
    };
    document.addEventListener("scroll", scrolled, { capture: true, passive: true });
    window.addEventListener("popstate", popped);
    return () => {
      document.removeEventListener("scroll", scrolled, { capture: true });
      window.removeEventListener("popstate", popped);
    };
  }, []);

  useEffect(() => {
    const k = kept.current;
    const pane = document.querySelector<HTMLElement>(".main-scroll");
    if (pane && k.back) pane.scrollTop = k.places.get(path) ?? pane.scrollTop;
    k.back = false;
    // So that the keys that scroll a page scroll this.
    const on = document.activeElement;
    if (pane && (!on || on === document.body || on.closest(".rail-list"))) pane.focus({ preventScroll: true });
  }, [path]);
}
