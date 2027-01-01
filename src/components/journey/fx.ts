import { dice, loop, low, note, soft, type Kind } from "@/components/landing/nature";

/*
 * What is heard in the film: doors, pages, glass, sand, a wind that goes by.
 * None of it is recorded and none of it is music. It is worked out by fx.worker.ts.
 */

/** What goes on as long as you are in a place, and what is heard once. */
export const LOOPS = ["wind", "fountain", "lapping", "birds", "crickets", "room", "sand", "dread", "murmur"] as const;
export const ONCE = ["doors", "page", "shut", "crack", "shatter", "drape", "screen", "gust", "kindle", "beat"] as const;
export type Loop = (typeof LOOPS)[number];
export type Once = (typeof ONCE)[number];
export type Name = Loop | Once;
/** None of what goes on has anything very high in it. */
export const rateOf = (name: Name) => ((LOOPS as readonly string[]).includes(name) ? 32000 : 44100);

const TAU = Math.PI * 2;
const LONG: Record<Exclude<Name, Kind>, number> = { sand: 9, dread: 12, murmur: 14, doors: 4.6, page: 0.75, shut: 0.6, crack: 0.9, shatter: 3.2, drape: 2.6, screen: 2.8, gust: 2.2, kindle: 2.4, beat: 0.5 };
const bell = (x: number) => Math.exp(-x * x);

/** Leaves only what is higher than `hz`. */
function high(x: Float32Array, hz: number, rate: number) {
  const under = low(x.slice(), hz, rate);
  for (let i = 0; i < x.length; i++) x[i] -= under[i];
  return x;
}
const white = (n: number, roll: () => number) => Float32Array.from({ length: n }, () => roll() * 2 - 1);

/** Bits of glass that ring. Each has a few notes that do not go together, and dies away sooner the higher it is. */
function ring(x: Float32Array, rate: number, roll: () => number, ear: number, many: number, when: () => number, much: number) {
  for (let i = 0; i < many; i++) {
    const [at, base, place, loud] = [when(), 1900 + roll() ** 1.6 * 6400, roll(), (0.15 + roll() ** 3) * much];
    for (const [up, k_] of [[1, 1], [1.58 + roll() * 0.1, 0.6], [2.32 + roll() * 0.2, 0.35]]) {
      const hz = base * up;
      if (hz > rate * 0.45) continue;
      const long = (0.05 + roll() * 0.3) * Math.min(1, 3200 / hz);
      if ((at + long) * rate >= x.length) continue;
      note(x, rate, at, long, () => hz, (k) => loud * k_ * (ear ? place : 1 - place) * Math.min(1, k * 60) * (1 - k) ** 3);
    }
  }
}

