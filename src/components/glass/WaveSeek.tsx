"use client";

import { useCallback, useEffect, useRef, type ChangeEvent } from "react";
import { ambient } from "@/lib/light";

interface Props {
  label: string;
  value: number;
  min?: number;
  max: number;
  step: number;
  /** The waves run while it plays, and lie still otherwise. */
  playing?: boolean;
  /** What is playing. The line asks it on every frame, as `value` comes only a few times a second. */
  audio?: () => HTMLAudioElement | null;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
}

/** A slider: waves up to where it is, as far as the recitation has come, then a still line. */
export default function WaveSeek({ label, value, min = 0, max, step, playing = false, audio, onChange }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const share = useRef(0);

  const draw = useCallback(() => {
    const el = canvas.current;
    const c = el?.getContext("2d");
    if (!el || !c || el.clientWidth === 0) return;
    const width = el.clientWidth;
    const height = el.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (el.width !== Math.round(width * dpr)) el.width = Math.round(width * dpr);
    if (el.height !== Math.round(height * dpr)) el.height = Math.round(height * dpr);
    const style = getComputedStyle(el);
    const colour = (name: string) => style.getPropertyValue(name).trim();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, width, height);
    c.lineCap = "round";

    const y = height / 2;
    const x = 6 + (width - 12) * share.current;
    const t = ambient.time;
    ["--mid", "--glow", "--edge"].forEach((name, i) => {
      if (x < 24) return;
      c.beginPath();
      c.moveTo(0, y);
      for (let dx = 0; dx <= x; dx += 2) {
        // Swells in the middle and settles at both ends.
        const swell = Math.sin((Math.PI * dx) / x);
        const tall = height * (0.36 - i * 0.08 + 0.05 * Math.sin(t * 0.8 + i));
        c.lineTo(dx, y + Math.sin(dx / 17 + i * 2.1 - t * (1.5 + i * 0.7)) * swell * tall);
      }
      c.lineWidth = 1.8;
      c.strokeStyle = colour(name);
      c.stroke();
    });

    const line = c.createLinearGradient(0, 0, width, 0);
    const ink = style.color;
    const faint = `color-mix(in srgb, ${ink} 22%, transparent)`;
    line.addColorStop(0, faint);
    line.addColorStop(Math.min(0.98, Math.max(0.02, share.current)), ink);
    line.addColorStop(1, faint);
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(width, y);
    c.lineWidth = 1.4;
    c.strokeStyle = line;
    c.stroke();

    c.beginPath();
    c.moveTo(x, y - 1);
    c.lineTo(x - 6, y - 12);
    c.lineTo(x + 6, y - 12);
    c.closePath();
    c.fillStyle = ink;
    c.fill();
  }, []);

  const source = useRef(audio);
  const running = useRef(false);

  useEffect(() => {
    source.current = audio;
    if (running.current) return;
    share.current = max > min ? Math.min(1, (value - min) / (max - min)) : 0;
    draw();
  });

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const resized = new ResizeObserver(draw);
    // The ink follows the theme.
    const themed = new MutationObserver(draw);
    resized.observe(el);
    themed.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      resized.disconnect();
      themed.disconnect();
    };
  }, [draw]);

  useEffect(() => {
    if (!playing) return;
    // Where a device asks for less motion the waves lie still, and the line still keeps up with the recitation.
    const quiet = ambient.listen(() => {});
    let frame = 0;
    let before = performance.now();
    let of: HTMLAudioElement | null = null;
    let at = 0;
    const run = (now: number) => {
      const el = source.current?.() ?? null;
      const gone = Math.min(0.1, (now - before) / 1000);
      before = now;
      running.current = !!el && el.duration > 0;
      if (el && running.current) {
        // Browsers tell the time in steps, some of them long ones: the line runs on by itself and is drawn towards it.
        if (!el.paused && el.readyState > 2) at += gone * el.playbackRate;
        const off = el.currentTime - at;
        if (el !== of || el.paused || Math.abs(off) > 0.25) at = el.currentTime;
        else at += off * 0.08;
        of = el;
        share.current = Math.min(1, Math.max(0, at / el.duration));
      }
      draw();
      frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return () => {
      cancelAnimationFrame(frame);
      running.current = false;
      quiet();
    };
  }, [playing, draw]);

  return (
    <span className="wave-seek">
      <canvas ref={canvas} aria-hidden />
      <input type="range" min={min} max={max} step={step} value={value} onChange={onChange} aria-label={label} />
    </span>
  );
}
