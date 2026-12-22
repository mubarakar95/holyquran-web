import type { CSSProperties } from "react";

/**
 * A colour of light, as in the Flutter app's lib/ui/common/aura.dart: a pastel
 * ground from `shift` to `edge`, burning through `mid` to a corona of `glow`
 * around a dark `core`.
 */
export interface Aura {
  edge: string;
  shift: string;
  mid: string;
  glow: string;
  core: string;
}

export const AURAS = {
  orchid: { edge: "#f3b4dc", shift: "#cfc4ff", mid: "#e62e92", glow: "#ffb38a", core: "#35093a" },
  clay: { edge: "#ffb391", shift: "#ffd0dc", mid: "#f0541c", glow: "#ffd36b", core: "#430c2e" },
  sage: { edge: "#a5dfc4", shift: "#c2e3fa", mid: "#189a78", glow: "#d9ff9e", core: "#07182f" },
  sky: { edge: "#a9c2ff", shift: "#dccbff", mid: "#2a57f0", glow: "#7ff0ff", core: "#090c42" },
  spark: { edge: "#ffb28c", shift: "#ffc4da", mid: "#f4713c", glow: "#ffe59a", core: "#2740db" },
} satisfies Record<string, Aura>;

export type AuraName = keyof typeof AURAS;

/** The four colours of a page, from its top left to its bottom right. */
const SKIES: Record<AuraName, [string, string, string, string]> = {
  orchid: ["#c6cdff", "#ffbfe0", "#ffd3b4", "#d9cbff"],
  clay: ["#ffcdb8", "#ffe2ae", "#f9c3dc", "#d5d2ff"],
  sage: ["#b5e8dc", "#ddf0bc", "#b9dcfb", "#e3d8ff"],
  sky: ["#b7cfff", "#dcc8ff", "#b4eaf1", "#fbd0ea"],
  spark: ["#ffcbae", "#c9d2ff", "#ffc3d6", "#ffe7bc"],
};

export type Theme = "light" | "creme" | "dark";
export type Rgb = [number, number, number];

export function rgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function mix(from: Rgb, to: Rgb, t: number): Rgb {
  return [0, 1, 2].map((i) => from[i] + (to[i] - from[i]) * t) as Rgb;
}

/** Keeps a colour's hue and gives it the depth of a night sky. */
function night([r, g, b]: Rgb): Rgb {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const l = 0.115;
  const c = 2 * l * 0.62;
  const x = c * (1 - Math.abs((h % 2) - 1));
  const lit = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ][Math.floor(h) % 6];
  return lit.map((v) => v + l - c / 2) as Rgb;
}

export function skyOf(aura: AuraName, theme: Theme): Rgb[] {
  return SKIES[aura].map((hex) => {
    const day = rgb(hex);
    if (theme === "dark") return night(day);
    // Creme keeps the warmth of its paper.
    return theme === "creme" ? mix(day, rgb("#f7e7c4"), 0.52) : day;
  });
}

/** An aura's colours as CSS variables, for everything inside. */
export function auraStyle(name: AuraName): CSSProperties {
  const { edge, shift, mid, glow, core } = AURAS[name];
  return {
    "--edge": edge,
    "--shift": shift,
    "--mid": mid,
    "--glow": glow,
    "--core": core,
    "--dusk": `color-mix(in srgb, ${core} 72%, ${mid})`,
  } as CSSProperties;
}

const MADINAN = new Set([
  2, 3, 4, 5, 8, 9, 13, 22, 24, 33, 47, 48, 49, 55, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 76, 98, 99, 110,
]);

/** Madinan surahs are read in green light, Makkan ones in orange. */
export const auraOfSurah = (surah: number): AuraName => (MADINAN.has(surah) ? "sage" : "clay");
