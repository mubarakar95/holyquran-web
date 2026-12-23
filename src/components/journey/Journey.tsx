"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as Press } from "react";
import { Bead, IconButton } from "@/components/glass/kit";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import { useMotion } from "@/components/landing/motion";
import { usePlayer } from "@/components/site/Player";
import { useLastRead } from "@/lib/reading";
import { inSurahHref, surahHref } from "@/lib/search";
import { HOME } from "@/lib/site";
import { SURAHS } from "@/lib/surahs";
import type { Film } from "./film";
import { clamp, CLOUDS, ease, END, STANDS, STATIONS } from "./film/time";
import Gate from "./Gate";
import Hold from "./Hold";
import { ride, type Ride } from "./ride";
import Words, { Letters, Pair } from "./Words";

const PLACES: [string, string, QalamName][] = [
  ["All surahs", HOME, "lines"],
  ["The mushaf", "/mushaf", "mushaf"],
  ["Learn the words", "/learn", "cards"],
  ["Similar verses", "/mushtabihat", "compare"],
  ["Search", "/search", "search"],
];
const LAST = STATIONS.length - 1;
const NOTES = ["Tomorrow, in shaa Allah.", "After the exams.", "When work slows down.", "This weekend, for sure.", "Next Ramadan.", "I knew this page once."];

/** The parts are as wide as each other on the ruler, however long they are. */
const along = (t: number) => {
  const i = Math.max(0, STATIONS.findLastIndex((s) => t >= s.at));
  return (i + clamp((t - STATIONS[i].at) / ((STATIONS[i + 1]?.at ?? END) - STATIONS[i].at))) / STATIONS.length;
};
const moment = (share: number) => {
  const i = Math.min(LAST, Math.floor(share * STATIONS.length));
  return STATIONS[i].at + (share * STATIONS.length - i) * ((STATIONS[i + 1]?.at ?? END) - STATIONS[i].at);
};

interface Props {
  /** 56:77, for the cover of the mushaf. */
  cover: string;
  /** 54:17, which is what the answer rests on. */
  easy: { key: string; arabic: string; en: string; ml: string };
  opening: { name: string; ayahs: string[] }[];
}

