"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as Press, type ReactNode } from "react";
import DotNumber from "@/components/glass/DotNumber";
import { Bead, IconButton } from "@/components/glass/kit";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import { useMotion } from "@/components/landing/motion";
import { usePlayer } from "@/components/site/Player";
import { useLastRead } from "@/lib/reading";
import { inSurahHref, surahHref } from "@/lib/search";
import { HOME } from "@/lib/site";
import { SURAHS } from "@/lib/surahs";
import type { Film } from "./film";
import { clamp, ease, END, HOLD, STATIONS } from "./film/time";
import Gate from "./Gate";
import Hold from "./Hold";

const PLACES: [string, string, QalamName][] = [
  ["All surahs", HOME, "lines"],
  ["The mushaf", "/mushaf", "mushaf"],
  ["Learn the words", "/learn", "cards"],
  ["Similar verses", "/mushtabihat", "compare"],
  ["Search", "/search", "search"],
];
const LAST = STATIONS.length - 1;

interface Props {
  word: string;
  read: { key: string; arabic: string; en: string; ml: string };
  opening: string[];
}

/** A film that goes on as you scroll: from the first word, through the pages and the night, to a city of surahs. */
export default function Journey({ word, read, opening }: Props) {
  const router = useRouter();
  const [full, setFull] = useMotion();
  const pane = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const made = useRef<Film | null>(null);
  const calm = useRef(!full);
  const lit = useRef(0);
  const [share, setShare] = useState(0);
  const [flat, setFlat] = useState(false);
  const [open, setOpen] = useState(false);
  const [held, setHeld] = useState(false);
  const [part, setPart] = useState(0);
  const [arrived, setArrived] = useState(false);
  const [holding, setHolding] = useState(false);
  const [picked, setPicked] = useState(0);
  const [menu, setMenu] = useState(false);
  const last = useLastRead();
  const { current, playing, toggle } = usePlayer();
  const far = !open ? 0 : held ? END : HOLD;

  // The film: made once, and then drawn from where the page is scrolled to.
  useEffect(() => {
    let [gone, frame, before, slow, clock, shown] = [false, 0, 0, 0, 0, -1];
    let was = { part: -1, arrived: false, holding: false };
    const view = pane.current!;
    const words = [...view.querySelectorAll<HTMLElement>("[data-from]")].map((el) => ({ el, from: +el.dataset.from!, to: +el.dataset.to!, at: -1 }));
    const veil = view.querySelector<HTMLElement>(".journey-veil")!;
    const go = (time: number) => {
      frame = requestAnimationFrame(go);
      const film = made.current;
      if (!film || document.hidden || !view.clientHeight) return;
      const past = Math.min(0.1, (time - before) / 1000);
      before = time;
      const still = calm.current;
      film.calm = still;
      film.to = clamp(window.scrollY / view.clientHeight, 0, END);
      if (still) {
        // A calm page has one picture for each part, and changes from one to the next behind a veil.
        const to = STATIONS.findLastIndex((s) => film.to >= s.at);
        const stand = film.to > 8.4 && film.to < HOLD + 0.1 ? HOLD : film.to < 0.6 ? 0 : STATIONS[to].stand;
        const dim = +veil.style.opacity;
        if (stand !== film.now && dim < 1) veil.style.opacity = `${Math.min(1, dim + past * 4)}`;
        else if (stand !== film.now) film.now = stand;
        else if (dim > 0) veil.style.opacity = `${Math.max(0, dim - past * 3)}`;
      } else {
        film.step(past);
        clock += past;
        // White where the star opens on the clouds.
        veil.style.opacity = `${ease(10.18, 10.4, film.now) * (1 - ease(10.46, 10.95, film.now))}`;
        // Fewer dots for a machine that cannot keep up. A window that is only kept waiting is left alone.
        slow = past > 0.021 && past < 0.07 ? slow + 1 : Math.max(0, slow - 0.5);
        if (slow > 50) slow = film.lighter() ? 0 : -1e9;
      }
      const t = film.now;
      const moment = [t, film.back, film.view.x, film.view.z, film.view.near, film.view.turn, film.towers.length, document.documentElement.className].join();
      if (!still || moment !== last.moment || +veil.style.opacity > 0) film.draw(clock);
      last.moment = moment;
      for (const w of words) {
        // The last ones make room as you go in closer.
        const at = w.to >= END && film.view.near > 1.2 ? 0 : still ? +(t >= w.from - 0.01 && t <= w.to + 0.01) : ease(w.from, w.from + 0.34, t) * (w.to >= END ? 1 : 1 - ease(w.to - 0.34, w.to, t));
        if (at === w.at) continue;
        w.at = at;
        w.el.style.setProperty("--on", at.toFixed(3));
        w.el.style.setProperty("--gone", t > (w.from + w.to) / 2 ? "1" : "0");
        w.el.inert = at < 0.4;
      }
      if (Math.abs(t - shown) > 0.002) {
        shown = t;
        strip.current!.style.setProperty("--t", t.toFixed(3));
      }
      const now = { part: STATIONS.findLastIndex((s) => t >= s.at - 0.02), arrived: t > END - 0.5, holding: t > 8.6 && t < HOLD + 0.1 };
      if (now.part !== was.part) setPart(now.part);
      if (now.holding !== was.holding) setHolding(now.holding);
      if (now.arrived !== was.arrived) {
        setArrived(now.arrived);
        if (!now.arrived) {
          film.leave();
          setPicked(0);
        }
      }
      was = now;
      if (lit.current && now.arrived) {
        const tower = film.towers.find((s) => s.id === lit.current);
        if (tower) {
          const [x, y] = film.over(tower);
          label.current!.style.transform = `translate(${clamp(x, 130, view.clientWidth - 130)}px, ${clamp(y, 150, view.clientHeight - 170)}px)`;
        }
      }
    };
    const last = { moment: "" };
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    const family = getComputedStyle(view.querySelector(".arabic")!).fontFamily;
    import("./film")
      .then(({ film }) => film(canvas.current!, { word, opening, family }, (n) => !gone && setShare(n)))
      .then((film) => {
        if (gone) return film.dispose();
        made.current = film;
        frame = requestAnimationFrame(go);
      })
      // Where there is no WebGL 2, the words are all there is.
      .catch(() => {
        if (gone) return;
        setFlat(true);
        setOpen(true);
        setHeld(true);
      });
    const sized = new ResizeObserver(() => made.current?.size(view.clientWidth, view.clientHeight));
    sized.observe(view);
    const theme = new MutationObserver(() => made.current?.theme());
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    const point = (e: PointerEvent) => {
      if (e.pointerType === "mouse") made.current?.point((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", point, { passive: true });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      history.scrollRestoration = "auto";
      sized.disconnect();
      theme.disconnect();
      window.removeEventListener("pointermove", point);
      made.current?.dispose();
      made.current = null;
    };
  }, [word, opening]);

  useEffect(() => {
    calm.current = !full;
  }, [full]);
  useEffect(() => {
    lit.current = picked;
    made.current?.light(picked);
  }, [picked]);

  /** Takes the page to a moment of the journey, at the pace of a film. */
  const going = useRef(0);
  const travel = useCallback((to: number, seconds: number) => {
    cancelAnimationFrame(going.current);
    const high = pane.current!.clientHeight;
    const from = window.scrollY / high;
    if (calm.current) {
      going.current = requestAnimationFrame(() => window.scrollTo(0, to * high));
      return;
    }
    const start = performance.now();
    const stop = () => cancelAnimationFrame(going.current);
    const on = (now: number) => {
      const x = clamp((now - start) / 1000 / seconds);
      window.scrollTo(0, (from + (to - from) * ease(0, 1, x)) * high);
      if (x < 1) going.current = requestAnimationFrame(on);
    };
    going.current = requestAnimationFrame(on);
    for (const what of ["wheel", "touchstart", "keydown"]) window.addEventListener(what, stop, { once: true, passive: true });
  }, []);
  // Travel begins only when the page has grown long enough for it.
  const [next, setNext] = useState<{ to: number; seconds: number } | null>(null);
  useEffect(() => {
    if (!next) return;
    travel(next.to, next.seconds);
  }, [next, travel, far]);

  const enter = useCallback(() => {
    setOpen(true);
    setNext({ to: 1.05, seconds: 3.2 });
  }, []);
  const bring = useCallback((back: number) => {
    made.current?.bring(back);
  }, []);
  const passed = useCallback(() => {
    setHeld(true);
    setNext({ to: 11.05, seconds: 5 });
  }, []);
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
  const visit = (station: number) => {
    const { at, stand } = STATIONS[station];
    setOpen(true);
    if (at >= HOLD) {
      setHeld(true);
      bring(1);
    }
    setNext({ to: stand, seconds: 2.6 });
  };

  const drag = useRef<{ x: number; y: number; far: number } | null>(null);
  const unproject = (e: Press) => {
    const box = canvas.current!.getBoundingClientRect();
    return made.current?.under(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2)?.id ?? 0;
  };
  const surah = SURAHS[(picked || 1) - 1];

  return (
    <div className="journey" data-open={open || undefined} data-motion={full ? "full" : "calm"} data-part={part} data-arrived={arrived || undefined} data-flat={flat || undefined}>
      <div className="journey-run" style={{ "--far": far } as CSSProperties} />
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
            const scale = 92 / window.innerHeight / (made.current?.view.near ?? 1);
            // A finger that goes up or down scrolls the page, so across it turns the city round.
            if (e.pointerType === "mouse") made.current?.move(-dx * scale, -dy * scale * 1.35);
            else made.current?.turn(-dx * 0.006);
          }}
          onPointerUp={(e) => {
            const d = drag.current;
            drag.current = null;
            if (!d || d.far > 8) return;
            const id = unproject(e);
            if (id && e.pointerType === "mouse") router.push(surahHref(id));
            else setPicked(id);
          }}
          onPointerCancel={() => (drag.current = null)}
          onPointerLeave={() => !drag.current && setPicked(0)}
        />
        <div className="journey-shade" aria-hidden />
        <div className="journey-veil" aria-hidden style={{ opacity: 0 }} />

        <main className="journey-words">
          <Words from={-0.4} to={0.85} at="middle"><p className="big">It began with <span>one word.</span></p></Words>
          <Words from={1.35} to={2.85} at="high-left"><h2>Read.</h2></Words>
          <Words from={1.6} to={2.85} at="low-right">
            <div className="journey-card glass">
              <p lang="ar" className="arabic">{read.arabic}</p>
              <p>{read.en}</p>
              <p lang="ml">{read.ml}</p>
              <span className="flex items-center gap-3">
                <button type="button" className="chip" onClick={() => toggle(read.key)}>
                  <Qalam name={playing && current === read.key ? "pause" : "play"} size={17} nuqta="var(--mid)" /> {playing && current === read.key ? "Pause" : "Hear it"}
                </button>
                <small>{SURAHS[95].name} {read.key}</small>
              </span>
            </div>
          </Words>
          <Words from={3.4} to={4.25} at="low-middle"><h2><DotNumber text="6,236" height={96} />ayahs</h2></Words>
          <Words from={4.25} to={5.1} at="low-middle"><h2><DotNumber text="604" height={96} />pages</h2></Words>
          <Words from={5.1} to={5.95} at="low-middle"><h2><DotNumber text="114" height={96} />surahs</h2></Words>
          <Words from={6.7} to={7.85} at="low-left"><h2>Learn one page, <span>and it is a light.</span></h2></Words>
          <Words from={7.85} to={8.65} at="low-right"><h2>Leave it, <span>and it fades.</span></h2></Words>
          <Words from={8.6} to={HOLD + 0.32} at="low-middle"><Hold full={full} done={held} onHold={bring} onDone={passed} /></Words>
          <Words from={HOLD + 0.32} to={10.2} at="low-left"><h2>Come back, <span>and it stays.</span></h2></Words>
          <Words from={10.65} to={11.75} at="middle">
            <h1 className="big">The Quran, <span>to read and to keep.</span></h1>
            <p>In Arabic, English and Malayalam. Free, and with no account.</p>
          </Words>
          <Words from={12.35} to={END} at="city">
            <h2>A city <span>of 114 surahs</span></h2>
            <p>Each tower is a surah, as tall as its ayahs. <span className="by-mouse">Drag to look around, and press one to read it.</span><span className="by-touch">Swipe across to turn it, and touch a tower to meet it.</span></p>
          </Words>
        </main>

        <div ref={label} className="journey-label" data-on={(arrived && picked > 0) || undefined}>
          <Link href={surahHref(surah.id)} prefetch={false} className="glass" tabIndex={arrived && picked ? 0 : -1}>
            <span lang="ar" className="arabic">{surah.arabic}</span>
            <b>{surah.id}. {surah.name}</b>
            <small>{surah.meaning}, {surah.ayahs} ayahs</small>
            <small><i data-madinan={surah.madinan || undefined} /> Revealed in {surah.madinan ? "Madinah" : "Makkah"}</small>
          </Link>
        </div>

        <header className="journey-top">
          <Link href="/" className="wordmark glass"><span className="mark"><Qalam name="ornament" size={22} nuqta="var(--glow)" /></span><span>Quran <small>Easy Malayalam</small></span></Link>
          <nav aria-label="The journey" className="journey-ruler glass">
            <div><div ref={strip}>
              {Array.from({ length: 57 }, (_, i) => <i key={i} style={{ "--at": i / 4 } as CSSProperties} data-long={i % 4 ? undefined : ""} />)}
              {STATIONS.map((s, i) => (
                <button key={s.name} type="button" style={{ "--at": s.at + (i === LAST ? 1 : 0.4) } as CSSProperties} aria-current={open && i === part ? "step" : undefined} onClick={() => visit(i)}>{s.name}</button>
              ))}
            </div></div>
          </nav>
          <span className="journey-side">
            <span className="chip journey-lights" role="img" aria-label={`Part ${part + 1} of ${STATIONS.length}`}>
              {STATIONS.map((s, i) => <svg key={s.name} viewBox="-10 -10 20 20" data-on={(open && i <= part) || undefined}><path d="M-6-6H6V6H-6ZM0-8.6 8.6 0 0 8.6-8.6 0Z" /></svg>)}
            </span>
            <button type="button" className="chip journey-motion" aria-pressed={full} onClick={() => setFull(!full)} title="How much this page moves as you scroll">
              <Qalam name="layers" size={18} nuqta="var(--mid)" /> <span>Motion {full ? "on" : "off"}</span>
            </button>
          </span>
        </header>

        <div className="journey-map" inert={!arrived}>
          <Stick onMove={(x, y) => made.current?.move(x * 0.8, y * 0.8)} />
          <label className="chip journey-find">
            <Qalam name="search" size={17} nuqta="var(--mid)" />
            <select value={picked} onChange={(e) => made.current?.visit(+e.target.value) && setPicked(+e.target.value)} aria-label="Find a surah in the city">
              <option value={0}>Find a surah</option>
              {SURAHS.map((s) => <option key={s.id} value={s.id}>{s.id}. {s.name}</option>)}
            </select>
          </label>
          <div className="journey-pad glass">
            <button type="button" className="icon-btn" aria-label="Nearer" title="Nearer" onClick={() => made.current?.nearer(1.35)}>+</button>
            <button type="button" className="icon-btn" aria-label="Farther" title="Farther" onClick={() => made.current?.nearer(1 / 1.35)}>−</button>
            <IconButton icon="chevronLeft" label="Turn left" onClick={() => made.current?.turn(Math.PI / 6)} />
            <IconButton icon="chevronRight" label="Turn right" onClick={() => made.current?.turn(-Math.PI / 6)} />
          </div>
        </div>

        <div className="journey-dock">
          <p className="journey-hint" aria-hidden data-on={(open && !holding && part < LAST) || undefined}><i /> Scroll</p>
          {menu && (
            <nav aria-label="Site" className="journey-menu glass">
              {PLACES.map(([name, href, icon]) => <Link key={href} href={href}><Bead icon={icon} size={38} /> {name}</Link>)}
            </nav>
          )}
          <div className="glass">
            <Link href={last ? inSurahHref(last) : surahHref(1)} className="journey-go">{last ? `Continue at ${SURAHS[+last.split(":")[0] - 1].name}` : "Start reading"}</Link>
            <IconButton icon={menu ? "close" : "more"} label={menu ? "Close the menu" : "More places"} aria-expanded={menu} onClick={() => setMenu(!menu)} />
          </div>
        </div>

        {!open && <Gate share={share} full={full} onOpen={enter} onMotion={() => setFull(true)} />}
      </div>
    </div>
  );
}

