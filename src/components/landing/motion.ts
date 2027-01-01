"use client";

import { useEffect, useSyncExternalStore, type RefObject } from "react";
import { kept } from "@/lib/reading";
import { boxOf, measures, standing } from "./place";

const choice = kept<"full" | "calm" | null>("landing-motion", null);
const QUIET = "(prefers-reduced-motion: reduce)";
const watch = (tell: () => void) => {
  const query = window.matchMedia(QUIET);
  query.addEventListener("change", tell);
  return () => query.removeEventListener("change", tell);
};

/**
 * Whether the page moves in full. Both pages that move open with a film, which
 * asks first, so it does until it is told not to. `quiet` is whether the
 * device is set to reduce motion.
 */
export function useMotion(): [full: boolean, set: (full: boolean) => void, quiet: boolean] {
  const chosen = choice.use();
  const quiet = useSyncExternalStore(watch, () => window.matchMedia(QUIET).matches, () => false);
  return [chosen !== "calm", (full) => choice.write(full ? "full" : "calm"), quiet];
}

/** How far each scene has gone, for what is drawn rather than styled. */
export const progress = new WeakMap<Element, number>();

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** What moves with its scene. Only these are told how far that is: see landing.css. */
const MOVES = [
  ".scene-view", ".front-first > h1", ".front-ask", ".front-second", ".podium", ".say", ".hifz-page", ".keep", ".keep-rail", ".afloat", ".faces",
  ".said", ".said-name", ".app-ground", ".devices", ".heard", ".twins", ".parts-first", ".hifz-first", ".voices-first", ".listen-first", ".words-first", ".twins-first",
].join();

/**
 * Tells every [data-track] how far it has come in, as --l-in, and how far it has
 * then gone, as --l-p, both from 0 to 1. In full motion the figures ease after
 * the scroll, which is what gives the layers their weight.
 */
export function useTracks(root: RefObject<HTMLElement | null>, full: boolean) {
  useEffect(() => {
    const tracks = [...root.current!.querySelectorAll<HTMLElement>("[data-track]")].map((el) => ({ el, moves: [] as HTMLElement[], asked: -9999, seen: null as boolean | null, come: -1, gone: -1 }));
    let frame = 0;
    const step = () => {
      frame = 0;
      let busy = false;
      const { tall } = standing();
      const boxes = tracks.map(({ el }) => boxOf(el));
      const near = (at: number, to: number) => {
        if (at < 0 || !full || Math.abs(to - at) < 0.0005) return to;
        busy = true;
        return at + (to - at) * 0.15;
      };
      tracks.forEach((track, i) => {
        const { top, height } = boxes[i];
        const now = performance.now();
        // What is in it may have been put there since.
        const fresh = now - track.asked > 1000 && top < tall * 2 && top > -height - tall;
        if (fresh) {
          track.asked = now;
          track.moves = [...track.el.querySelectorAll<HTMLElement>(MOVES)];
        }
        const tell = (name: string, far: number) => [track.el, ...track.moves].forEach((el) => el.style.setProperty(name, far.toFixed(4)));
        // What cannot be seen stands still: see landing.css.
        const seen = top < tall && top > -height;
        if (seen !== track.seen) track.el.toggleAttribute("data-seen", (track.seen = seen));
        const come = near(track.come, clamp((tall - top) / tall));
        const gone = near(track.gone, clamp(-top / Math.max(1, height - tall)));
        if (come !== track.come || fresh) {
          tell("--l-in", come);
          track.el.toggleAttribute("data-here", come > 0.985);
        }
        if (gone !== track.gone || fresh) tell("--l-p", gone);
        track.come = come;
        track.gone = gone;
        // A scene that is drawn turns from the moment it comes in until it has left.
        progress.set(track.el, come * 0.35 + gone * 0.65);
      });
      if (busy) soon();
    };
    const soon = () => void (frame ||= requestAnimationFrame(step));
    const done = measures();
    step();
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    return () => {
      cancelAnimationFrame(frame);
      done();
      window.removeEventListener("scroll", soon);
      window.removeEventListener("resize", soon);
    };
  }, [root, full]);
}
