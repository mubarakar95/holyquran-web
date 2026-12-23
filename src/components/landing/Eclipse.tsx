"use client";

import { useCallback, useEffect, useRef } from "react";
import { AURAS, mix, rgb, type AuraName, type Rgb, type Theme } from "@/lib/aura";
import { ambient, moves, paint } from "@/lib/light";
import { SURAHS } from "@/lib/surahs";
import { useTheme } from "@/components/glass/useTheme";

/** How the rays stand: around the light, gone into the edges of a page, as a ruler, as a wave, or over a sun. */
export type Form = "ring" | "page" | "ruler" | "wave" | "sun";
export interface Scene {
  id: string;
  name: string;
  aura: AuraName;
  form: Form;
  /** The surahs it is about. */
  about?: number[];
}

const COUNT = SURAHS.length;
const LENGTHS = SURAHS.map((s) => 0.12 + 0.88 * Math.sqrt(s.ayahs / 286));
/** How far the light burns out from its heart, by the size of the heart and at most. */
const SPREAD: Record<Form, [number, number]> = { ring: [2.75, 420], page: [1.4, 300], ruler: [2.4, 330], wave: [2.75, 330], sun: [1, 400] };
const INKS: Record<Theme, { makkan: string; madinan: string; lit: string }> = {
  light: { makkan: "#5b1330", madinan: "#0b7a5c", lit: "#17181c" },
  creme: { makkan: "#6a2413", madinan: "#0b7350", lit: "#2c2419" },
  dark: { makkan: "#ff9a6b", madinan: "#3fd3a2", lit: "#ffffff" },
};

interface Box { x: number; y: number; w: number; h: number }
interface Ray { x: number; y: number; angle: number; length: number; shown: number }
interface Heart { x: number; y: number; w: number; h: number; spread: number }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const soft = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
const boxOf = (e: Element): Box => {
  const r = e.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};

function heartOf(form: Form, b: Box): Heart {
  const [by, most] = SPREAD[form];
  return { x: b.x + b.w / 2, y: b.y + b.h / 2, w: b.w / 2, h: b.h / 2, spread: Math.max(1, Math.min(most, (Math.min(b.w, b.h) / 2) * by)) };
}

function rayOf(form: Form, i: number, slot: Box, heart: Heart): Ray {
  const long = LENGTHS[i];
  const share = (i + 0.5) / COUNT;
  switch (form) {
    case "ring": {
      const angle = (i / COUNT) * Math.PI * 2;
      const r = heart.w * 1.62;
      return {
        x: heart.x + Math.sin(angle) * r,
        y: heart.y - Math.cos(angle) * r,
        // The shorter way round to upright.
        angle: angle > Math.PI ? angle - Math.PI * 2 : angle,
        length: heart.w * 0.6 * long,
        shown: 1,
      };
    }
    case "page": {
      const side = i % 2 ? 1 : -1;
      return { x: heart.x + side * (heart.w + 2 + share * 20), y: heart.y + heart.h, angle: 0, length: heart.h * 2, shown: 0 };
    }
    case "ruler":
      return { x: slot.x + slot.w * share, y: slot.y + slot.h, angle: 0, length: Math.min(72, slot.h * 0.13) * long, shown: 1 };
    case "wave": {
      const gap = heart.w * 1.62;
      const left = i < COUNT / 2;
      const room = slot.w / 2 - gap;
      const along = left ? i / (COUNT / 2) : (i - COUNT / 2) / (COUNT / 2);
      const length = Math.min(300, slot.h * 0.44) * long;
      return { x: left ? slot.x + room * along : heart.x + gap + room * along, y: heart.y + length / 2, angle: 0, length, shown: 1 };
    }
    case "sun": {
      const r = heart.w + heart.spread * 0.26;
      const widest = Math.acos(Math.min(0.98, Math.max(0, (heart.y - slot.y - slot.h) / r)));
      const angle = lerp(-widest, widest, share);
      return { x: heart.x + Math.sin(angle) * r, y: heart.y - Math.cos(angle) * r, angle, length: 84 * long, shown: 1 };
    }
  }
}

/** The colours of a scene, for the theme that is worn. */
function coloursOf(aura: AuraName, theme: Theme): Rgb[] {
  const a = AURAS[aura];
  let [shift, edge] = [rgb(a.shift), rgb(a.edge)];
  if (theme === "creme") [shift, edge] = [mix(shift, rgb("#f7e7c4"), 0.42), mix(edge, rgb("#f7e7c4"), 0.3)];
  if (theme === "dark") [shift, edge] = [mix(rgb(a.core), rgb("#101016"), 0.45), mix(rgb("#0c0c11"), rgb(a.mid), 0.2)];
  return [shift, edge, rgb(a.mid), rgb(a.glow), rgb(a.core)];
}

