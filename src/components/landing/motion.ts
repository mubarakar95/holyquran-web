"use client";

import { useEffect, useSyncExternalStore } from "react";
import { kept } from "@/lib/reading";

const choice = kept<"full" | "calm" | null>("landing-motion", null);
const QUIET = "(prefers-reduced-motion: reduce)";
const watch = (tell: () => void) => {
  const query = window.matchMedia(QUIET);
  query.addEventListener("change", tell);
  return () => query.removeEventListener("change", tell);
};

/**
 * Whether the page moves in full. A device set to reduce motion gets a calm
 * one, until it is asked for, but for a page that `asks` first, and moves only
 * after that. `quiet` is whether the device is set so.
 */
export function useMotion(asks = false): [full: boolean, set: (full: boolean) => void, quiet: boolean] {
  const chosen = choice.use();
  const quiet = useSyncExternalStore(watch, () => window.matchMedia(QUIET).matches, () => false);
  return [chosen ? chosen === "full" : asks || !quiet, (full) => choice.write(full ? "full" : "calm"), quiet];
}

/** How far each [data-track] has gone, for what is drawn rather than styled. */
export const progress = new WeakMap<Element, number>();

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Tells every [data-track] how far it has gone, as --p from 0 to 1. One that
 * is pinned counts while it holds the window; any other, from the moment it
 * comes in at the foot until it has left at the top. In full motion the figure
 * eases after the scroll, which is what gives the layers their weight.
 */
export function useTracks(root: React.RefObject<HTMLElement | null>, full: boolean) {
  useEffect(() => {
    const tracks = [...root.current!.querySelectorAll<HTMLElement>("[data-track]")].map((el) => ({ el, pinned: el.dataset.track === "pin", at: -1 }));
    const hero = root.current!.querySelector<HTMLElement>(".hero")!;
    const hand = { x: 0, y: 0, atX: 0, atY: 0 };
    let frame = 0;
    const step = () => {
      frame = 0;
      let busy = false;
      const tall = window.innerHeight;
      const boxes = tracks.map(({ el }) => el.getBoundingClientRect());
      tracks.forEach((track, i) => {
        const { top, height } = boxes[i];
        const to = clamp(track.pinned ? -top / Math.max(1, height - tall) : (tall - top) / (tall + height));
        if (to === track.at) return;
        const near = track.at < 0 || !full || Math.abs(to - track.at) < 0.0004;
        track.at = near ? to : track.at + (to - track.at) * 0.16;
        busy ||= !near;
        progress.set(track.el, track.at);
        track.el.style.setProperty("--p", track.at.toFixed(4));
      });
      if (full && (Math.abs(hand.x - hand.atX) > 0.002 || Math.abs(hand.y - hand.atY) > 0.002)) {
        hand.atX += (hand.x - hand.atX) * 0.07;
        hand.atY += (hand.y - hand.atY) * 0.07;
        hero.style.setProperty("--x", hand.atX.toFixed(3));
        hero.style.setProperty("--y", hand.atY.toFixed(3));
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
