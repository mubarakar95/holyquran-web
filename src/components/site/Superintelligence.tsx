"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import AuraCard from "@/components/glass/AuraCard";
import DotNumber from "@/components/glass/DotNumber";
import Qalam from "@/components/glass/Qalam";
import { Bead, IconButton, LitButton, Spinner, SwitchRow, TINTS } from "@/components/glass/kit";
import { dueOf, mixedUp, useHifz, weakest, type Taken } from "@/lib/hifz";
import { loadMushtabihat, type MushtabihatPair } from "@/lib/mushtabihat";
import { useLastRead } from "@/lib/reading";
import type { Passage, Reason, Word } from "@/lib/recite";
import { inSurahHref } from "@/lib/search";
import { SKILLS } from "@/lib/slips";
import { SURAHS } from "@/lib/surahs";
import { closeTake, findPlace, loudness, offerTake, setSounds, useSounds, useTake } from "@/lib/take";
import { loadTexts } from "@/lib/texts";
import { toArabicDigits } from "@/lib/types";
import { usePlayer } from "./Player";

const WHY: Partial<Record<Reason, string>> = {
  denied: "Allow the microphone for this site, then try again.",
  microphone: "No microphone could be used.",
  unsupported: "This browser cannot do it. Try a newer one.",
  load: "It could not be loaded. Are you online?",
};
/** Where one who has recited nothing yet may begin. */
const FIRST: Passage[] = [{ surah: 1, from: 1, to: 7 }, { surah: 112, from: 1, to: 4 }, { surah: 67, from: 1, to: 5 }];
/** How many ayahs are recited at once from a place that was found or last read. */
const ON = 9;
const from = (key: string): Passage => {
  const [surah, ayah] = key.split(":").map(Number);
  return { surah, from: ayah, to: Math.min(SURAHS[surah - 1].ayahs, ayah + ON) };
};
const nameOf = ({ surah, from, to }: Passage) => `${SURAHS[surah - 1].name} ${surah}:${from}${to > from ? ` to ${to}` : ""}`;
const daysAgo = (n: number) => (n < 1 ? "today" : n === 1 ? "yesterday" : `${n} days ago`);

/** What the site has learned of how a reader recites, and what it can do with it. */
export default function Superintelligence() {
  const [passage, setPassage] = useState<Passage | null>(null);
  const { close } = usePlayer();
  const begin = (p: Passage) => {
    close();
    setPassage(p);
    offerTake(p);
  };
  return passage ? <Session key={nameOf(passage)} passage={passage} onAgain={() => begin(passage)} onLeave={() => setPassage(null)} /> : <Overview onBegin={begin} />;
}

