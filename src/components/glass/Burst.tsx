"use client";

import { useEffect, useRef } from "react";
import { AURAS } from "@/lib/aura";
import { moves } from "@/lib/light";

const INKS = ["#f9f27a", AURAS.orchid.mid, AURAS.sky.glow, AURAS.clay.glow, "#ffffff", AURAS.sage.glow];
const SECONDS = 2.6;
const SIDE = 560;

/** Throws a handful of nuqtas into the air, once, when something went well. */
export default function Burst() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const c = el?.getContext("2d");
    if (!el || !c || !moves()) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.width = el.height = SIDE * dpr;
    const bits = Array.from({ length: 46 }, (_, i) => ({
      way: -Math.PI / 2 + (Math.random() - 0.5) * 2.7,
      speed: 190 + Math.random() * 330,
      spin: (Math.random() - 0.5) * 9,
      half: 3 + Math.random() * 4.5,
      ink: INKS[i % INKS.length],
    }));
    const since = performance.now();
    let frame = 0;
    const fly = () => {
      const s = (performance.now() - since) / 1000;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, el.width, el.height);
      if (s >= SECONDS) return;
      // Air slows them, and they come down.
      const reach = (1 - Math.exp(-2.1 * s)) / 2.1;
      for (const { way, speed, spin, half, ink } of bits) {
        const turn = spin * s;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.translate(SIDE / 2 + Math.cos(way) * speed * reach, SIDE / 2 + Math.sin(way) * speed * reach + 110 * s * s);
        c.rotate(turn * 0.35);
        // Seen edge on as they tumble.
        c.scale(Math.max(0.12, Math.abs(Math.cos(turn))), 1);
        c.globalAlpha = Math.min(1, (1 - s / SECONDS) * 2.4);
        c.fillStyle = ink;
        c.beginPath();
        c.moveTo(0, -half * 1.15);
        c.lineTo(half, 0);
        c.lineTo(0, half * 1.15);
        c.lineTo(-half, 0);
        c.fill();
      }
      frame = requestAnimationFrame(fly);
    };
    fly();
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={canvas} className="burst" aria-hidden />;
}
