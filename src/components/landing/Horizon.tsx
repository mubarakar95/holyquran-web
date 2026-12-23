"use client";

import { useEffect, useRef } from "react";
import { usePlayer } from "@/components/site/Player";
import { ambient } from "@/lib/light";
import { SURAHS } from "@/lib/surahs";

/** The surahs standing along the horizon, which sway while one is recited. */
export default function Horizon({ full }: { full: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { current, playing } = usePlayer();
  const heard = current ? +current.split(":")[0] - 1 : -1;
  const sound = useRef(0);

  useEffect(() => {
    const draw = () => {
      const c = canvas.current;
      if (!c) return;
      const { top, bottom } = c.getBoundingClientRect();
      if (bottom < 0 || top > window.innerHeight) return;
      const scale = Math.min(2, window.devicePixelRatio || 1);
      const [w, h] = [c.clientWidth, c.clientHeight];
      if (c.width !== Math.round(w * scale) || c.height !== Math.round(h * scale)) [c.width, c.height] = [Math.round(w * scale), Math.round(h * scale)];
      sound.current += ((playing && full ? 1 : 0) - sound.current) * 0.08;
      const pen = c.getContext("2d")!;
      pen.setTransform(scale, 0, 0, scale, 0, 0);
      pen.clearRect(0, 0, w, h);
      pen.lineCap = "round";
      const count = w < 640 ? 57 : SURAHS.length;
      const gap = w / count;
      for (let i = 0; i < count; i++) {
        const s = SURAHS[Math.floor((i * SURAHS.length) / count)];
        const t = ambient.time;
        const sway = sound.current * (0.5 * Math.sin(t * 5.1 + i * 0.5) + 0.35 * Math.sin(t * 8.3 - i * 0.83) + 0.25);
        const long = Math.max(3, h * 0.46 * (0.16 + 0.5 * Math.sqrt(s.ayahs / 286)) * (1 + sway));
        const x = (i + 0.5) * gap;
        const on = s.id - 1 === heard;
        pen.strokeStyle = on ? "#ffffff" : s.madinan ? "#7ff0d0" : "#ffc7a3";
        pen.lineWidth = Math.max(1.6, Math.min(4, gap * 0.34)) * (on ? 1.5 : 1);
        pen.globalAlpha = on ? 1 : 0.92;
        pen.beginPath();
        pen.moveTo(x, h * 0.6);
        pen.lineTo(x, h * 0.6 - long);
        pen.stroke();
        // On the sand below.
        pen.globalAlpha = 0.16;
        pen.beginPath();
        pen.moveTo(x, h * 0.63);
        pen.lineTo(x, h * 0.63 + long * 0.55);
        pen.stroke();
      }
    };
    draw();
    const sized = new ResizeObserver(draw);
    sized.observe(canvas.current!);
    const rest = full ? ambient.listen(draw) : undefined;
    return () => {
      sized.disconnect();
      rest?.();
    };
  }, [playing, full, heard]);

  return <canvas ref={canvas} aria-hidden className="horizon" />;
}
