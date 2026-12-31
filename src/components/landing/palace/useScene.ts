import { useEffect, useRef, useState, type RefObject } from "react";
import type { Drawn } from "./view";

interface Options<T extends Drawn> {
  scene: RefObject<HTMLElement | null>;
  canvas: RefObject<HTMLCanvasElement | null>;
  /** Whether the page moves. */
  full: boolean;
  /** Whether it is wanted yet. */
  wanted: boolean;
  /** Makes what is drawn. It should not change. */
  make: (canvas: HTMLCanvasElement, scene: HTMLElement) => Promise<T>;
  /** How far into the scene its second part begins. */
  half: number;
}

/** Draws a scene of the palace while it can be seen, and tells how it stands. */
export function useScene<T extends Drawn>({ scene, canvas, full, wanted, make, half }: Options<T>) {
  const moves = useRef(full);
  const live = useRef<T | null>(null);
  const [state, setState] = useState<"waits" | "live" | "flat">("waits");
  const [inside, setInside] = useState(false);

  useEffect(() => {
    moves.current = full;
  }, [full]);

  useEffect(() => {
    const el = scene.current!;
    const scroll = () => setInside(-el.getBoundingClientRect().top > (el.offsetHeight - window.innerHeight) * half);
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, [scene, half]);

  useEffect(() => {
    if (!wanted) return;
    const [el, view] = [scene.current!, canvas.current!];
    let it: T | undefined;
    let [gone, frame, seen, was, begun, p, wasFull] = [false, 0, false, 0, 0, -1, true];
    const hand = { x: 0, y: 0 };
    const draw = (now: number) => {
      frame = 0;
      if (gone || !it || !seen) return;
      const past = Math.min(0.05, (now - was) / 1000);
      was = now;
      begun ||= now;
      const calm = !moves.current;
      const { top, height } = el.getBoundingClientRect();
      const to = Math.min(1, Math.max(0, -top / Math.max(1, height - window.innerHeight)));
      const still = calm && !wasFull && to === p && !it.busy?.();
      p = p < 0 || calm ? to : p + (to - p) * Math.min(1, past * 6);
      wasFull = !calm;
      if (!still) it.draw(p, calm ? 1 : Math.min(1, (now - begun) / 2200), calm ? 0 : now / 1000, hand.x, hand.y, past, calm);
      frame = requestAnimationFrame(draw);
    };
    const soon = () => void (frame ||= requestAnimationFrame(draw));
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
    const box = new ResizeObserver(() => {
      it?.size(view.clientWidth, view.clientHeight);
      again();
    });
    const theme = new MutationObserver(() => void it?.theme().then(again, () => {}));
    const lost = (e: Event) => {
      e.preventDefault();
      setState("flat");
    };
    make(view, el)
      .then((made) => {
        if (gone) return made.dispose();
        live.current = it = made;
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
      live.current = null;
      cancelAnimationFrame(frame);
      for (const o of [eye, box, theme]) o.disconnect();
      window.removeEventListener("pointermove", point);
      view.removeEventListener("webglcontextlost", lost);
      it?.dispose();
    };
  }, [wanted, make, scene, canvas]);

  return { state, inside, live };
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