interface Props {
  scenes: Scene[];
  /** The surahs that are lit now. */
  lit: number[];
  /** Ripples, while something is recited. */
  sounding: boolean;
  onScene: (scene: number) => void;
  /** The surah whose ray is nearest the pointer, or none. */
  onPoint: (surah: number | null) => void;
}

/**
 * The one light behind the whole page, and around it a ray for each surah, as
 * long as the surah is. Scrolling turns it from what one scene needs into what
 * the next does; at rest it lies exactly under what the scene holds.
 */
export default function Eclipse({ scenes, lit, sounding, onScene, onPoint }: Props) {
  const light = useRef<HTMLCanvasElement>(null);
  const rays = useRef<HTMLCanvasElement>(null);
  const theme = useTheme();
  const now = useRef({ lit, sounding, theme, glow: new Float32Array(COUNT), at: -1, drawn: [] as Ray[], sound: 0, form: "ring" as Form });

  const draw = useCallback(() => {
    const [under, over] = [light.current, rays.current];
    if (!under || !over) return;
    const n = now.current;
    const sections = document.querySelectorAll<HTMLElement>("[data-scene]");
    if (sections.length !== scenes.length) return;
    const width = under.clientWidth;
    const height = under.clientHeight;

    // How far one scene has gone and the next has come.
    let i = 0;
    sections.forEach((s, k) => s.getBoundingClientRect().top <= 1 && (i = k));
    const first = sections[i].getBoundingClientRect();
    const j = Math.min(scenes.length - 1, i + 1);
    const gone = j === i ? 0 : Math.min(1, Math.max(0, -first.top / first.height));
    const turn = (late = 0) => soft((gone - 0.16 - late * 0.2) / 0.48);

    const here = gone > 0.5 ? j : i;
    if (here !== n.at) {
      n.at = here;
      n.form = scenes[here].form;
      onScene(here);
    }

    const [a, b] = [scenes[i], scenes[j]].map((scene, k) => {
      const section = sections[k ? j : i];
      const slot = boxOf(section.querySelector("[data-slot]") ?? section);
      return { form: scene.form, slot, heart: heartOf(scene.form, boxOf(section.querySelector("[data-heart], .book-pages") ?? section)) };
    });
    const t = turn(0.5);
    const heart = {
      x: lerp(a.heart.x, b.heart.x, t),
      y: lerp(a.heart.y, b.heart.y, t),
      w: lerp(a.heart.w, b.heart.w, t),
      h: lerp(a.heart.h, b.heart.h, t),
      spread: lerp(a.heart.spread, b.heart.spread, t),
    };
    const from = coloursOf(scenes[i].aura, n.theme);
    const to = coloursOf(scenes[j].aura, n.theme);
    const [shift, edge, mid, glow, core] = from.map((c, k) => mix(c, to[k], t));
    paint("aura", under, width, height, 0.5, {
      uTouch: [0, 0],
      uPress: 0,
      uHeart: [heart.x, heart.y, heart.w, heart.h],
      uSpread: heart.spread,
      uRadius: 0,
      uAlpha: 1,
      uDay: n.theme === "dark" ? 0.1 : 1,
      uBevel: 0,
      uEdge: edge,
      uShift: shift,
      uMid: mid,
      uGlow: glow,
      uCore: core,
    });

    const scale = Math.min(2, window.devicePixelRatio || 1);
    const [w, h] = [Math.round(width * scale), Math.round(height * scale)];
    if (over.width !== w || over.height !== h) [over.width, over.height] = [w, h];
    const pen = over.getContext("2d")!;
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    pen.clearRect(0, 0, width, height);
    pen.lineCap = "round";
    const inks = INKS[n.theme];
    const still = !moves();
    n.sound = still ? 0 : lerp(n.sound, n.sounding ? 1 : 0, 0.06);
    const wave = (a.form === "wave" ? 1 - t : 0) + (b.form === "wave" && j !== i ? t : 0) + (a.form === "wave" && j === i ? t : 0);
    const names = (a.form === "ruler" || a.form === "wave" ? 1 - t : 0) + (b.form === "ruler" || b.form === "wave" ? t : 0);
    const thick = Math.min(3, Math.max(1.6, a.slot.w / 260));

    for (let k = 0; k < COUNT; k++) {
      const e = turn(k / COUNT);
      const p = rayOf(a.form, k, a.slot, a.heart);
      const q = e > 0 ? rayOf(b.form, k, b.slot, b.heart) : p;
      const on = n.lit.includes(k) ? 1 : 0;
      const g = (n.glow[k] = still ? on : lerp(n.glow[k], on, 0.2));
      const ray = { x: lerp(p.x, q.x, e), y: lerp(p.y, q.y, e), angle: lerp(p.angle, q.angle, e), length: lerp(p.length, q.length, e), shown: lerp(p.shown, q.shown, e) };
      n.drawn[k] = ray;
      if (ray.shown < 0.01) continue;
      // A wave swells from its middle.
      const swell = n.sound * wave * (0.32 * Math.sin(ambient.time * 5.2 + k * 0.55) + 0.2 * Math.sin(ambient.time * 8.1 - k * 0.9));
      const length = ray.length * (1 + swell) + g * (8 + ray.length * 0.18);
      const start = ray.length * swell * 0.5;
      const [dx, dy] = [Math.sin(ray.angle), -Math.cos(ray.angle)];
      const [x0, y0] = [ray.x - dx * start, ray.y - dy * start];
      pen.globalAlpha = ray.shown * lerp(0.72, 1, g);
      pen.strokeStyle = g > 0.5 ? inks.lit : SURAHS[k].madinan ? inks.madinan : inks.makkan;
      pen.lineWidth = thick * (1 + g * 0.9);
      pen.beginPath();
      pen.moveTo(x0, y0);
      pen.lineTo(x0 + dx * length, y0 + dy * length);
      pen.stroke();
      if (g > 0.05 && names > 0.05) {
        const pair = n.lit.length > 1;
        pen.globalAlpha = g * names * ray.shown;
        pen.fillStyle = inks.lit;
        pen.font = "600 13px system-ui, -apple-system, sans-serif";
        pen.textAlign = !pair ? (ray.x < 60 ? "left" : ray.x > width - 60 ? "right" : "center") : k === Math.min(...n.lit) ? "right" : "left";
        // Over a wave the names stand in one line, clear of its longest rays.
        const top = n.form === "wave" ? Math.min(y0 - length, a.heart.y - Math.min(300, a.slot.h * 0.44) / 2 - 24) : y0 - length;
        pen.fillText(SURAHS[k].name, ray.x + (pair ? (k === Math.min(...n.lit) ? 6 : -6) : 0), top - 9);
      }
    }
    pen.globalAlpha = 1;
  }, [scenes, onScene]);

  useEffect(() => {
    now.current.lit = lit;
    now.current.sounding = sounding;
    now.current.theme = theme;
    draw();
  }, [lit, sounding, theme, draw]);

  useEffect(() => {
    let frame = 0;
    const soon = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        draw();
      });
    };
    const rest = ambient.listen(soon);
    window.addEventListener("scroll", soon, { passive: true });
    const sized = new ResizeObserver(soon);
    sized.observe(light.current!);
    document.querySelectorAll("[data-slot]").forEach((s) => sized.observe(s));

    /** The ray under a point, if it is near the rays at all. */
    const nearest = ({ clientX: x, clientY: y }: PointerEvent) => {
      const n = now.current;
      let best: number | null = null;
      let least = 26;
      n.drawn.forEach((r, k) => {
        if (r.shown < 0.6) return;
        // How far from the line of the ray, allowing the whole height the longest have.
        const [dx, dy] = [Math.sin(r.angle), -Math.cos(r.angle)];
        const along = (x - r.x) * dx + (y - r.y) * dy;
        if (along < -24 || along > Math.max(r.length + 16, n.form === "wave" ? 0 : 60)) return;
        const off = Math.abs((x - r.x) * dy - (y - r.y) * dx);
        if (off < least) [best, least] = [k, off];
      });
      return best;
    };
    let last: number | null = null;
    const point = (e: PointerEvent) => {
      const over = e.target instanceof Element && e.target.closest("a, button, .book, .glass-card") ? null : nearest(e);
      if (over !== last) onPoint((last = over));
    };
    window.addEventListener("pointermove", point, { passive: true });
    window.addEventListener("pointerdown", point, { passive: true });
    return () => {
      rest();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", soon);
      sized.disconnect();
      window.removeEventListener("pointermove", point);
      window.removeEventListener("pointerdown", point);
    };
  }, [draw, onPoint]);

  return (
    <div className="eclipse" aria-hidden>
      <canvas ref={light} />
      <canvas ref={rays} />
    </div>
  );
}
