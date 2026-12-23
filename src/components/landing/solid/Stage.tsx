"use client";

import { useEffect, useRef, type RefObject } from "react";
import { ambient } from "@/lib/light";
import { progress } from "../motion";
import { fire, type Kiln } from "./kiln";

export interface Frame<S> {
  kiln: Kiln;
  gl: WebGL2RenderingContext;
  /** The size of the canvas in CSS pixels. */
  w: number;
  h: number;
  /** How far the section has gone, from 0 to 1. */
  p: number;
  /** In seconds. It stands still on a calm page. */
  t: number;
  /** Where the mouse is, from -1 to 1, easing after it. */
  x: number;
  y: number;
  dark: boolean;
  /** Whether the page moves. */
  full: boolean;
  canvas: HTMLCanvasElement;
  state: S;
}
export type Scene<S = undefined> = (frame: Frame<S>) => void;

interface Props<S> {
  scene: Scene<S>;
  /** What the scene is told from outside, as it changes. */
  state?: RefObject<S>;
  full: boolean;
  className?: string;
  /** At most this many dots to a pixel. */
  sharp?: number;
}

const mouse = { x: 0, y: 0 };
if (typeof window !== "undefined")
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    // One at a time: assigned as a pair, the build shortens these to `[0, 0] =`, which is not JavaScript.
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

/** A canvas with a solid scene on it, drawn only while it can be seen. */
export default function Stage<S = undefined>({ scene, state, full, className, sharp = 1.5 }: Props<S>) {
  const place = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = place.current!;
    const track = canvas.closest<HTMLElement>("[data-track]");
    // Without WebGL 2 the section shows its plain version.
    if (!fire()) return void canvas.parentElement!.setAttribute("data-flat", "");
    const to = canvas.getContext("2d")!;
    const hand = { x: 0, y: 0 };
    let [frame, seen, last] = [0, false, 0];

    const draw = (now: number) => {
      frame = 0;
      const kiln = fire();
      if (!seen || !kiln) return;
      const past = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (full) ambient.moved += past;
      const [w, h] = [canvas.clientWidth, canvas.clientHeight];
      // A wide screen has dots enough without all of them.
      const scale = Math.min(sharp, window.devicePixelRatio || 1, 2400 / Math.max(w, 1));
      const [W, H] = [Math.round(w * scale), Math.round(h * scale)];
      if (W && H) {
        const { gl } = kiln;
        if (gl.canvas.width < W) gl.canvas.width = W;
        if (gl.canvas.height < H) gl.canvas.height = H;
        gl.viewport(0, 0, W, H);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, 0, W, H);
        gl.clearColor(0, 0, 0, 0);
        gl.depthMask(true);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        if (full) {
          hand.x += (mouse.x - hand.x) * 0.06;
          hand.y += (mouse.y - hand.y) * 0.06;
        }
        scene({
          kiln, gl, w, h, canvas, full,
          p: (track && progress.get(track)) ?? 0,
          t: ambient.moved,
          x: hand.x, y: hand.y,
          dark: document.documentElement.classList.contains("dark"),
          state: state?.current as S,
        });
        if (canvas.width !== W) canvas.width = W;
        if (canvas.height !== H) canvas.height = H;
        to.globalCompositeOperation = "copy";
        to.drawImage(gl.canvas, 0, gl.canvas.height - H, W, H, 0, 0, W, H);
      }
      if (full) soon();
    };
    const soon = () => void (frame ||= requestAnimationFrame(draw));
    const watch = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen) soon();
    }, { rootMargin: "10%" });
    watch.observe(canvas);
    const sized = new ResizeObserver(soon);
    sized.observe(canvas);
    // A calm page is drawn again only when something on it has changed.
    const theme = new MutationObserver(soon);
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    window.addEventListener("scroll", soon, { passive: true });
    canvas.addEventListener("redraw", soon);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      sized.disconnect();
      theme.disconnect();
      window.removeEventListener("scroll", soon);
      canvas.removeEventListener("redraw", soon);
    };
  }, [scene, state, full, sharp]);

  return <canvas ref={place} aria-hidden className={className} />;
}
