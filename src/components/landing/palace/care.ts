/*
 * How finely the scenes are drawn, and how what they are made of is fetched.
 * Nothing here needs the drawing library, so the page can ask before it has come.
 */

/** A phone, or a window as narrow as one. It is given smaller pictures. */
export const SMALL = "(max-width: 699px), (max-height: 699px) and (pointer: coarse)";
export const isSmall = () => window.matchMedia(SMALL).matches;

/** The most points that a scene is drawn with, however large the window is, and fewer for a device that cannot keep up. */
const LEVELS = [1.8e6, 1.35e6, 1.05e6, 0.85e6];
/** Longer than this for a frame is slow, and shorter is as quick as it need be, in milliseconds. */
const [SLOW, QUICK] = [23, 18.5];
let level = 0;
/** How long a frame took before fewer points were tried, or nothing while none are. */
let before = 0;
/** For how many more times of asking nothing is changed, and how many have been quick in a row. */
let [holds, quick, since] = [0, 0, 99];
let patience = 4;
export const most = () => LEVELS[level];

/**
 * Told how long a frame takes now, which is the middle one of many. Tells
 * whether the scene is to be drawn with another number of points. Fewer are kept
 * only if they helped: a computer that is busy with something else is no quicker
 * for a blurred picture. And they come back once there is time for them.
 */
export function paced(ms: number) {
  since++;
  if (before) {
    const helped = ms < before * 0.88;
    before = 0;
    if (!helped) {
      level--;
      holds = 20;
      return true;
    }
  }
  if (holds) {
    holds--;
    return false;
  }
  if (ms > SLOW && level < LEVELS.length - 1) {
    // What was only just given back was too much, so it is longer before that is tried again.
    if (since < 4) patience = Math.min(60, patience * 3);
    before = ms;
    quick = 0;
    level++;
    return true;
  }
  quick = ms < QUICK ? quick + 1 : 0;
  if (level && quick >= patience) {
    quick = since = 0;
    level--;
    return true;
  }
  return false;
}
/** Another scene is drawn now, so what the last one took says nothing of it. */
export const anew = () => void (before = 0);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** A file of the landing page. What does not come is asked for again, twice. */
export async function ask(path: string) {
  for (let again = 0; ; again++) {
    try {
      const got = await fetch(`/landing/${path}`);
      if (got.ok) return got;
      if (got.status < 500 && got.status !== 429) throw new Error(`No ${path}`);
    } catch (e) {
      if (again === 2) throw e;
    }
    if (again === 2) throw new Error(`No ${path}`);
    await wait(700 * (again + 1) ** 2);
  }
}

/** What each scene is made of: its code, and its files by the hour. */
const MADE: Record<string, { code: () => Promise<unknown>; files: (hour: string, small: string) => string[] }> = {
  hall: { code: () => import("./hall"), files: (t, s) => ["hall/masks.webp", "hall/depth.bin", `hall/${t}-far.webp`, `hall/${t}${s}.webp`] },
  school: { code: () => import("./lamps"), files: (t, s) => ["school/masks.webp", "school/depth.bin", `school/${t}-far.webp`, `school/${t}${s}.webp`] },
  court: { code: () => import("./court"), files: (t, s) => ["court/masks.webp", "court/depth.bin", `court/${t}-far.webp`, `court/${t}${s}.webp`] },
  iwan: { code: () => import("./voice"), files: (t, s) => [`iwan/${t}${s}.webp`] },
  terrace: { code: () => import("./globe"), files: (t, s) => ["terrace/masks.webp", "terrace/depth.bin", "terrace/land.bin", `terrace/${t}-far.webp`, `terrace/${t}${s}.webp`] },
  arches: { code: () => import("./panes"), files: (t, s) => ["arches/masks.webp", "arches/depth.bin", `arches/${t}-far.webp`, `arches/${t}${s}.webp`] },
  lake: { code: () => import("./stars"), files: (_, s) => ["lake/masks.webp", "lake/depth.bin", "lake/night-far.webp", `lake/night${s}.webp`] },
};
/** Brings what a scene is made of close, while the one before it is still looked at. */
export async function fetchAhead(place: string) {
  const it = MADE[place];
  if (!it) return;
  const hour = document.documentElement.classList.contains("dark") ? "night" : "day";
  await it.code().catch(() => {});
  for (const f of it.files(hour, isSmall() ? "-small" : "")) await fetch(`/landing/${f}`, { priority: "low" }).then((r) => r.blob()).catch(() => {});
}