/** Words over the film, from one moment of it to another. */
function Words({ from, to, at, children }: { from: number; to: number; at: string; children: ReactNode }) {
  return <section className={`say say-${at}`} data-from={from} data-to={to}>{children}</section>;
}

/** A stick to push, which moves the city for as long as it is held. */
function Stick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const knob = useRef<HTMLSpanElement>(null);
  const push = useRef({ x: 0, y: 0, frame: 0 });
  const run = () => {
    const p = push.current;
    onMove(p.x, p.y);
    p.frame = requestAnimationFrame(run);
  };
  const set = (x: number, y: number) => {
    Object.assign(push.current, { x, y });
    knob.current!.style.transform = `translate(${x * 26}px, ${y * 26}px)`;
  };
  const at = (e: Press) => {
    const box = e.currentTarget.getBoundingClientRect();
    const [x, y] = [((e.clientX - box.left) / box.width) * 2 - 1, ((e.clientY - box.top) / box.height) * 2 - 1];
    const long = Math.max(1, Math.hypot(x, y));
    set(x / long, y / long);
  };
  const stop = () => {
    cancelAnimationFrame(push.current.frame);
    push.current.frame = 0;
    set(0, 0);
  };
  useEffect(() => {
    const p = push.current;
    return () => cancelAnimationFrame(p.frame);
  }, []);
  return (
    <button
      type="button"
      className="journey-stick glass"
      aria-label="Move over the city, with the arrow keys or by pushing"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        at(e);
        if (!push.current.frame) run();
      }}
      onPointerMove={(e) => push.current.frame && at(e)}
      onPointerUp={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        const way = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] }[e.key];
        if (!way) return;
        e.preventDefault();
        onMove(way[0], way[1]);
      }}
    >
      <span ref={knob} />
    </button>
  );
}
