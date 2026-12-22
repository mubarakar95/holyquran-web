import { useCallback, useEffect, useRef, type RefObject } from "react";
import { ambient, paint, type Program, type Uniforms } from "@/lib/light";

interface Options {
  /** Drifts with the clock. */
  moving?: boolean;
  /** Pixels drawn per CSS pixel. The browser smooths what is drawn small. */
  scale?: number;
}

/**
 * Keeps `canvas` lit by `program`: drawn when it changes size, as the clock
 * goes, and whenever the returned function is called. Out of sight it rests.
 */
export function useLight(
  canvas: RefObject<HTMLCanvasElement | null>,
  program: Program,
  uniforms: (width: number, height: number) => Uniforms,
  { moving = true, scale = 1 }: Options = {},
) {
  const latest = useRef(uniforms);
  const size = useRef({ width: 0, height: 0 });

  const draw = useCallback(() => {
    const { width, height } = size.current;
    const to = canvas.current;
    if (to && width > 0 && height > 0) {
      paint(program, to, width, height, scale, latest.current(width, height));
    }
  }, [canvas, program, scale]);

  useEffect(() => {
    latest.current = uniforms;
    draw();
  });

  useEffect(() => {
    const to = canvas.current;
    if (!to) return;
    let rest: (() => void) | null = null;
    const resized = new ResizeObserver(() => {
      size.current = { width: to.clientWidth, height: to.clientHeight };
      draw();
    });
    const seen = new IntersectionObserver(([entry]) => {
      rest?.();
      rest = entry.isIntersecting && moving ? ambient.listen(draw) : null;
    });
    resized.observe(to);
    seen.observe(to);
    return () => {
      resized.disconnect();
      seen.disconnect();
      rest?.();
    };
  }, [canvas, draw, moving]);

  return draw;
}
