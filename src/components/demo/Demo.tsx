"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Bead, Segments } from "@/components/glass/kit";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import Logo from "@/components/site/Logo";
import { auraStyle, type Theme } from "@/lib/aura";
import { HOME } from "@/lib/site";
import { THEMES, wearTheme } from "@/lib/theme";
import { RECITERS } from "@/lib/types";

/** The places of the tour. `shot` is its picture in public/landing/screens, for where the live phone has no room. */
const STOPS: { icon: QalamName; name: string; note: string; href: string; within: RegExp; shot?: string }[] = [
  { icon: "ornament", name: "Surahs", note: "Where you left off, and all 114", href: HOME, within: /^\/home/ },
  { icon: "play", name: "Read and listen", note: "Ayah by ayah, with its meaning", href: "/surah/54#54:17", within: /^\/surah/, shot: "read" },
  { icon: "mushaf", name: "The mushaf", note: "The printed page, line for line", href: "/page/604", within: /^\/(page|mushaf)/, shot: "mushaf" },
  { icon: "cards", name: "Learn the words", note: "Flash cards and quizzes", href: "/learn", within: /^\/learn/, shot: "learn" },
  { icon: "compare", name: "Similar verses", note: "Practice in telling them apart", href: "/mushtabihat", within: /^\/mushtabihat/, shot: "pairs" },
  { icon: "search", name: "Search", note: "Arabic, English and Malayalam", href: "/search?q=mercy", within: /^\/search/ },
];
const FACTS = (pairs: number): [string, string][] => [
  ["604", "mushaf pages, drawn as text and not as pictures"],
  [`${RECITERS.length}`, "reciters, with repeat and speed"],
  [`${pairs}`, "pairs of ayahs that are easily mixed up"],
  ["3", "themes, on every screen"],
];
const MADE = ["Next.js", "React", "TypeScript", "Tailwind CSS", "three.js", "Supabase"];
const NAMES: Record<Theme, string> = { light: "Light", creme: "Creme", dark: "Dark" };

/** What a phone does that a frame does not: it keeps clear of the status bar, and shows no scrollbars. */
const AS_PHONE = `
  .site-bar { height: 104px !important; padding-top: 44px !important; }
  .site[data-whole] > .desk { padding-top: 52px !important; }
  * { scrollbar-width: none !important; }
  *::-webkit-scrollbar { display: none !important; }
`;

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

/** The site on a phone, live, for someone who is being shown it. */
export default function Demo({ pairs }: { pairs: number }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const room = useSyncExternalStore(watchRoom, () => window.matchMedia(ROOM).matches, () => false);
  const theme = useSyncExternalStore(watchTheme, worn, () => "light" as Theme);
  const [path, setPath] = useState("");
  const [ready, setReady] = useState(false);

  // It is laid out as wide as a phone is, and then made to fit.
  useEffect(() => {
    const box = frame.current?.parentElement;
    if (!box) return;
    const fit = new ResizeObserver(() => box.style.setProperty("--s", `${box.clientWidth / 390}`));
    fit.observe(box);
    return () => fit.disconnect();
  }, [room]);

  // The page in the phone goes from place to place by itself, and says nothing of it.
  useEffect(() => {
    if (!room) return;
    const look = setInterval(() => {
      const at = frame.current?.contentWindow?.location;
      if (at && at.protocol !== "about:") setPath(at.pathname + at.search + at.hash);
    }, 400);
    return () => clearInterval(look);
  }, [room]);

  const go = (href: string) => {
    const page = frame.current?.contentWindow;
    if (!page) return;
    // An address that differs only after its # would not be loaded again.
    if (page.location.pathname === href.split(/[?#]/)[0]) {
      page.location.replace(href);
      page.location.reload();
    } else page.location.replace(href);
    setReady(false);
  };
  const wear = (next: Theme) => {
    wearTheme(next);
    const page = frame.current?.contentWindow;
    if (!page) return;
    // It reads its theme as it opens.
    setReady(false);
    page.location.reload();
  };
  const loaded = () => {
    const page = frame.current?.contentDocument;
    if (!page?.head) return;
    const style = page.createElement("style");
    style.textContent = AS_PHONE;
    page.head.append(style);
    setReady(true);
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
          <h1>The mobile UI, live.</h1>
          <p>{room ? "This is not a video. The phone runs the real site, so tap it, scroll it and press play." : "These are the real screens. Press one to open it here on your phone."}</p>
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
                <iframe ref={frame} src={STOPS[0].href} title="HolyQuran on a phone" onLoad={loaded} data-ready={ready || undefined} />
                <span aria-hidden className="phone-top"><b>9:41</b><i /><em /></span>
              </div>
            </div>
          </div>
        ) : (
          <ul className="demo-shots" aria-label="Screens">
            {STOPS.filter((s) => s.shot).map((s) => (
              <li key={s.href}>
                <Link href={s.href} className="phone" aria-label={`Open ${s.name}`}>
                  <span className="phone-glass">
                    <span className="phone-screen" data-on>
                      {THEMES.map((t) => <Image key={t} src={`/landing/screens/${s.shot}-${t}.webp`} alt="" fill sizes="280px" className={`in-${t}`} />)}
                    </span>
                    <span aria-hidden className="phone-top"><b>9:41</b><i /><em /></span>
                  </span>
                </Link>
                <b>{s.name}</b>
                <small>{s.note}</small>
              </li>
            ))}
          </ul>
        )}

        {room && (
          <nav aria-label="On the phone" className="demo-tour">
            {STOPS.map((s) => (
              <button key={s.href} type="button" className="glass" aria-pressed={s.within.test(path)} onClick={() => go(s.href)}>
                <Bead icon={s.icon} size={42} />
                <span><b>{s.name}</b><small>{s.note}</small></span>
              </button>
            ))}
            {path && <a href={path} target="_blank" rel="noopener" className="demo-own"><Qalam name="link" size={18} /> Open this screen in its own tab</a>}
          </nav>
        )}
      </main>
    </div>
  );
}
