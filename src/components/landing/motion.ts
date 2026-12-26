"use client";

import { useEffect, useSyncExternalStore, type RefObject } from "react";
import { kept } from "@/lib/reading";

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

/**
 * Tells every [data-track] how far it has come in, as --in, and how far it has
 * then gone, as --p, both from 0 to 1. In full motion the figures ease after
 * the scroll, which is what gives the layers their weight. The first of them
 * is told where the mouse is too, as --x and --y.
 */
export function useTracks(root: RefObject<HTMLElement | null>, full: boolean) {
  useEffect(() => {
    const tracks = [...root.current!.querySelectorAll<HTMLElement>("[data-track]")].map((el) => ({ el, come: -1, gone: -1 }));
    const hand = { x: 0, y: 0, atX: 0, atY: 0 };
    let frame = 0;
    const step = () => {
      frame = 0;
      let busy = false;
      const tall = window.innerHeight;
      const boxes = tracks.map(({ el }) => el.getBoundingClientRect());
      const near = (at: number, to: number) => {
        if (at < 0 || !full || Math.abs(to - at) < 0.0005) return to;
        busy = true;
        return at + (to - at) * 0.15;
      };
      tracks.forEach((track, i) => {
        const { top, height } = boxes[i];
        const come = near(track.come, clamp((tall - top) / tall));
        const gone = near(track.gone, clamp(-top / Math.max(1, height - tall)));
        if (come !== track.come) {
          track.el.style.setProperty("--in", come.toFixed(4));
          track.el.toggleAttribute("data-here", come > 0.985);
        }
        if (gone !== track.gone) track.el.style.setProperty("--p", gone.toFixed(4));
        track.come = come;
        track.gone = gone;
        // A scene that is drawn turns from the moment it comes in until it has left.
        progress.set(track.el, come * 0.35 + gone * 0.65);
      });
      if (full && (Math.abs(hand.x - hand.atX) > 0.002 || Math.abs(hand.y - hand.atY) > 0.002)) {
        hand.atX += (hand.x - hand.atX) * 0.07;
        hand.atY += (hand.y - hand.atY) * 0.07;
        tracks[0].el.style.setProperty("--x", hand.atX.toFixed(3));
        tracks[0].el.style.setProperty("--y", hand.atY.toFixed(3));
        busy = true;
      }
      if (busy) soon();
    };
    const soon = () => void (frame ||= requestAnimationFrame(step));
    const point = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || window.scrollY > window.innerHeight * 2) return;
      hand.x = (e.clientX / window.innerWidth) * 2 - 1;
      hand.y = (e.clientY / window.innerHeight) * 2 - 1;
      soon();
    };
    step();
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    if (full) window.addEventListener("pointermove", point, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", soon);
      window.removeEventListener("resize", soon);
      window.removeEventListener("pointermove", point);
    };
  }, [root, full]);
}
