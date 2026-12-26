import { clamp, ease, END as CITY, HOLDS } from "./film/time";

/** How much wheel, in pixels, takes you one moment on. */
const WHEEL = 640;
/** How long a hold takes, in seconds. */
const SECONDS = 1.9;
const TYPING = "input:not([type=range]), select, textarea, [contenteditable]";

/**
 * Where on the journey you are. The wheel, a finger, the keys, the ruler and
 * the hold all move this one thing, and the page itself never scrolls, so
 * there is nothing for them to pull against.
 */
export function ride(view: HTMLElement, END = CITY) {
  let trip: { from: number; to: number; gone: number; long: number } | null = null;
  let leap: number | null = null;
  let idle = 0;
  // When something last asked to move. A wheel still running from the way here does not run on past the end.
  let asked = 0;
  let landed = false;
  let finger: { id: number; x: number; y: number; speed: number; time: number; far: number } | null = null;

  const it = {
    now: 0,
    to: 0,
    /** Nothing moves until the way in is open. */
    open: false,
    /** How many of the holds are behind you. */
    passed: 0,
    /** From 0 to 1, how much of the one you are at has been held. */
    share: 0,
    down: false,
    /** From 0 to 1, how much a jump is hidden while it is made. */
    veil: 0,
    /** How much of the foot of the page has come up over the city, in pixels, and how much there is of it. */
    foot: 0,
    footTo: 0,
    depth: 0,
    get wall() {
      return HOLDS[it.passed] ?? END;
    },
    /** Whether you are standing at something to hold. */
    get waiting() {
      return it.passed < HOLDS.length && it.now > it.wall - 0.16;
    },

    /** Puts you at the end, for one who has been here before. */
    arrive() {
      it.open = true;
      it.passed = HOLDS.length;
      it.now = it.to = END;
      it.footTo = 0;
      it.veil = 1;
    },
    /** Lets you in. */
    enter: () => void (it.open = true),
    hold: (down: boolean) => void (it.down = down),

    /** Brings up the foot of the page, or as much of it as there is room for, or puts it away. */
    raise(up: boolean) {
      if (up && it.to < END) it.seek(END);
      it.footTo = up ? Math.min(it.depth, Math.max(view.clientHeight, it.footTo + 1)) : 0;
    },
    /** Moves on, or back. At a hold, going on is as good as holding it. */
    by(much: number, pixels = much * WHEEL, time = performance.now()) {
      if (!it.open || !much || leap !== null) return;
      const rested = time - asked > 220;
      asked = time;
      if (it.footTo > 0 || (it.to >= END && much > 0 && !trip)) {
        if (!it.footTo && (!rested || it.now < END - 0.05)) return;
        it.footTo = clamp(it.footTo + pixels, 0, it.depth);
        landed = !it.footTo;
        return;
      }
      if (landed && !rested) return;
      landed = false;
      if (trip && much < 0) it.to = it.now;
      if (trip && much > 0) return void (trip.gone += much * 0.6);
      trip = null;
      const over = it.to + much - it.wall;
      it.to = clamp(it.to + much, 0, it.wall);
      if (over > 0 && it.waiting) {
        it.share = Math.min(1, it.share + over * 0.55);
        idle = 0;
      }
    },
    /** Goes to a moment in so many seconds. */
    travel(to: number, long: number) {
      it.passed = Math.max(it.passed, HOLDS.filter((h) => h < to - 0.01).length);
      it.share = 0;
      trip = { from: it.now, to: clamp(to, 0, END), gone: 0, long };
    },
    /** Puts you at a moment, as the ruler does. */
    seek(to: number) {
      it.open = true;
      it.footTo = 0;
      it.passed = Math.max(it.passed, HOLDS.filter((h) => h < to - 0.01).length);
      trip = null;
      it.share = 0;
      const at = clamp(to, 0, END);
      // One that is far off is jumped to, rather than run to.
      if (leap !== null || Math.abs(at - it.now) > 1.1) leap = at;
      else it.to = at;
    },

    step(past: number, calm: boolean) {
      it.footTo = Math.min(it.footTo, it.depth);
      const up = it.foot > 0;
      const rise = it.footTo - it.foot;
      it.foot = Math.abs(rise) < 0.3 ? it.footTo : it.foot + rise * (1 - Math.exp(-past * (calm ? 26 : 11)));
      it.veil = clamp(it.veil + (leap === null ? -past * 2.4 : past * 5));
      if (leap !== null) {
        // The foot is put away first, since the scene that is jumped to may take a moment to come.
        if (it.veil < 1 || up) return;
        it.now = it.to = leap;
        leap = null;
      }
      if (trip) {
        trip.gone += past;
        const x = clamp(trip.gone / trip.long);
        it.to = trip.from + (trip.to - trip.from) * ease(0, 1, x);
        // A trip has its own slow start and end.
        it.now = it.to;
        if (x >= 1) trip = null;
      } else {
        const away = it.to - it.now;
        it.now = Math.abs(away) < 0.0005 ? it.to : it.now + away * (1 - Math.exp(-past * (calm ? 14 : 7)));
      }
      idle += past;
      if (!it.waiting) {
        if (it.passed < HOLDS.length) it.share = Math.max(0, it.share - past * 2);
        return;
      }
      if (it.down) it.share = Math.min(1, it.share + past / (calm ? 0.7 : SECONDS));
      else if (idle > 0.7) it.share = Math.max(0, it.share - past / 1.4);
      if (it.share < 1) return;
      const first = !it.passed;
      it.passed++;
      it.down = false;
      // Where there is no city, the way through the clouds is the last of it.
      if (first) it.travel(4.86, 2.4);
      else if (END < CITY) it.travel(END, 6.8);
      else it.travel(12, 5.2);
    },

    dispose() {
      view.removeEventListener("wheel", wheel);
      view.removeEventListener("touchstart", touch);
      view.removeEventListener("touchmove", drag);
      view.removeEventListener("touchend", lift);
      view.removeEventListener("touchcancel", lift);
      window.removeEventListener("keydown", key);
    },
  };

  const wheel = (e: WheelEvent) => {
    // Two fingers that pinch are for the browser.
    if (e.ctrlKey) return;
    // A shelf goes sideways by itself.
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && (e.target as Element).closest(".shelf")) return;
    e.preventDefault();
    const line = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? view.clientHeight : 1;
    const much = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    const on = clamp((much * line) / WHEEL, -0.45, 0.45);
    it.by(on, on * WHEEL, e.timeStamp);
  };
  const touch = (e: TouchEvent) => {
    const [t] = e.touches;
    finger = e.touches.length === 1 && !(e.target as Element).closest(".hold, .gate, .journey-ruler") ? { id: t.identifier, x: t.clientX, y: t.clientY, speed: 0, time: e.timeStamp, far: 0 } : null;
  };
  const drag = (e: TouchEvent) => {
    const t = finger && [...e.touches].find((one) => one.identifier === finger!.id);
    if (!finger || !t || e.touches.length > 1) return;
    const [dx, dy] = [finger.x - t.clientX, finger.y - t.clientY];
    const past = Math.max(1, e.timeStamp - finger.time);
    // In the city, across turns it.
    const much = Math.abs(dy) > Math.abs(dx) * 0.8 ? dy / (view.clientHeight * 0.5) : 0;
    finger = { ...finger, x: t.clientX, y: t.clientY, time: e.timeStamp, far: finger.far + Math.abs(dy), speed: finger.speed * 0.6 + (much / past) * 0.4 };
    if (finger.far > 6) it.by(much, much && dy, e.timeStamp);
  };
  const lift = () => {
    // It goes on a little, as a page would.
    const on = finger ? clamp(finger.speed * 260, -1.1, 1.1) : 0;
    if (finger && finger.far > 20) it.by(on, on * view.clientHeight * 0.5);
    finger = null;
  };
  const key = (e: KeyboardEvent) => {
    const at = e.target as Element;
    if (!it.open || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || at.closest?.(TYPING)) return;
    const pressing = at.closest?.("button, a, input");
    if (e.key === " " && pressing) return;
    if (/^(Arrow|Home|End|Page)/.test(e.key) && at.closest?.("input[type=range]")) return;
    const by = { ArrowDown: 0.3, ArrowUp: -0.3, PageDown: 0.9, PageUp: -0.9, " ": e.shiftKey ? -0.9 : 0.9 }[e.key];
    if (by) it.by(by);
    else if (e.key === "Home") it.seek(0);
    else if (e.key === "End" && it.to < END) it.seek(END);
    else if (e.key === "End") it.raise(true);
    else if (e.key === "Escape" && it.footTo) it.raise(false);
    else return;
    e.preventDefault();
  };
  view.addEventListener("wheel", wheel, { passive: false });
  view.addEventListener("touchstart", touch, { passive: true });
  view.addEventListener("touchmove", drag, { passive: true });
  view.addEventListener("touchend", lift);
  view.addEventListener("touchcancel", lift);
  window.addEventListener("keydown", key);
  return it;
}

export type Ride = ReturnType<typeof ride>;
