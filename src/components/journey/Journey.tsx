"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as Press, type RefObject } from "react";
import { Bead, IconButton } from "@/components/glass/kit";
import Qalam from "@/components/glass/Qalam";
import { useMotion } from "@/components/landing/motion";
import Logo from "@/components/site/Logo";
import { usePlayer } from "@/components/site/Player";
import { auraStyle } from "@/lib/aura";
import { ambient } from "@/lib/light";
import { useLastRead } from "@/lib/reading";
import { inSurahHref, surahHref } from "@/lib/search";
import { HOME } from "@/lib/site";
import { SURAHS } from "@/lib/surahs";
import type { Film } from "./film";
import { clamp, CLOUDS, DOOR, ease, END as CITY_END, PAGE, STANDS, STATIONS } from "./film/time";
import Foot from "./Foot";
import Gate from "./Gate";
import Hold from "./Hold";
import { ride, type Ride } from "./ride";
import { score, useScore, type Score } from "./score";
import SoundTip from "@/components/landing/SoundTip";
import Signs, { useDoors, type Door } from "./Signs";
import Thread from "./Thread";
import Words, { Letters, Pair } from "./Words";

/** In the address of one who has reached the city, for coming back to it to be coming back to it. */
const CITY = "#city";
const LAST = STATIONS.length - 1;
/** How much there is of it, as the mushaf of Madinah counts it. */
const MUCH: [string, string][] = [["6,236", "ayahs"], ["604", "pages"], ["30", "juz"]];
const NOTES = ["Tomorrow, in shaa Allah.", "After the exams.", "When work slows down.", "This weekend, for sure.", "Next Ramadan.", "I knew this page once."];

/** What was learned once, and is gone. */
const ONCE = ["Al-Mulk, last winter", "Ya-Sin, in Ramadan", "Ar-Rahman, by heart", "An-Naba, as a child", "Al-Kahf, half of it"];
/** What is whispered to one who means to begin again. */
const WHISPERS = ["Later.", "You will only forget it.", "Not tonight.", "It is too late for you.", "You are too busy.", "Just five more minutes.", "Leave it.", "Others can. Not you."];

/** Where the rosettes of the thread are: as far from each other as they can be, with the city itself at its end. */
const knots = (end: number) => STATIONS.map((s, i) => (i === LAST ? end : s.at));
const along = (t: number, KNOTS: number[]) => {
  const i = clamp(KNOTS.findLastIndex((at) => t >= at), 0, LAST - 1);
  return (i + clamp((t - KNOTS[i]) / (KNOTS[i + 1] - KNOTS[i]))) / LAST;
};
const moment = (share: number, KNOTS: number[]) => {
  const i = Math.min(LAST - 1, Math.floor(share * LAST));
  return KNOTS[i] + (share * LAST - i) * (KNOTS[i + 1] - KNOTS[i]);
};

interface Props {
  /** How many pairs of ayahs are easily mixed up. */
  pairs: number;
  /** 56:77, for the cover of the mushaf. */
  cover: string;
  /** 54:17, which is what the answer rests on. */
  easy: { key: string; arabic: string; en: string; ml: string };
  opening: { name: string; ayahs: string[] }[];
  /**
   * Makes it the way into the page behind it, which the clouds open on instead
   * of the city. Told when the page is to be made ready, as the clouds begin to
   * open, and again when they are gone. `whole` is whether the film ran to its end.
   */
  onPage?: (step: "near" | "parting" | "off", whole?: boolean) => void;
  /** Whether the page behind it can be shown. */
  ready?: RefObject<boolean>;
}

