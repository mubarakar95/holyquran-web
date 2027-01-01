import { useEffect, useRef, useState, type RefObject } from "react";
import { boxOf, measures, standing } from "../place";
import { anew, fetchAhead, paced } from "./care";
import type { Drawn } from "./view";

interface Options<T extends Drawn> {
  scene: RefObject<HTMLElement | null>;
  /** What the canvas is put in. */
  canvas: RefObject<HTMLDivElement | null>;
  /** Whether the page moves. */
  full: boolean;
  /** Whether it is wanted yet. */
  wanted: boolean;
  /** Whether it is only made ready, behind something, and is not to move yet. */
  asleep?: boolean;
  /** Makes what is drawn. It should not change. */
  make: (canvas: HTMLCanvasElement, scene: HTMLElement) => Promise<T>;
  /** How far into the scene its second part begins. */
  half: number;
}

/** Over how many frames it is told whether the device keeps up. */
const FRAMES = 50;

/** One scene is made at a time. Many at once would hold the page up. */
let line: Promise<unknown> = Promise.resolve();

/** Lets go of all that a canvas holds. The browser would keep it for long after otherwise. */
function drop(view: HTMLCanvasElement) {
  view.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
  view.width = view.height = 1;
  view.remove();
}

/** Draws a scene of the palace while it can be seen, and tells how it stands. It is made as the page comes near it, and let go of when the page has left it. */
export function useScene<T extends Drawn>({ scene, canvas, full, wanted, asleep = false, make, half }: Options<T>) {
  const moves = useRef(full);
  const sleeps = useRef(asleep);
  const wake = useRef<(() => void) | null>(null);
  const live = useRef<T | null>(null);
  const [state, setState] = useState<"waits" | "live" | "flat">("waits");
  const inside = useInside(scene, half);
  const [close, setClose] = useState(false);

  useEffect(() => {
    // It is let go of a little farther off than it is made, so it does not come and go at one place.
    const near = new IntersectionObserver(([e]) => e.isIntersecting && setClose(true), { rootMargin: "45% 0px" });
    const far = new IntersectionObserver(([e]) => e.isIntersecting || setClose(false), { rootMargin: "70% 0px" });
    for (const o of [near, far]) o.observe(scene.current!);
    // Two windows off, all that it is made of begins to come.
    const ahead = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      ahead.disconnect();
      void fetchAhead(scene.current!.dataset.place!);
    }, { rootMargin: "200% 0px" });
    if (wanted) ahead.observe(scene.current!);
    return () => [near, far, ahead].forEach((o) => o.disconnect());
  }, [scene, wanted]);

  useEffect(() => {
    moves.current = full;
  }, [full]);
  useEffect(() => {
    sleeps.current = asleep;
    if (!asleep) wake.current?.();
  }, [asleep]);

  useEffect(() => {
    if (!wanted || !close) return;
    const [el, holds] = [scene.current!, canvas.current!];
    const view = document.createElement("canvas");
    holds.append(view);
    let it: T | undefined;
    let [gone, frame, seen, was, begun, p, wasFull] = [false, 0, false, 0, 0, -1, true];
    const hand = { x: 0, y: 0 };
    /** How long each of the last frames took. */
    let took: number[] = [];
    const draw = (now: number) => {
      frame = 0;
      if (gone || !it || !seen) return;
      const past = Math.min(0.05, (now - was) / 1000);
      // A long stop is something else, such as the next scene being made.
      if (now - was < 120) {
        if (took.push(now - was) === FRAMES) {
          // The middle one, so a short stop now and then does not count.
          if (paced(took.sort((a, b) => a - b)[FRAMES >> 1])) it.size(wide, high);
          took = [];
        }
      }
      was = now;
      if (!sleeps.current) begun ||= now;
      const calm = !moves.current;
      const { top, height } = boxOf(el);
      const to = Math.min(1, Math.max(0, -top / Math.max(1, height - standing().tall)));
      const still = calm && !wasFull && to === p && !it.busy?.();
      p = p < 0 || calm ? to : p + (to - p) * Math.min(1, past * 6);
      wasFull = !calm;
      if (!still) it.draw(p, calm ? 1 : begun ? Math.min(1, (now - begun) / 2200) : 0, calm ? 0 : now / 1000, hand.x, hand.y, past, calm);
      // One picture of it is enough for the graphics card to have all that it needs.
      if (!sleeps.current) frame = requestAnimationFrame(draw);
    };
    const soon = () => void (frame ||= requestAnimationFrame(draw));
    wake.current = soon;
    const again = () => {
      p = -1;
      soon();
    };
    const point = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      hand.x = (e.clientX / window.innerWidth) * 2 - 1;
      hand.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const eye = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen) soon();
    });
    let [wide, high] = [1, 1];
    const box = new ResizeObserver(() => {
      [wide, high] = [view.clientWidth, view.clientHeight];
      it?.size(wide, high);
      again();
    });
    const theme = new MutationObserver(() => void it?.theme().then(again, () => {}));
    const lost = (e: Event) => {
      e.preventDefault();
      setState("flat");
    };
    const done = measures();
    const made = line.then(() => (gone ? null : make(view, el)));
    line = made.catch(() => {});
    made
      .then((made) => {
        if (!made) return;
        if (gone) {
          made.dispose();
          drop(view);
          return;
        }
        live.current = it = made;
        anew();
        eye.observe(el);
        box.observe(view);
        theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
        setState("live");
      })
      // Without WebGL the picture stands still.
      .catch(() => gone || setState("flat"));
    window.addEventListener("pointermove", point, { passive: true });
    view.addEventListener("webglcontextlost", lost);
    return () => {
      gone = true;
      done();
      live.current = null;
      wake.current = null;
      cancelAnimationFrame(frame);
      for (const o of [eye, box, theme]) o.disconnect();
      window.removeEventListener("pointermove", point);
      view.removeEventListener("webglcontextlost", lost);
      it?.dispose();
      if (it) drop(view);
      else view.remove();
      setState("waits");
    };
  }, [wanted, close, make, scene, canvas]);

  return { state, inside, live };
}

/** Whether the page has come to the second part of a scene, which begins `half` of the way into it. */
export function useInside(scene: RefObject<HTMLElement | null>, half: number) {
  const [inside, setInside] = useState(false);
  useEffect(() => {
    const el = scene.current!;
    const done = measures();
    const scroll = () => {
      const { top, height } = boxOf(el);
      setInside(-top > (height - standing().tall) * half);
    };
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      done();
      window.removeEventListener("scroll", scroll);
    };
  }, [scene, half]);
  return inside;
}

/** Whether a scene is, or has been, within a window and a half of what can be seen. */
export function useNear(scene: RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      setNear(true);
    }, { rootMargin: "150%" });
    seen.observe(scene.current!);
    return () => seen.disconnect();
  }, [scene]);
  return near;
}