function Overview({ onBegin }: { onBegin: (p: Passage) => void }) {
  const hifz = useHifz();
  const last = useLastRead();
  const sounds = useSounds();
  const due = dueOf(hifz);
  const weak = weakest(hifz);
  const begun = hifz.takes.length > 0;
  const rows = due.length ? due : [...(last ? [from(last)] : []), ...FIRST].filter((p, i, all) => all.findIndex((q) => q.surah === p.surah) === i).slice(0, 3);
  const skill = weak && SKILLS.find((s) => s.id === weak[0])!;

  return (
    <>
      <header className="stage-head">
        <div className="min-w-0">
          <h1 className="stage-title">Superintelligence</h1>
          <p className="mt-1.5 text-[15px]">It listens, learns where you slip, and plans what comes next. All on your own device.</p>
        </div>
      </header>
      <div className="main-scroll fills ai">
        <Find onBegin={onBegin} />

        <section className="card ai-today">
          <h2 className="section-title">{due.length ? "Recite today" : begun ? "Nothing is due today" : "Begin with one of these"}</h2>
          <p className="ai-note">{due.length ? "Chosen from your slips, and from how long ago you recited each ayah." : begun ? "What you slip on comes back tomorrow, and what is clear comes back later each time." : "Each recitation teaches it what to bring back to you, and when."}</p>
          <ul>
            {rows.map((p) => {
              const was = "slips" in p ? (p as (typeof due)[number]) : null;
              return (
                <li key={nameOf(p)}>
                  <button type="button" onClick={() => onBegin(p)}>
                    <span className="min-w-0 flex-1"><b>{nameOf(p)}</b><small>{was ? `${was.slips ? `${was.slips} ${was.slips === 1 ? "slip" : "slips"}, ` : ""}recited ${daysAgo(was.ago)}` : last && p.surah === +last.split(":")[0] ? "Where you were reading" : SURAHS[p.surah - 1].meaning}</small></span>
                    <span lang="ar" className="arabic">{SURAHS[p.surah - 1].arabic}</span>
                    <Bead icon="mic" size={40} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="card ai-skills">
          <h2 className="section-title">{skill ? `Work on ${skill.name.toLowerCase()} next` : "What it listens for"}</h2>
          <p className="ai-note">{skill && weak ? `${weak[1].slips} slips in ${weak[1].heard.toLocaleString("en")} words that have it. The last ones:` : "In every word that you recite, as far as it can hear."}</p>
          {weak && weak[0] !== "words" && <p className="ai-words" lang="ar" dir="rtl">{weak[1].words.map((w) => { const [at, text] = w.split(" "); return <Link key={w} href={inSurahHref(at.split(":").slice(0, 2).join(":"))} prefetch={false} className="arabic" title={at}>{text}</Link>; })}</p>}
          <ul>
            {SKILLS.map((s) => {
              const seen = hifz.skills[s.id];
              const clear = seen?.heard ? 1 - seen.slips / seen.heard : 0;
              return (
                <li key={s.id} data-weak={s.id === skill?.id || undefined} title={s.about}>
                  <span lang="ar" dir="rtl" className="arabic">{s.arabic}</span>
                  <b>{s.name}</b>
                  {seen ? <small>{Math.round(clear * 100)}% of {seen.heard.toLocaleString("en")} clear</small> : <small>{s.about}</small>}
                  {seen && <i style={{ "--share": clear } as CSSProperties} />}
                </li>
              );
            })}
          </ul>
        </section>

        {begun ? <Progress takes={hifz.takes} /> : (
          <section className="card ai-more">
            <h2 className="section-title">How far to trust it</h2>
            <p className="ai-note">It can miss a slip, and now and then it marks a word that was right. It does not explain the Quran or give rulings. Keep reciting to a teacher.</p>
          </section>
        )}
        <Similar keys={mixedUp(hifz)} />
        <section className="card ai-set">
          <SwitchRow icon="spark" tint={TINTS.plum} label="Check letters and tajweed" note={sounds ? "Letters, vowels, madd, ghunna, qalqalah" : "Only the words are checked"} checked={sounds} onChange={() => setSounds(!sounds)} />
        </section>
      </div>
    </>
  );
}

type Finding = { step: "idle" | "loading" | "listening"; share: number; at: Word | null; failed?: string };
const IDLE: Finding = { step: "idle", share: 0, at: null };
/** How long it goes on without knowing the place, in milliseconds. */
const PATIENCE = 25000;

/** Recite from anywhere, and it says where that is. */
function Find({ onBegin }: { onBegin: (p: Passage) => void }) {
  const { close } = usePlayer();
  const [now, setNow] = useState<Finding>(IDLE);
  const [found, setFound] = useState<{ key: string; text: string } | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const ring = useRef<HTMLButtonElement>(null);
  const end = () => {
    stop.current?.();
    stop.current = null;
  };
  useEffect(() => end, []);
  useEffect(() => loudness.hear((level) => ring.current?.style.setProperty("--level", level.toFixed(2))), []);
  useEffect(() => {
    if (now.step !== "listening") return;
    const late = setTimeout(() => {
      end();
      setNow({ ...IDLE, failed: "It could not tell where that is. Recite a few words more, close to the microphone." });
    }, PATIENCE);
    return () => clearTimeout(late);
  }, [now.step]);

  const start = () => {
    close();
    end();
    setFound(null);
    setNow({ ...IDLE, step: "loading" });
    stop.current = findPlace(({ loading, listening, at, sure, failed }) => {
      if (failed) {
        stop.current = null;
        setNow({ ...IDLE, failed: WHY[failed] ?? "It stopped. Please try again." });
      } else if (loading !== undefined) setNow((n) => (n.step === "loading" ? { ...n, share: loading } : n));
      else if (listening) setNow((n) => ({ ...n, step: "listening" }));
      else if (at) {
        setNow((n) => ({ ...n, at }));
        if (!sure) return;
        end();
        const key = `${at.surah}:${at.ayah}`;
        loadTexts("ar").then((all) => all[at.surah - 1][at.ayah - 1], () => "").then((text) => {
          setFound({ key, text });
          setNow(IDLE);
        });
      }
    });
  };
  const live = now.step === "listening";
  const title = now.step === "loading" ? "Getting ready" : live ? "Recite now" : found ? `${SURAHS[+found.key.split(":")[0] - 1].name} ${found.key}` : "Recite any ayah";
  const note = now.step === "loading"
    ? now.share > 0 && now.share < 1 ? `Fetching the AI, ${Math.round(now.share * 100)}%. Only the first time.` : "It takes a moment."
    : live ? (now.at ? `It sounds like ${SURAHS[now.at.surah - 1].name}…` : "A few words are enough.")
    : now.failed ?? (found ? "" : "It finds the place among 6,236, from a few words of your voice.");

  return (
    <AuraCard aura="clay" core={{ inset: 34 }} className="ai-find">
      <div className="ai-find-in" data-found={!!found || undefined}>
        {found && <p lang="ar" dir="rtl" className="arabic ai-ayah" data-long={found.text.length > 130 || undefined}>{found.text}</p>}
        <button ref={ring} type="button" className="ai-ring" data-live={live || undefined} aria-label={now.step === "idle" ? "Find an ayah by reciting it" : "Stop"} onClick={() => (now.step === "idle" ? start() : (end(), setNow(IDLE)))}>
          {Array.from({ length: 12 }, (_, i) => <i key={i} style={{ "--i": i, "--k": 1 - Math.abs(i - 5.5) / 7 } as CSSProperties} />)}
          <span>{now.step === "loading" ? <Spinner label="Getting ready" /> : <Qalam name={live ? "stop" : "mic"} size={found ? 26 : 40} nuqta="var(--glow)" />}</span>
        </button>
        <div role="status">
          <h2>{title}</h2>
          {note && <p>{note}</p>}
        </div>
        {found && (
          <div className="ai-go">
            <LitButton icon="mic" onClick={() => onBegin(from(found.key))}>Recite on from here</LitButton>
            <Link href={inSurahHref(found.key)} prefetch={false}>Open it</Link>
          </div>
        )}
      </div>
    </AuraCard>
  );
}

/** How much of each recitation was clear, the last on the right. */
function Progress({ takes }: { takes: Taken[] }) {
  const last = takes.slice(-14);
  const share = (t: Taken) => t.clean / Math.max(1, t.words);
  const [words, clean] = last.reduce(([w, c], t) => [w + t.words, c + t.clean], [0, 0]);
  return (
    <section className="card ai-more">
      <div className="ai-figure">
        <DotNumber text={`${Math.round((clean / Math.max(1, words)) * 100)}`} height={46} />
        <p><b>% of words clear</b><small>in your last {last.length === 1 ? "recitation" : `${last.length} recitations`}</small></p>
      </div>
      <ol aria-label="Each recitation" className="ai-bars">
        {last.map((t, i) => <li key={i} title={`${nameOf(t)}: ${t.clean} of ${t.words} words clear, ${t.day}`}><i style={{ height: `${Math.max(6, share(t) ** 2 * 100)}%` }} /></li>)}
      </ol>
    </section>
  );
}

/** Ayahs that are nearly the same as those whose words were mixed up. */
function Similar({ keys }: { keys: string[] }) {
  const [pairs, setPairs] = useState<MushtabihatPair[]>([]);
  const any = keys.length > 0;
  useEffect(() => {
    if (any) loadMushtabihat().then(setPairs, () => {});
  }, [any]);
  const like = keys.flatMap((key) => pairs.filter((p) => p.ayah1 === key || p.ayah2 === key).slice(0, 1).map((p) => ({ key, other: p.ayah1 === key ? p.ayah2 : p.ayah1 }))).slice(0, 3);
  if (!like.length) return null;
  const name = (key: string) => `${SURAHS[+key.split(":")[0] - 1].name} ${key}`;
  return (
    <section className="card ai-like">
      <h2 className="section-title">Easily confused</h2>
      <p className="ai-note">You slipped on these, and there is an ayah much like each.</p>
      <ul>{like.map(({ key, other }) => <li key={key}><Link href={inSurahHref(key)} prefetch={false}>{name(key)}</Link><Qalam name="compare" size={18} /><Link href={inSurahHref(other)} prefetch={false}>{name(other)}</Link></li>)}</ul>
    </section>
  );
}

/** A passage that is recited here. The bar under it is the one of every page. */
function Session({ passage, onAgain, onLeave }: { passage: Passage; onAgain: () => void; onLeave: () => void }) {
  const { surah } = passage;
  const take = useTake();
  const [texts, setTexts] = useState<string[] | null>(null);
  useEffect(() => {
    let gone = false;
    loadTexts("ar").then((all) => gone || setTexts(all[surah - 1].slice(passage.from - 1, passage.to)), () => gone || setTexts([]));
    return () => {
      gone = true;
    };
  }, [surah, passage]);
  useEffect(() => closeTake, []);

  return (
    <>
      <header className="stage-head">
        <IconButton icon="arrowLeft" label="Back" onClick={onLeave} />
        <div className="min-w-0">
          <h1 className="stage-title">{SURAHS[surah - 1].name}</h1>
          <p className="mt-1.5 text-[15px] tabular-nums">{surah}:{passage.from}{passage.to > passage.from && ` to ${passage.to}`}</p>
        </div>
        <div className="stage-actions">{!take && <LitButton icon="mic" onClick={onAgain}>Recite</LitButton>}</div>
        <p lang="ar" className="arabic stage-arabic">{SURAHS[surah - 1].arabic}</p>
      </header>
      <div className="main-scroll ai-session">
        {texts === null ? <p className="flex justify-center py-16"><Spinner label="Loading the ayahs" /></p> : texts.length === 0 ? <p className="py-16 text-center">The text could not be loaded. Are you online?</p> : (
          <div className="card">
            {texts.map((text, i) => (
              <p key={i} data-ayah={`${surah}:${passage.from + i}`} className="arabic" dir="rtl">
                <span lang="ar"><span data-copy>{text}</span> <span className="ayah-end">{`\u06dd${toArabicDigits(passage.from + i)}`}</span></span>
              </p>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
