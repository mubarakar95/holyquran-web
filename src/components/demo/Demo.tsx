"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Bead, Segments } from "@/components/glass/kit";
import type { QalamName } from "@/components/glass/Qalam";
import Logo from "@/components/site/Logo";
import { auraStyle, type Theme } from "@/lib/aura";
import { HOME } from "@/lib/site";
import { THEMES, wearTheme } from "@/lib/theme";

/** The app itself, built for the browser by its tool/build_web_demo.sh. */
const APP = "/app/index.html";

/** The places of the tour. `shot` is its picture in public/landing/app, for where the live phone has no room. */
const STOPS: { icon: QalamName; name: string; note: string; screen: string; shot?: true }[] = [
  { icon: "ornament", name: "Hifz home", note: "What to learn and review today", screen: "hifz", shot: true },
  { icon: "check", name: "Your plan", note: "Lessons a day, and when you finish", screen: "plan", shot: true },
  { icon: "play", name: "Read and listen", note: "Ayah by ayah, word by word", screen: "words", shot: true },
  { icon: "mushaf", name: "The mushaf", note: "The printed page, line for line", screen: "mushaf", shot: true },
  { icon: "cards", name: "Learning path", note: "From the first lesson to the last", screen: "path", shot: true },
  { icon: "compare", name: "Similar ayahs", note: "Practice in telling them apart", screen: "pairs" },
];
const FACTS = (pairs: number): [string, string][] => [
  ["604", "mushaf pages, drawn as shapes and not as pictures"],
  ["25", "languages for the meaning"],
  ["10", "reciters, with repeat and speed"],
  [`${pairs}`, "pairs of ayahs that are easily mixed up"],
];
const MADE = ["Flutter", "Dart", "Riverpod", "GLSL shaders", "ONNX Runtime", "Supabase"];
const NAMES: Record<Theme, string> = { light: "Light", creme: "Creme", dark: "Dark" };

const ROOM = "(min-width: 768px) and (min-height: 560px)";
const watchRoom = (tell: () => void) => {
  const query = window.matchMedia(ROOM);
  query.addEventListener("change", tell);
  return () => query.removeEventListener("change", tell);
};
const watchTheme = (tell: () => void) => {
  const seen = new MutationObserver(tell);
  seen.observe(document.documentElement, { attributeFilter: ["class"] });
  return () => seen.disconnect();
};
const worn = (): Theme => THEMES.find((t) => document.documentElement.classList.contains(t)) ?? "light";

/** The app on a phone, live, for someone who is being shown it. */
export default function Demo({ pairs }: { pairs: number }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const room = useSyncExternalStore(watchRoom, () => window.matchMedia(ROOM).matches, () => false);
  const theme = useSyncExternalStore(watchTheme, worn, () => "light" as Theme);
  const [screen, setScreen] = useState(STOPS[0].screen);
  const [ready, setReady] = useState(false);

  // It is laid out as wide as a phone is, and then made to fit.
  useEffect(() => {
    const box = frame.current?.parentElement;
    if (!box) return;
    const fit = new ResizeObserver(() => box.style.setProperty("--s", `${box.clientWidth / 390}`));
    fit.observe(box);
    return () => fit.disconnect();
  }, [room]);

  const tell = (order: { screen?: string; theme?: Theme }) => frame.current?.contentWindow?.postMessage(order, location.origin);

  // The app says when it has started. It is shown once it has the theme of this page.
  useEffect(() => {
    let shown: ReturnType<typeof setTimeout>;
    const hear = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow || e.data?.app !== "ready") return;
      tell({ theme: worn(), screen: STOPS[0].screen });
      setScreen(STOPS[0].screen);
      shown = setTimeout(() => setReady(true), 700);
    };
    window.addEventListener("message", hear);
    return () => {
      clearTimeout(shown);
      window.removeEventListener("message", hear);
    };
  }, []);

  const go = (next: string) => {
    tell({ screen: next });
    setScreen(next);
  };
  const wear = (next: Theme) => {
    wearTheme(next);
    tell({ theme: next });
  };

  return (
    <div className="demo" style={auraStyle("clay")}>
      <div className="demo-far" aria-hidden>
        <Image src="/landing/garden-day.webp" alt="" fill sizes="(max-aspect-ratio: 16/9) 178vh, 100vw" className="by-day" />
        <Image src="/landing/garden-night.webp" alt="" fill sizes="(max-aspect-ratio: 16/9) 178vh, 100vw" className="by-night" />
      </div>
      <header className="demo-bar glass">
        <Link href="/" className="wordmark"><Logo /></Link>
        <Segments label="Theme" value={theme} onChange={wear} options={THEMES.map((value) => ({ value, label: NAMES[value] }))} />
      </header>

      <main className="demo-in">
        <section className="demo-words glass">
          <h1>The app, live.</h1>
          <p>{room ? "This is not a video. The phone runs the real HolyQuran app, so tap it, scroll it and press play. In the mushaf, press Recite and it checks your own recitation word by word." : "These are the real screens. Press one to open the app here on your phone."}</p>
          <ul className="demo-facts">
            {FACTS(pairs).map(([n, says]) => <li key={says}><b>{n}</b> <span>{says}</span></li>)}
          </ul>
          <ul className="demo-made" aria-label="Made with">
            {MADE.map((name) => <li key={name}>{name}</li>)}
          </ul>
          <Link href={HOME} className="lit-btn springy"><span>Open the full site</span><Bead icon="arrowRight" /></Link>
        </section>

        {room ? (
          <div className="demo-phone">
            <div className="phone">
              <div className="phone-glass">
                {!ready && <span className="demo-wait" role="status">Starting the app</span>}
                <iframe ref={frame} src={APP} title="The HolyQuran app on a phone" allow="autoplay; microphone" data-ready={ready || undefined} />
                <span aria-hidden className="phone-top"><b>9:41</b><i /><em /></span>
              </div>
            </div>
          </div>
        ) : (
          <ul className="demo-shots" aria-label="Screens">
            {STOPS.filter((s) => s.shot).map((s) => (
              <li key={s.screen}>
                <a href={`${APP}?screen=${s.screen}&theme=${theme}`} className="phone" aria-label={`Open ${s.name}`}>
                  <span className="phone-glass">
                    <span className="phone-screen" data-on>
                      {THEMES.map((t) => <Image key={t} src={`/landing/app/${s.screen}-${t}.webp`} alt="" fill sizes="280px" className={`in-${t}`} />)}
                    </span>
                    <span aria-hidden className="phone-top"><b>9:41</b><i /><em /></span>
                  </span>
                </a>
                <b>{s.name}</b>
                <small>{s.note}</small>
              </li>
            ))}
          </ul>
        )}

        {room && (
          <nav aria-label="On the phone" className="demo-tour">
            {STOPS.map((s) => (
              <button key={s.screen} type="button" className="glass" aria-pressed={s.screen === screen} onClick={() => go(s.screen)}>
                <Bead icon={s.icon} size={42} />
                <span><b>{s.name}</b><small>{s.note}</small></span>
              </button>
            ))}
          </nav>
        )}
      </main>
    </div>
  );
}