/** Why there is such a site, as a film that goes on as you scroll, and ends in a city of surahs. */
export default function Journey({ cover, easy, opening }: Props) {
  const router = useRouter();
  const [full, setFull] = useMotion();
  const pane = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLElement>(null);
  const ring = useRef<HTMLButtonElement>(null);
  const made = useRef<Film | null>(null);
  const going = useRef<Ride | null>(null);
  const calm = useRef(!full);
  const lit = useRef(0);
  const [share, setShare] = useState(0);
  const [flat, setFlat] = useState(false);
  const [open, setOpen] = useState(false);
  const [gate, setGate] = useState(true);
  const [part, setPart] = useState(0);
  const [arrived, setArrived] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [picked, setPicked] = useState(0);
  const [menu, setMenu] = useState(false);
  const last = useLastRead();
  const { current, playing, toggle } = usePlayer();

  // The film: made once, and then drawn from where the ride has come to.
  useEffect(() => {
    let [gone, frame, before, slow, clock, shown, stand, fade] = [false, 0, 0, 0, 0, -1, -1, 0];
    let was = { part: -1, arrived: false, waiting: false };
    const view = pane.current!;
    const words = [...view.querySelectorAll<HTMLElement>("[data-from]")].map((el) => ({ el, from: +el.dataset.from!, to: +el.dataset.to!, at: -1 }));
    const veil = view.querySelector<HTMLElement>(".journey-veil")!;
    const slider = ruler.current!.querySelector("input")!;
    const trip = (going.current = ride(view));
    const go = (time: number) => {
      frame = requestAnimationFrame(go);
      const film = made.current;
      if (!film || document.hidden || !view.clientHeight) return;
      const past = Math.min(0.1, (time - before) / 1000);
      before = time;
      const still = (film.calm = calm.current);
      if (trip.open && film.way < 1) {
        // The mist clears, and what is behind it goes white.
        film.way = Math.min(1, film.way + past / (still ? 0.7 : 1.25));
        if (film.way === 1) {
          trip.travel(1.2, 4.2);
          setGate(false);
        }
      } else if (trip.open) trip.step(past, still);
      const t = trip.now;
      let [scene, hidden] = [t, trip.veil];
      if (still) {
        // A calm film has one picture for each stand, and changes them by itself, for it never to rest half way.
        const next = STANDS.reduce((best, s, k) => (Math.abs(s - t) < Math.abs(STANDS[best] - t) ? k : best), 0);
        fade = clamp(fade + (next === stand ? -past * 3.2 : past * 5));
        if (fade === 1 || trip.veil === 1 || stand < 0) stand = next;
        scene = STANDS[stand];
        hidden = Math.max(hidden, fade);
      } else {
        stand = -1;
        hidden = Math.max(hidden, ease(CLOUDS - 0.06, CLOUDS, t) * (1 - ease(CLOUDS + 0.04, CLOUDS + 0.55, t)));
      }
      veil.style.opacity = hidden.toFixed(3);
      clock += past * (still ? 0.3 : 1);
      if (trip.open && !still) {
        // Fewer dots for a machine that cannot keep up. A window that is only kept waiting is left alone.
        slow = past > 0.021 && past < 0.07 ? slow + 1 : Math.max(0, slow - 0.5);
        if (slow > 45) slow = film.lighter() ? 0 : -1e9;
      }
      film.draw(scene, trip.share, clock, past);
      for (const w of words) {
        // The last ones make room as you go in closer.
        const at = !trip.open || film.way < 1 || (w.to >= END && film.city.view.near > 1.2) ? 0 : ease(w.from, w.from + 0.26, t) * (w.to >= END ? 1 : 1 - ease(w.to - 0.22, w.to, t));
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
        ruler.current!.style.setProperty("--t", along(t).toFixed(4));
        if (document.activeElement !== slider) slider.value = `${Math.round(along(t) * 1000)}`;
      }
      const now = { part: Math.max(0, STATIONS.findLastIndex((s) => t >= s.at - 0.02)), arrived: t > END - 0.5, waiting: trip.open && trip.waiting };
      if (now.part !== was.part) setPart(now.part);
      if (now.waiting !== was.waiting) setWaiting(now.waiting);
      if (now.arrived !== was.arrived) {
        setArrived(now.arrived);
        if (!now.arrived) {
          film.city.leave();
          setPicked(0);
        }
      }
      was = now;
      if (lit.current && now.arrived) {
        const tower = film.city.towers.find((s) => s.id === lit.current);
        if (tower) {
          const [x, y] = film.city.over(tower);
          label.current!.style.transform = `translate(${clamp(x, 130, view.clientWidth - 130)}px, ${clamp(y, 150, view.clientHeight - 170)}px)`;
        }
      }
    };
    const family = getComputedStyle(view.querySelector(".arabic")!).fontFamily;
    import("./film")
      .then(({ film }) => film(canvas.current!, { family, cover, opening, notes: NOTES }, (n) => !gone && setShare(n)))
      .then((film) => {
        if (gone) return film.dispose();
        made.current = film;
        frame = requestAnimationFrame(go);
      })
      // Where there is no WebGL 2, the words are all there is, on a page like any other.
      .catch(() => {
        if (gone) return;
        trip.dispose();
        for (const w of words) w.el.inert = false;
        setFlat(true);
        setOpen(true);
        setGate(false);
      });
    const sized = new ResizeObserver(() => made.current?.size(view.clientWidth, view.clientHeight));
    sized.observe(view);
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
  }, [cover, opening]);

  useEffect(() => {
    calm.current = !full;
  }, [full]);
  useEffect(() => {
    lit.current = picked;
    made.current?.city.light(picked);
  }, [picked]);

  const enter = useCallback(() => {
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
  const surah = SURAHS[(picked || 1) - 1];

  return (
    <div className="journey" data-open={open || undefined} data-motion={full ? "full" : "calm"} data-part={part} data-arrived={arrived || undefined} data-flat={flat || undefined}>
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
            const scale = 92 / window.innerHeight / (made.current?.city.view.near ?? 1);
            // A finger that goes up or down moves the journey, so across it turns the city round.
            if (e.pointerType === "mouse") made.current?.city.move(-dx * scale, -dy * scale * 1.35);
            else made.current?.city.turn(-dx * 0.006);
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
          // A finger that lifts has left as well, and what it touched should stay.
          onPointerLeave={(e) => e.pointerType === "mouse" && !drag.current && setPicked(0)}
        />
        <div className="journey-shade" aria-hidden />
        <div className="journey-veil" aria-hidden style={{ opacity: 0 }} />

        <main className="journey-words">
          <Words from={0.04} to={0.98} at="middle"><Pair first="You" then="meant" /></Words>
          <Words from={1.16} to={2.3} at="high-left"><Pair first="to" then="finish" /></Words>
          <Words from={1.42} to={2.3} at="low-right"><Pair first="the" then="Quran" /></Words>
          <Words from={3} to={3.86} at="high-middle"><h2 className="great"><Letters text="All of it." /></h2></Words>

          <Words from={4.44} to={4.92} at="left" pale><h2 className="great"><Letters text="But" /></h2></Words>
          <Words from={4.96} to={5.52} at="middle" pale><Pair first="the days" then="fill up." /></Words>

          <Words from={7.72} to={8.72} at="high-left" pale><Pair first="and what" then="you learned" /></Words>
          <Words from={8.78} to={9.4} at="middle" pale><Pair first="slips" then="away." /></Words>
          <Words from={9.46} to={10.12} at="high-left" pale><Pair first="and that is" then="why" /></Words>
          <Words from={9.62} to={10.12} at="low-right" pale><Pair first="we made" then="this." /></Words>

          <Words from={11.62} to={12.5} at="middle"><h2 className="great" data-long=""><Letters text="Introducing" /></h2></Words>
          <Words from={12.56} to={13.62} at="middle">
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
          <Words from={13.68} to={14.52} at="middle">
            <h2 className="steps">
              {["Read it.", "Hear it.", "Keep it."].map((line, i) => <span key={line} className="great"><Letters text={line} at={i * 8} of={24} /></span>)}
            </h2>
          </Words>
          <Words from={14.6} to={15.4} at="high-left"><Pair first="come" then="back," /></Words>
          <Words from={14.78} to={15.4} at="low-right"><Pair first="and it" then="stays." /></Words>
          <Words from={15.75} to={END} at="city">
            <h2>A city <span>of 114 surahs</span></h2>
            <p>Each tower is a surah, as tall as its ayahs. <span className="by-mouse">Drag to look around, and press one to read it.</span><span className="by-touch">Swipe across to turn it, and touch a tower to meet it.</span></p>
          </Words>
        </main>
        <Hold ref={ring} on={waiting} onDown={hold} />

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
          <nav ref={ruler} aria-label="The journey" className="journey-ruler glass">
            <span aria-hidden>
              {Array.from({ length: 41 }, (_, i) => <i key={i} style={{ "--at": i / 40 } as CSSProperties} data-long={i % 8 ? undefined : ""} />)}
              {STATIONS.map((s, i) => <b key={s.name} style={{ "--at": (i + 0.5) / STATIONS.length } as CSSProperties} data-on={(open && i === part) || undefined}>{s.name}</b>)}
              <em />
            </span>
            <input type="range" min={0} max={1000} defaultValue={0} aria-label="Go to a part of the journey" aria-valuetext={STATIONS[part].name} onChange={(e) => going.current?.seek(moment(+e.target.value / 1000))} />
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
          <Stick onMove={(x, y) => made.current?.city.move(x * 0.8, y * 0.8)} />
          <label className="chip journey-find">
            <Qalam name="search" size={17} nuqta="var(--mid)" />
            <select value={picked} onChange={(e) => made.current?.city.visit(+e.target.value) && setPicked(+e.target.value)} aria-label="Find a surah in the city">
              <option value={0}>Find a surah</option>
              {SURAHS.map((s) => <option key={s.id} value={s.id}>{s.id}. {s.name}</option>)}
            </select>
          </label>
          <div className="journey-pad glass">
            <button type="button" className="icon-btn" aria-label="Nearer" title="Nearer" onClick={() => made.current?.city.nearer(1.35)}>+</button>
            <button type="button" className="icon-btn" aria-label="Farther" title="Farther" onClick={() => made.current?.city.nearer(1 / 1.35)}>−</button>
            <IconButton icon="chevronLeft" label="Turn left" onClick={() => made.current?.city.turn(Math.PI / 6)} />
            <IconButton icon="chevronRight" label="Turn right" onClick={() => made.current?.city.turn(-Math.PI / 6)} />
          </div>
        </div>

        <div className="journey-dock">
          <p className="journey-hint" aria-hidden data-on={(open && !gate && !waiting && part < LAST) || undefined}><i /> Scroll</p>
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

        {gate && <Gate share={share} full={full} onOpen={enter} onMotion={setFull} onWipe={(...at) => made.current?.wipe(...at)} />}
      </div>
    </div>
  );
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