/** Why there is such a site, as a film that goes on as you scroll, and ends in a city that is the way into it. */
export default function Journey({ pairs, cover, easy, opening, onPage, ready }: Props) {
  const bare = !!onPage;
  const END = bare ? PAGE : CITY_END;
  const router = useRouter();
  const [full, setFull, quiet] = useMotion();
  const pane = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const signs = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLElement>(null);
  const ring = useRef<HTMLButtonElement>(null);
  const bar = useRef<HTMLElement>(null);
  const sounds = useRef<Score | null>(null);
  const sounding = useScore();
  const heard = sounding === "on";
  const foot = useRef<HTMLElement>(null);
  const made = useRef<Film | null>(null);
  const going = useRef<Ride | null>(null);
  const calm = useRef(!full);
  /** The building that you are on your way into. */
  const leaving = useRef<{ href: string; gone: number; sent: boolean } | null>(null);
  const told = useRef(onPage);
  /** How far it has gone out of the way of the page, once it has begun to. */
  const parting = useRef(-1);
  const [share, setShare] = useState(0);
  const [flat, setFlat] = useState(false);
  const [open, setOpen] = useState(false);
  const [gate, setGate] = useState(true);
  const [part, setPart] = useState(0);
  const [arrived, setArrived] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [picked, setPicked] = useState(0);
  /** Whether the foot of the page is up, and whether it is under the top of the window. */
  const [footed, setFooted] = useState(false);
  const [under, setUnder] = useState(false);
  const [menu, setMenu] = useState(false);
  const [away, setAway] = useState(false);
  const doors = useDoors();
  const last = useLastRead();
  const go = last ? { href: inSurahHref(last), label: `Continue at ${SURAHS[+last.split(":")[0] - 1].name}` } : { href: surahHref(1), label: "Start reading" };
  const { current, playing, toggle } = usePlayer();

  /** Whether an ayah is recited, which nothing else is heard over. */
  const recites = useRef(false);
  useEffect(() => {
    recites.current = playing;
  }, [playing]);

  useEffect(() => {
    told.current = onPage;
  }, [onPage]);

  // What is heard. A browser lets a page be heard only once it has been pressed.
  useEffect(() => {
    if (bare && document.documentElement.dataset.film === "off") return;
    const own = (sounds.current = score());
    const wake = (e: Event) => (e.target as Element | null)?.closest?.("[data-sound]") || own.wake();
    own.wake();
    const asks = ["pointerdown", "pointerup", "touchend", "click", "keydown"] as const;
    asks.forEach((e) => window.addEventListener(e, wake, { passive: true }));
    const hide = () => own.rest(document.hidden);
    document.addEventListener("visibilitychange", hide);
    return () => {
      asks.forEach((e) => window.removeEventListener(e, wake));
      document.removeEventListener("visibilitychange", hide);
      own.end();
      sounds.current = null;
    };
  }, [bare]);
  const skip = () => {
    sounds.current?.end(1);
    if (made.current) return void (parting.current = Math.max(0, parting.current));
    told.current?.("parting");
    told.current?.("off");
  };

  // The film: made once, and then drawn from where the ride has come to.
  useEffect(() => {
    // One who has seen it in this tab is already on the page.
    if (bare && document.documentElement.dataset.film === "off") return;
    let [gone, frame, before, slow, clock, shown, stand, fade, risen] = [false, 0, 0, 0, 0, -1, -1, 0, 0];
    let was = { part: -1, arrived: false, waiting: false, footed: false, under: false };
    const view = pane.current!;
    const words = [...view.querySelectorAll<HTMLElement>("[data-from]")].map((el) => ({ el, from: +el.dataset.from!, to: +el.dataset.to!, at: -1 }));
    const veil = view.querySelector<HTMLElement>(".journey-veil")!;
    const quay = foot.current;
    const KNOTS = knots(END);
    const stands = STANDS.filter((s) => s <= END);
    let [parted, near, wait] = [false, false, 0];
    const slider = ruler.current!.querySelector("input")!;
    const trip = (going.current = ride(view, END));
    const boards = [...(signs.current?.querySelectorAll<HTMLElement>(".post") ?? [])].map((el) => ({ el, board: el.querySelector<HTMLElement>(".post-board")!, more: el.querySelector<HTMLElement>(".post-more")!, id: +el.dataset.id!, stem: 0 }));
    /** Puts every sign over its building, or as near to that as the others leave room for. */
    const place = (film: Film, past: number) => {
      const [w, h] = [view.clientWidth, view.clientHeight];
      const put: { x: number; y: number; wide: number; high: number }[] = [];
      const seen = boards.map((b) => ({ ...film.city.over(b.id), b })).sort((p, q) => q.y - p.y);
      for (const { x, y, ahead, b } of seen) {
        // The one that is open lies over the others, and does not push them away.
        const [wide, high] = [b.board.offsetWidth, b.board.offsetHeight - b.more.offsetHeight];
        const at = clamp(x, wide / 2 + 10, w - wide / 2 - 10);
        const top = high + (h < 500 ? 74 : 84);
        const own = clamp(y - 16, top, h - 90);
        const beside = put.filter((o) => Math.abs(o.x - at) < (o.wide + wide) / 2 + 6);
        const foot =
          [own, ...beside.flatMap((o) => [o.y - o.high - 8, o.y + high + 8])]
            .filter((f) => f >= top && beside.every((o) => f <= o.y - o.high - 6 || f - high >= o.y + 6))
            .sort((p, q) => Math.abs(p - own) - Math.abs(q - own))[0] ?? own;
        put.push({ x: at, y: foot, wide, high });
        const stem = y - foot;
        b.stem += (stem - b.stem) * (b.stem ? Math.min(1, past * 12) : 1);
        b.el.style.transform = `translate(${at.toFixed(1)}px, ${(y - b.stem).toFixed(1)}px)`;
        b.el.style.setProperty("--stem", `${Math.max(0, b.stem).toFixed(1)}px`);
        b.el.style.setProperty("--lean", `${(x - at).toFixed(1)}px`);
        // One that is kept in the window has lost its building, and its pole with it.
        b.el.toggleAttribute("data-astray", Math.abs(x - at) > wide / 2 - 14);
        b.el.style.visibility = ahead ? "" : "hidden";
      }
    };
    const go = (time: number) => {
      frame = requestAnimationFrame(go);
      const film = made.current;
      if (!film || document.hidden || !view.clientHeight) return;
      const past = Math.min(0.1, (time - before) / 1000);
      before = time;
      const still = (film.calm = calm.current);
      if (trip.open && film.way < 1) {
        // What is over the doors goes, and they open.
        if (!film.way) {
          trip.travel(2.85, 8.5);
          sounds.current?.doors();
        }
        film.way = Math.min(1, film.way + past / 0.6);
        trip.step(past, still);
        if (film.way === 1) setGate(false);
      } else if (trip.open) trip.step(past, still);
      const t = trip.now;
      let [scene, hidden] = [t, trip.veil];
      if (still) {
        // A calm film has one picture for each stand, and changes them by itself, for it never to rest half way.
        const next = stands.reduce((best, s, k) => (Math.abs(s - t) < Math.abs(stands[best] - t) ? k : best), 0);
        fade = clamp(fade + (next === stand ? -past * 3.2 : past * 5));
        if (fade === 1 || trip.veil === 1 || stand < 0) stand = next;
        scene = stands[stand];
        hidden = Math.max(hidden, fade);
      } else {
        stand = -1;
        if (!bare) hidden = Math.max(hidden, ease(CLOUDS - 0.06, CLOUDS, t) * (1 - ease(CLOUDS + 0.04, CLOUDS + 0.55, t)));
      }
      const trek = leaving.current;
      if (trek) {
        trek.gone += past;
        hidden = Math.max(hidden, ease(0.35, 0.95, trek.gone));
        if (trek.gone > 1 && !trek.sent) {
          trek.sent = true;
          router.push(trek.href);
        } else if (trek.gone > 9) {
          // It never came. Better the city than nothing.
          leaving.current = null;
          film.city.leave();
        }
      }
      if (bare) {
        // The page is made while one stands before the last lantern, or as soon as it is asked for.
        if (!near && (t > DOOR - 0.015 || parting.current >= 0)) {
          near = true;
          told.current?.("near");
        }
        const whole = t > END - 0.03;
        if (parting.current < 0 && whole && !trip.veil) parting.current = 0;
        if (parting.current >= 0 && !parted) wait += past;
        if (parting.current >= 0 && (parted || ready?.current !== false || wait > 6)) {
          if (!parted) {
            parted = true;
            setAway(true);
            sounds.current?.end();
            told.current?.("parting", whole);
          }
          parting.current = Math.min(1, parting.current + past / (still ? 0.7 : whole ? 2.6 : 1.3));
          view.style.setProperty("--parted", ease(0, 1, parting.current).toFixed(4));
          film.part = still ? 0 : parting.current;
          if (parting.current === 1) return void told.current?.("off");
        }
      }
      if (signs.current) signs.current.style.opacity = trek ? (1 - ease(0, 0.35, trek.gone)).toFixed(2) : "";
      veil.style.opacity = hidden.toFixed(3);
      clock += past * (still ? 0.6 : 1);
      if (trip.open && !still) {
        // Fewer dots for a machine that cannot keep up. A window that is only kept waiting is left alone.
        slow = past > 0.021 && past < 0.07 ? slow + 1 : Math.max(0, slow - 0.5);
        if (slow > 45) slow = film.lighter() ? 0 : -1e9;
      }
      film.draw(scene, trip.share, clock, past);
      const { current: sung } = sounds;
      // The night before the doors is heard as well, or what says that it is on would be silent.
      if (sung) {
        sung.step(t, clock, film.went, still, recites.current);
        bar.current!.style.setProperty("--voice", sung.level().toFixed(3));
      }
      for (const w of words) {
        // The last ones make room as you look around.
        const at = !trip.open || film.way < 1 || (w.to >= END && film.city.moved) ? 0 : ease(w.from, w.from + 0.26, t) * (w.to >= END ? 1 : 1 - ease(w.to - 0.22, w.to, t));
        if (at === w.at) continue;
        w.at = at;
        w.el.style.setProperty("--on", at.toFixed(3));
        w.el.style.setProperty("--gone", t > (w.from + w.to) / 2 ? "1" : "0");
        w.el.dataset.is = at <= 0 ? "off" : at >= 1 ? "on" : "";
        w.el.inert = at < 0.5;
      }
      ring.current!.style.setProperty("--share", trip.share.toFixed(3));
      if (Math.abs(t - shown) > 0.002) {
        shown = t;
        ruler.current!.style.setProperty("--t", along(t, KNOTS).toFixed(4));
        if (document.activeElement !== slider) slider.value = `${Math.round(along(t, KNOTS) * 1000)}`;
      }
      if (quay && trip.foot !== risen) {
        risen = trip.foot;
        quay.style.transform = `translate3d(0, ${-risen.toFixed(1)}px, 0)`;
        // The city goes up behind it, but not as fast.
        canvas.current!.style.transform = signs.current!.style.transform = risen ? `translate3d(0, ${(risen * -0.38).toFixed(1)}px, 0)` : "";
      }
      const now = { part: Math.max(0, STATIONS.findLastIndex((s) => t >= s.at - 0.06)), arrived: !bare && t > END - 0.5, waiting: trip.open && trip.waiting, footed: risen > Math.min(160, trip.depth / 2), under: view.clientHeight - risen < 96 };
      if (now.part !== was.part) setPart(now.part);
      if (now.waiting !== was.waiting) setWaiting(now.waiting);
      if (now.footed !== was.footed) setFooted(now.footed);
      if (now.under !== was.under) setUnder(now.under);
      if (now.arrived !== was.arrived) {
        setArrived(now.arrived);
        if (!now.arrived) {
          film.city.leave();
          setPicked(0);
        }
        window.history.replaceState(null, "", now.arrived ? CITY : window.location.pathname);
      }
      was = now;
      if (now.arrived) place(film, past);
    };
    const family = getComputedStyle(view.querySelector(".arabic")!).fontFamily;
    import("./film")
      .then(({ film }) => film(canvas.current!, { family, face: getComputedStyle(document.body).fontFamily, cover, opening, notes: NOTES, much: MUCH, once: ONCE, whispers: WHISPERS, bare }, (n) => !gone && setShare(n)))
      .then((film) => {
        if (gone) return film.dispose();
        made.current = film;
        if (!bare && window.location.hash === CITY) {
          film.way = 1;
          trip.arrive();
          setOpen(true);
          setGate(false);
        }
        frame = requestAnimationFrame(go);
      })
      // Where there is no WebGL 2, the words are all there is, on a page like any other.
      .catch(() => {
        if (gone) return;
        trip.dispose();
        // The page behind it is all there is to show.
        if (bare) {
          told.current?.("parting");
          return told.current?.("off");
        }
        for (const w of words) w.el.inert = false;
        setFlat(true);
        setOpen(true);
        setGate(false);
      });
    const sized = new ResizeObserver(() => {
      made.current?.size(view.clientWidth, view.clientHeight);
      // One that is all the way up stays so as it grows, which it does to make room for the player.
      const whole = trip.footTo > 0 && trip.footTo >= trip.depth;
      trip.depth = quay?.offsetHeight ?? 0;
      if (whole) trip.footTo = trip.depth;
    });
    sized.observe(view);
    if (quay) sized.observe(quay);
    const theme = new MutationObserver(() => void made.current?.theme());
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    const point = (e: PointerEvent) => {
      if (e.pointerType === "mouse") made.current?.point((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", point, { passive: true });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      trip.dispose();
      sized.disconnect();
      theme.disconnect();
      window.removeEventListener("pointermove", point);
      made.current?.dispose();
      made.current = null;
    };
  }, [cover, opening, router, bare, END, ready]);

  useEffect(() => {
    calm.current = !full;
    ambient.asked = full;
    return () => {
      ambient.asked = false;
    };
  }, [full]);
  useEffect(() => {
    made.current?.city.light(picked);
  }, [picked]);

  const enter = useCallback(() => {
    sounds.current?.wake();
    setOpen(true);
    going.current?.enter();
  }, []);
  const hold = useCallback((down: boolean) => going.current?.hold(down), []);
  useEffect(() => {
    if (!menu) return;
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !(e.target as Element).closest(".journey-dock")) setMenu(false);
    };
    window.addEventListener("keydown", away);
    window.addEventListener("pointerdown", away);
    return () => {
      window.removeEventListener("keydown", away);
      window.removeEventListener("pointerdown", away);
    };
  }, [menu]);

  const drag = useRef<{ x: number; y: number; far: number } | null>(null);
  const unproject = (e: Press) => {
    const box = canvas.current!.getBoundingClientRect();
    return made.current?.city.under(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2)?.id ?? 0;
  };
  const into = (door?: Door) => {
    if (!door || leaving.current) return;
    if (!full || !made.current) return router.push(door.href);
    router.prefetch(door.href);
    setPicked(door.id);
    made.current.city.visit(door.id);
    leaving.current = { href: door.href, gone: 0, sent: false };
  };

  const Main = bare ? "div" : "main";
  return (
    <div className="journey" data-open={open || undefined} data-motion={full ? "full" : "calm"} data-part={part} data-arrived={arrived || undefined} data-flat={flat || undefined} data-footed={footed || undefined} data-under={under || undefined} data-pointing={picked > 0 || undefined} data-away={away || undefined}>
      <div ref={pane} className="journey-view">
        <canvas
          ref={canvas}
          aria-hidden
          onPointerDown={(e) => {
            if (!arrived) return;
            drag.current = { x: e.clientX, y: e.clientY, far: 0 };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!arrived) return;
            const d = drag.current;
            if (!d) return void (e.pointerType === "mouse" && setPicked(unproject(e)));
            const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
            drag.current = { x: e.clientX, y: e.clientY, far: d.far + Math.hypot(dx, dy) };
            made.current?.city.turn(-dx * 0.005);
            // A finger that goes up or down moves the journey.
            if (e.pointerType === "mouse") made.current?.city.tilt(dy * 0.003);
          }}
          onPointerUp={(e) => {
            const d = drag.current;
            drag.current = null;
            if (!d || d.far > 8) return;
            if (footed) return going.current?.raise(false);
            const id = unproject(e);
            into(doors.find((one) => one.id === id));
          }}
          onPointerCancel={() => (drag.current = null)}
          onPointerLeave={(e) => e.pointerType === "mouse" && !drag.current && setPicked(0)}
        />
        {/* The film asks this for the lettering of the mushaf. */}
        <span aria-hidden lang="ar" className="arabic" />
        <div className="journey-shade" aria-hidden />
        <div className="journey-veil" aria-hidden style={{ opacity: 0 }} />

        <Main className="journey-words">
          <Words from={0.55} to={1.35} at="middle"><Pair first="You" then="meant" /></Words>
          <Words from={1.36} to={1.98} at="high-left"><Pair first="to finish" then="the Quran." /></Words>
          <Words from={3.42} to={4.02} at="high-middle"><h2 className="great"><Letters text="All of it." /></h2></Words>

          <Words from={4.56} to={5.24} at="high-middle"><Pair first="And you began" then="so well." /></Words>

          <Words from={5.62} to={6.16} at="middle"><h2 className="great"><Letters text="But" /></h2></Words>
          <Words from={6.22} to={6.9} at="middle"><Pair first="the days" then="fill up." /></Words>

          <Words from={8.32} to={8.72} at="middle"><Pair first="What you" then="learned" /></Words>
          <Words from={8.98} to={9.38} at="middle"><Pair first="slips" then="away." /></Words>

          <Words from={9.58} to={10.12} at="middle"><Pair first="And then come" then="the whispers." /></Words>
          <Words from={10.66} to={11.1} at="middle"><Pair first="They are" then="only whispers." /></Words>

          <Words from={11.7} to={12.5} at="high-middle"><Pair first="One small light" then="is enough." /></Words>
          <Words from={12.56} to={13.4} at="high-middle"><Pair first="And that is why" then="we made this." /></Words>

          <Words from={bare ? 14.7 : 14.82} to={bare ? 15.78 : 15.7} at={bare ? "high-middle" : "middle"} own={!bare} ink={bare}><h2 className="great" data-long=""><Letters text="Introducing" /></h2></Words>
          {!bare && <>
          <Words own from={15.76} to={16.82} at="middle">
            <Pair as="h1" first="The Quran," then="made easy." />
            <div className="journey-ayah">
              <p lang="ar" className="arabic">{easy.arabic}</p>
              <p>{easy.en}</p>
              <span className="flex items-center justify-center gap-3">
                <button type="button" className="chip" onClick={() => toggle(easy.key)}>
                  <Qalam name={playing && current === easy.key ? "pause" : "play"} size={17} nuqta="var(--mid)" /> {playing && current === easy.key ? "Pause" : "Hear it"}
                </button>
                <small>{SURAHS[53].name} {easy.key}</small>
              </span>
            </div>
          </Words>
          <Words own from={16.88} to={17.72} at="middle">
            <h2 className="steps">
              {["Read it.", "Hear it.", "Keep it."].map((line, i) => <span key={line} className="great"><Letters text={line} at={i * 8} of={24} /></span>)}
            </h2>
          </Words>
          <Words own from={17.8} to={18.6} at="high-left"><Pair first="come" then="back," /></Words>
          <Words own from={17.98} to={18.6} at="low-right"><Pair first="and it" then="stays." /></Words>
          <Words own from={18.95} to={END} at="city">
            <h2>Now, where to?</h2>
            <p><span className="by-mouse">Press a building to go in, or drag to look around.</span><span className="by-touch">Touch a building to go in, or swipe across to look around.</span></p>
          </Words>
          </>}
        </Main>
        <Hold ref={ring} on={waiting} onDown={hold} />

        {!bare && <div ref={signs} className="posts-view"><Signs doors={doors} on={(arrived && !footed) || flat} picked={picked} onPick={setPicked} onEnter={into} /></div>}

        <header ref={bar} className="bar journey-top" data-on={heard || undefined} data-waits={sounding === "waits" || undefined} style={auraStyle("clay")}>
          <Link href="/" className="bar-glass bar-name wordmark"><Logo /></Link>
          <Thread ref={ruler} part={part} to={bare ? "The Quran" : undefined} onSeek={(at) => going.current?.seek(moment(at, knots(END)))} />
          <div className="bar-glass bar-end">
            <button type="button" data-sound className="bar-sound" aria-pressed={sounding !== "off"} aria-label="Sounds of the film" title={heard ? "Turn the sound off" : sounding === "waits" ? "The sound begins when you press anywhere" : "Turn the sound on"} onClick={() => sounds.current?.set(!heard)}>
              {[0.5, 0.85, 1, 0.7, 0.4].map((k, i) => <i key={i} style={{ "--k": k } as CSSProperties} />)}
              {sounding === "waits" && <SoundTip />}
            </button>
            <button type="button" className="bar-sound bar-motion" aria-pressed={full} aria-label="Motion" title={full ? "Motion is on. Press for pictures that keep still" : "Motion is off. Press for the film to move"} onClick={() => setFull(!full)}>
              <Qalam name="layers" size={20} nuqta="var(--bar-gold)" />
            </button>
            <Link href={HOME} className="lit-btn springy bar-open" aria-label="Open the Quran"><span>Open<em> the Quran</em></span><Bead icon="arrowRight" size={36} /></Link>
          </div>
        </header>

        {!bare && <div className="journey-map" inert={!arrived || footed}>
          <div className="journey-pad glass">
            <button type="button" className="icon-btn" aria-label="Nearer" title="Nearer" onClick={() => made.current?.city.nearer(1.35)}>+</button>
            <button type="button" className="icon-btn" aria-label="Farther" title="Farther" onClick={() => made.current?.city.nearer(1 / 1.35)}>−</button>
            <IconButton icon="chevronLeft" label="Turn left" onClick={() => made.current?.city.turn(Math.PI / 6)} />
            <IconButton icon="chevronRight" label="Turn right" onClick={() => made.current?.city.turn(-Math.PI / 6)} />
          </div>
        </div>}

        <div className="journey-dock" inert={footed}>
          <p className="journey-hint" aria-hidden data-on={(open && !gate && !waiting && part < LAST) || undefined}><i /> Scroll</p>
          {arrived && <button type="button" className="journey-hint journey-below" data-on="" onClick={() => going.current?.raise(true)}><i /> More below</button>}
          {menu && (
            <nav aria-label="Site" className="journey-menu glass">
              {doors.map(({ href, label, icon }) => <Link key={href} href={href}><Bead icon={icon} size={38} /> {label}</Link>)}
            </nav>
          )}
          <div className="glass">
            {!bare && <Link href={go.href} className="journey-go">{go.label}</Link>}
            {bare ? <button type="button" className="journey-skip" onClick={skip}>Skip the film</button> : <IconButton icon={menu ? "close" : "more"} label={menu ? "Close the menu" : "More places"} aria-expanded={menu} onClick={() => setMenu(!menu)} />}
          </div>
        </div>

        {!bare && <Foot ref={foot} on={footed || flat} pairs={pairs} full={full} onMotion={setFull} onBack={() => going.current?.raise(false)} onAgain={() => going.current?.seek(0)} />}

        {gate && <Gate share={share} full={full} quiet={quiet} onOpen={enter} onSkip={bare ? skip : undefined} onMotion={setFull} />}
      </div>
    </div>
  );
}
