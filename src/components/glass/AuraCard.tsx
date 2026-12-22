"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { AURAS, auraStyle, rgb, type AuraName } from "@/lib/aura";
import { moves } from "@/lib/light";
import { useLight } from "./useLight";

/**
 * Where the dark core lies in a card: by shares of its size, filling it but
 * for a margin, or at a spot of a set size. Points are from the top left.
 */
export type Core =
  | { at: [number, number]; share: [number, number] }
  | { inset: number }
  | { spot: [number, number]; size: number };

function heartOf(core: Core, w: number, h: number): [number, number, number, number] {
  if ("inset" in core) return [w / 2, h / 2, Math.max(20, w - core.inset * 2) / 2, Math.max(20, h - core.inset * 2) / 2];
  if ("spot" in core) return [...core.spot, core.size / 2, core.size / 2];
  return [w * core.at[0], h * core.at[1], (w * core.share[0]) / 2, (h * core.share[1]) / 2];
}

/** The same light in plain gradients, seen until the shader draws and where it can't. */
function plain(core?: Core): string {
  const ground = "linear-gradient(135deg, var(--shift), var(--edge))";
  if (!core) return ground;
  const [at, reach] =
    "inset" in core
      ? ["50% 50%", "62% 62%"]
      : "spot" in core
        ? [core.spot.map((v) => `${v}px`).join(" "), `${core.size * 1.4}px ${core.size * 1.4}px`]
        : [core.at.map((v) => `${v * 100}%`).join(" "), core.share.map((v) => `${v * 100}%`).join(" ")];
  return `radial-gradient(${reach} at ${at}, var(--core) 52%, var(--mid) 78%, transparent), ${ground}`;
}

interface Props {
  aura: AuraName;
  core?: Core;
  radius?: number;
  className?: string;
  /** Makes it a button. Pressed, it tips under the finger and its light leans that way. */
  onClick?: () => void;
  /** Makes it a link. */
  href?: string;
  label?: string;
  children: ReactNode;
}

/** A pane of coloured glass, lit from behind. */
export default function AuraCard({ aura, core, radius = 32, className = "", onClick, href, label, children }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const press = useRef({ now: 0, to: 0, x: 0, y: 0, frame: 0 });

  const draw = useLight(canvas, "aura", (w, h) => {
    const { edge, shift, mid, glow, core: dark } = AURAS[aura];
    return {
      uTouch: [press.current.x, press.current.y],
      uPress: press.current.now,
      uHeart: core ? heartOf(core, w, h) : [0, 0, 0, 0],
      uSpread: Math.min(w, h, 340),
      uRadius: radius,
      uAlpha: 1,
      uEdge: rgb(edge),
      uShift: rgb(shift),
      uMid: rgb(mid),
      uGlow: rgb(glow),
      uCore: rgb(dark),
    };
  });

  useEffect(() => {
    const p = press.current;
    return () => cancelAnimationFrame(p.frame);
  }, []);

  const lean = (to: number) => {
    const p = press.current;
    p.to = to;
    cancelAnimationFrame(p.frame);
    const step = () => {
      p.now += (p.to - p.now) * 0.18;
      if (Math.abs(p.to - p.now) < 0.01) p.now = p.to;
      draw();
      if (p.now !== p.to) p.frame = requestAnimationFrame(step);
    };
    step();
  };

  const hold = (e: PointerEvent<HTMLElement>) => {
    if (!moves()) return;
    const card = e.currentTarget;
    const box = card.getBoundingClientRect();
    press.current.x = e.clientX - box.left;
    press.current.y = e.clientY - box.top;
    card.style.setProperty("--tip-x", `${-(press.current.y / box.height - 0.5) * 9}deg`);
    card.style.setProperty("--tip-y", `${(press.current.x / box.width - 0.5) * 9}deg`);
    card.dataset.held = "";
    lean(1);
  };
  const release = (e: PointerEvent<HTMLElement>) => {
    if (e.currentTarget.dataset.held === undefined) return;
    delete e.currentTarget.dataset.held;
    lean(0);
  };

  const inside = (
    <>
      <canvas ref={canvas} aria-hidden />
      {children}
    </>
  );
  const shared = {
    className: `aura-card ${onClick || href ? "gives" : ""} ${className}`,
    style: { ...auraStyle(aura), borderRadius: radius, "--plain": plain(core) } as CSSProperties,
    "aria-label": label,
  };
  const touch = { onPointerDown: hold, onPointerUp: release, onPointerLeave: release, onPointerCancel: release };

  if (href) return <Link href={href} onClick={onClick} {...touch} {...shared}>{inside}</Link>;
  if (onClick) return <button type="button" onClick={onClick} {...touch} {...shared}>{inside}</button>;
  return <div {...shared}>{inside}</div>;
}