function side(name: Exclude<Name, Kind>, rate: number, ear: number): Float32Array {
  const n = Math.floor(LONG[name] * rate);
  const [air, roll] = [dice(name.length * 613 + ear * 37 + name.charCodeAt(0)), dice(name.length * 89 + name.charCodeAt(1))];
  const at = (i: number) => i / rate;
  if (name === "sand") {
    // Dry and thin, and never quite the same.
    const x = high(soft(n, air), 2600, rate);
    for (let i = 0; i < n; i++) x[i] *= 0.55 + 0.45 * Math.sin((i / n) * TAU * 3 + ear) * Math.sin((i / n) * TAU * 7);
    return x;
  }
  if (name === "dread") {
    const x = low(soft(n, air), 95, rate);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      // Two low tones a little apart, that beat against each other.
      x[i] = x[i] * (1.1 + 0.5 * Math.sin(t * TAU * 2)) + 0.05 * (Math.sin(t * TAU * 12 * 41) + Math.sin(t * TAU * 12 * 43 + ear)) * (0.6 + 0.4 * Math.sin(t * TAU * 3));
    }
    return x;
  }
  if (name === "murmur") {
    // Breath that is shaped as speech is, but says nothing.
    const x = new Float32Array(n);
    const raw = white(n, dice(977));
    for (let voice = 0; voice < 7; voice++) {
      let t = roll() * 2;
      const [place, loud] = [roll(), 0.35 + roll() * 0.65];
      while (t < LONG.murmur - 0.5) {
        const words = 3 + Math.floor(roll() * 6);
        for (let w = 0; w < words && t < LONG.murmur - 0.4; w++) {
          const [long, f1, f2] = [0.07 + roll() * 0.13, 500 + roll() * 900, 1700 + roll() * 2300];
          const from = Math.floor(t * rate);
          let [a, b, c, d] = [0, 0, 0, 0];
          const [k1, k2] = [(TAU * f1) / rate, (TAU * f2) / rate];
          for (let i = 0, all = Math.floor(long * rate); i < all && from + i < n; i++) {
            const s = raw[(from + i + voice * 9001) % n];
            // Two hollows that it goes through, as in a mouth.
            a += k1 * b;
            b += k1 * (s - a - 0.13 * b);
            c += k2 * d;
            d += k2 * (s - c - 0.12 * d);
            x[from + i] += (b * 0.7 + d) * Math.sin((i / all) * Math.PI) ** 1.3 * loud * (ear ? place : 1 - place) * 0.4;
          }
          t += long + 0.02 + (roll() > 0.8 ? 0.14 : 0);
        }
        t += 0.5 + roll() * 1.6;
      }
    }
    return low(x, 4200, rate);
  }

  const x = new Float32Array(n);
  if (name === "doors") {
    // A bolt, then heavy wood that turns on iron, and the air of the hall.
    const [rush, body] = [low(soft(n, air), 260, rate), low(white(n, air), 900, rate)];
    let turn = 0;
    for (let i = 0; i < n; i++) {
      const t = at(i);
      const swing = Math.min(1, t / 0.7) * Math.max(0, 1 - t / 4.4);
      // It sticks and slips, faster and slower as it goes.
      turn += (26 + 20 * Math.sin(t * 2.3) + 9 * Math.sin(t * 7.1)) / rate;
      const slip = Math.exp(-(turn % 1) * 9) * (0.5 + 0.5 * Math.sin(Math.floor(turn) * 12.9)) * (t > 0.35 && t < 3.3 ? 1 : 0);
      x[i] = rush[i] * swing * 1.5 + slip * swing * (Math.sin(t * TAU * 210) * 0.16 + body[i] * 1.1 + Math.sin(t * TAU * 388) * 0.06);
    }
    for (const [t, loud] of [[0.04, 0.8], [0.19, 1]]) {
      note(x, rate, t, 0.34, (k) => 92 - k * 34, (k) => loud * 0.6 * (1 - k) ** 3);
      note(x, rate, t, 0.05, () => 1240, (k) => loud * 0.16 * (1 - k) ** 2);
    }
    return x;
  }
  if (name === "page" || name === "shut") {
    const paper = high(white(n, air), 900, rate);
    const crisp = high(white(n, air), 4200, rate);
    const long = LONG[name];
    let flick = 0;
    for (let i = 0; i < n; i++) {
      const k = at(i) / long;
      if (i % 160 === 0) flick = roll() ** 3;
      x[i] = name === "page" ? (paper[i] * 0.3 * bell((k - 0.35) * 3.4) + crisp[i] * flick * 0.55 * bell((k - 0.45) * 3.2)) * (1 - k) : paper[i] * 0.22 * bell((k - 0.12) * 9);
    }
    if (name === "shut") note(x, rate, 0.08, 0.26, (k) => 128 - k * 50, (k) => 0.75 * Math.min(1, k * 30) * (1 - k) ** 3);
    return x;
  }
  if (name === "crack") {
    // It runs through the glass in small sharp steps.
    for (let i = 0; i < 26; i++) {
      const [t, loud] = [roll() ** 1.6 * 0.6, 0.25 + roll() * 0.75];
      const from = Math.floor(t * rate);
      for (let j = 0; j < 240 && from + j < n; j++) x[from + j] += (air() * 2 - 1) * loud * Math.exp(-j / 34);
    }
    ring(x, rate, roll, ear, 22, () => roll() ** 1.4 * 0.5, 0.22);
    return high(x, 700, rate);
  }
  if (name === "shatter") {
    const burst = high(white(n, air), 1500, rate);
    const wide = low(white(n, air), 2400, rate);
    for (let i = 0; i < n; i++) {
      const t = at(i);
      x[i] = burst[i] * (0.8 * Math.exp(-t * 26) + 0.12 * Math.exp(-t * 4.2)) + wide[i] * 0.7 * Math.exp(-t * 15);
    }
    note(x, rate, 0, 0.3, (k) => 150 - k * 80, (k) => 0.55 * (1 - k) ** 3);
    // First all of it at once, and then what comes down on the stone.
    ring(x, rate, roll, ear, 90, () => roll() ** 2.4 * 0.7, 0.3);
    ring(x, rate, roll, ear, 120, () => 0.45 + roll() ** 1.5 * 2.2, 0.15);
    return x;
  }
  if (name === "drape") {
    // Heavy cloth goes by, fold after fold, and its rings run along the rail.
    const [deep, thin] = [low(soft(n, air), 700, rate), high(low(white(n, air), 5200, rate), 1300, rate)];
    for (let i = 0; i < n; i++) {
      const t = at(i);
      const go = Math.min(1, t / 0.35) * Math.max(0, 1 - t / 2.5) ** 0.8;
      const fold = 0.55 + 0.45 * Math.sin(t * 11 + Math.sin(t * 5.3) * 2 + ear * 0.4);
      x[i] = (deep[i] * 0.9 + thin[i] * 0.34 * fold) * go;
    }
    for (let i = 0; i < 26; i++) {
      const [when, hz] = [0.06 + (i / 26) * 1.7 + roll() * 0.05, 2100 + roll() * 1900];
      note(x, rate, when, 0.09, () => hz, (k) => 0.05 * Math.min(1, k * 40) * (1 - k) ** 3);
    }
    return x;
  }
  if (name === "screen") {
    // A latch, then light wood that turns and knocks as it comes to the stone.
    const body = low(white(n, air), 1500, rate);
    let turn = 0;
    for (let i = 0; i < n; i++) {
      const t = at(i);
      const swing = Math.min(1, t / 0.5) * Math.max(0, 1 - t / 2.2);
      turn += (34 + 16 * Math.sin(t * 3.1 + ear) + 8 * Math.sin(t * 9.7)) / rate;
      const slip = Math.exp(-(turn % 1) * 11) * (0.5 + 0.5 * Math.sin(Math.floor(turn) * 7.3));
      x[i] = body[i] * 0.16 * swing + slip * swing * (body[i] * 0.9 + Math.sin(t * TAU * 420) * 0.12 + Math.sin(t * TAU * 655) * 0.05);
    }
    for (const [t, hz, loud] of [[0.02, 620, 0.35], [0.1, 480, 0.4], [2.02, 210, 0.9], [2.13, 245, 0.6]]) {
      note(x, rate, t, 0.16, (k) => hz * (1 - k * 0.25), (k) => loud * 0.55 * Math.min(1, k * 50) * (1 - k) ** 4);
      note(x, rate, t, 0.04, () => hz * 3.7, (k) => loud * 0.16 * (1 - k) ** 2);
    }
    return x;
  }
  if (name === "gust") {
    const raw = white(n, air);
    let [a, b] = [0, 0];
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const f = (TAU * (180 + 900 * bell((k - 0.42) * 3.6))) / rate;
      a += f * b;
      b += f * (raw[i] - a - 0.9 * b);
      // From before you to behind you.
      x[i] = b * bell((k - 0.42 - (ear ? 0.02 : -0.02)) * 3.4) * 1.2;
    }
    return x;
  }
  if (name === "kindle") {
    const breath = low(white(n, air), 1300, rate);
    for (let i = 0; i < n; i++) {
      const t = at(i);
      x[i] = breath[i] * (1.5 * bell((t - 0.2) * 7) + 0.28 * Math.exp(-t * 1.5) * (0.6 + 0.4 * Math.sin(t * 31)));
    }
    for (let i = 0; i < 16; i++) note(x, rate, 0.3 + roll() * 1.6, 0.012, () => 900 + roll() * 1500, (k) => 0.14 * (1 - k));
    return x;
  }
  // A heart.
  note(x, rate, 0, 0.2, (k) => 66 - k * 24, (k) => Math.min(1, k * 12) * (1 - k) ** 2);
  note(x, rate, 0.24, 0.18, (k) => 54 - k * 18, (k) => 0.6 * Math.min(1, k * 12) * (1 - k) ** 2);
  return x;
}

/** One of them, for each ear. */
export function made(name: Name): Float32Array<ArrayBuffer>[] {
  if (!(name in LONG)) return loop(name as Kind, rateOf(name));
  const own = name as Exclude<Name, Kind>;
  const ears = [0, 1].map((ear) => side(own, rateOf(name), ear));
  const most = Math.max(1e-6, ...ears.map((x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
  return ears.map((x) => {
    const out = x.map((v) => (v / most) * 0.8) as Float32Array<ArrayBuffer>;
    // What is heard once begins and ends without a click.
    if ((ONCE as readonly string[]).includes(name)) {
      for (let i = 0; i < 400; i++) out[out.length - 1 - i] *= i / 400;
      for (let i = 0; i < 40; i++) out[i] *= i / 40;
    }
    return out;
  });
}
