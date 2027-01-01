"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Burst from "@/components/glass/Burst";
import DotNumber from "@/components/glass/DotNumber";
import Qalam from "@/components/glass/Qalam";
import { IconButton, LitButton, Spinner } from "@/components/glass/kit";
import { usePlayer } from "@/components/site/Player";
import { auraStyle } from "@/lib/aura";
import { heldNow, PASS, record, trackOf, useLessons, type Held, type Track } from "@/lib/lessons";
import { lessonHref, nameOf, type Lesson } from "@/lib/path";
import { wordsIn } from "@/lib/meanings";
import { bare, questionsOf, scoreOf, type LessonAyah, type Meant, type Question } from "@/lib/questions";
import { canRecite } from "@/lib/recite";
import { SURAHS } from "@/lib/surahs";
import { closeTake } from "@/lib/take";
import { TONGUES, useTongue, wordsOf } from "@/lib/tongue";
import Listen from "./Listen";
import { LOOKS } from "./looks";
import ReciteStep, { type Recited } from "./ReciteStep";

interface Props {
  lesson: Lesson;
  ayahs: LessonAyah[];
  near: string[];
  /** In Malayalam the meanings are the site's own. */
  ml: { meant: Meant[][]; near: Meant[] };
}
interface Begun {
  questions: Question[];
  level: number;
  track: Track;
}

/** What the words of a lesson mean in the reader's language, and those of two ayahs on each side of it. */
async function meaningsOf(code: string, { lesson: { surah, from, to }, ayahs, ml }: Props): Promise<{ meant: Meant[][]; near: Meant[] }> {
  if (code === "ml") return ml;
  const ask = (a: number) => wordsIn(code, surah, a);
  const beside = [from - 2, from - 1, to + 1, to + 2].filter((a) => a >= 1 && a <= SURAHS[surah - 1].ayahs);
  const [meant, near] = await Promise.all([Promise.all(ayahs.map((a) => ask(a.number))), Promise.all(beside.map(ask))]);
  return { meant, near: near.flat() };
}

/** One lesson, a step at a time. */
export default function LessonView(props: Props) {
  const { lesson } = props;
  const router = useRouter();
  const tongue = useTongue();
  const { close } = usePlayer();
  const [begun, setBegun] = useState<Begun | null>(null);
  const asked = useRef(props);

  // It is laid out once: what is asked does not change while it is answered.
  useEffect(() => {
    if (begun) return;
    let left = false;
    const begin = ({ meant, near }: { meant: Meant[][]; near: Meant[] }) => {
      if (left) return;
      const held = heldNow(lesson.id);
      const { ayahs, near: words } = asked.current;
      const level = held?.level ?? 0;
      setBegun({ questions: questionsOf({ ayahs, near: words, meant, meantNear: near }, level, canRecite()), level, track: trackOf(held) });
    };
    // Without a connection it goes on without asking what words mean.
    meaningsOf(wordsOf(tongue).code, asked.current).then(begin, () => begin({ meant: [], near: [] }));
    return () => {
      left = true;
    };
  }, [begun, lesson, tongue]);
  // Whatever was playing would be heard by the checker, and speak over the reciter here.
  useEffect(close, [close]);

  const back = () => router.push("/hifz");
  return (
    <div className="hifz-lesson" style={auraStyle(LOOKS[begun?.track ?? "fresh"].aura)}>
      {begun ? <Steps {...begun} {...props} onBack={back} /> : (
        <>
          <Head lesson={lesson} onBack={back} at={0} of={6} />
          <p className="flex flex-1 items-center justify-center py-24"><Spinner label="Laying out the lesson" /></p>
        </>
      )}
    </div>
  );
}

function Head({ lesson, at, of, onBack }: { lesson: Lesson; at: number; of: number; onBack: () => void }) {
  return (
    <header className="stage-head">
      <IconButton icon="close" label="Leave the lesson" onClick={onBack} />
      <div className="min-w-0 flex-1">
        <h1 className="stage-title">{nameOf(lesson)}</h1>
        <ol className="hifz-steps" role="progressbar" aria-label="The lesson" aria-valuemin={0} aria-valuemax={of} aria-valuenow={at}>
          {Array.from({ length: of }, (_, i) => <li key={i} data-lit={i < at || undefined} data-now={i === at || undefined} />)}
        </ol>
      </div>
      <p lang="ar" className="arabic stage-arabic">{SURAHS[lesson.surah - 1].arabic}</p>
    </header>
  );
}

const TITLES: Record<Question["kind"], string> = {
  listen: "Listen, and repeat after the reciter",
  missing: "Which word is missing?",
  meaning: "What does this word mean?",
  order: "Put the ayah in order",
  recite: "",
};
const titleOf = (q: Question) =>
  q.kind !== "recite" ? TITLES[q.kind] : q.cue ? "What comes next? Recite it" : q.hidden ? "Recite the lesson from memory" : "Read the lesson aloud";

interface Sum {
  results: { score: number; weight: number }[];
  right: number;
  asked: number;
  clean: number;
  recited: number;
  skipped: number;
}

function Steps({ lesson, ayahs, questions, level, onBack }: Props & Begun & { onBack: () => void }) {
  const [at, setAt] = useState(0);
  const [sum, setSum] = useState<Sum>({ results: [], right: 0, asked: 0, clean: 0, recited: 0, skipped: 0 });
  const [end, setEnd] = useState<{ held: Held | null; score: number } | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const q = questions[at];

  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
    if (at) body.current?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  }, [at]);

  const go = (next: Sum) => {
    closeTake();
    setSum(next);
    if (at < questions.length - 1) return setAt(at + 1);
    const score = scoreOf(next.results, level, next.skipped > 0);
    setEnd({ score, held: next.results.length ? record(lesson.id, score) : null });
  };
  const answered = (right: boolean) => go({ ...sum, asked: sum.asked + 1, right: sum.right + +right, results: [...sum.results, { score: +right, weight: 1 }] });
  const recited = (r: Recited | null) =>
    go(r ? { ...sum, recited: sum.recited + r.words, clean: sum.clean + r.clean, results: [...sum.results, { score: r.score, weight: q.kind === "recite" && q.whole ? 2 : 1 }] } : { ...sum, skipped: sum.skipped + 1 });

  return (
    <>
      <Head lesson={lesson} at={end ? questions.length : at} of={questions.length} onBack={onBack} />
      <div ref={body} className="main-scroll hifz-body">
        {end ? <End lesson={lesson} sum={sum} {...end} onBack={onBack} /> : (
          <div key={at} className="hifz-step" data-kind={q.kind}>
            <h2 className="hifz-ask" tabIndex={-1}>{titleOf(q)}</h2>
            {q.kind === "listen" ? <Listen surah={lesson.surah} ayahs={ayahs} onReady={() => go(sum)} />
              : q.kind === "recite" ? <ReciteStep surah={lesson.surah} ayahs={ayahs.filter((a) => a.number >= q.from && a.number <= q.to)} hidden={q.hidden} cue={q.cue} onDone={recited} />
              : q.kind === "order" ? <Order q={q} onDone={answered} />
              : <Choose q={q} onDone={answered} />}
          </div>
        )}
      </div>
    </>
  );
}

/** Says whether it was right, and goes on. */
function Foot({ ready, right, onCheck, onNext }: { ready: boolean; right: boolean | null; onCheck: () => void; onNext: () => void }) {
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      // What is in focus answers for itself.
      if (e.key !== "Enter" || (e.target as Element).closest("button, a, input, select")) return;
      // Else the same press would go on to the button that comes into focus.
      e.preventDefault();
      if (right !== null) onNext();
      else if (ready) onCheck();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  });
  return (
    <div className="hifz-foot" data-right={right ?? undefined}>
      <p role="status">{right !== null && <><Qalam name={right ? "check" : "replay"} size={24} nuqta="var(--mid)" /> <b>{right ? "Right" : "Not quite"}</b></>}</p>
      {right === null ? <LitButton icon="check" disabled={!ready} onClick={onCheck}>Check</LitButton> : <LitButton key="next" autoFocus onClick={onNext}>Go on</LitButton>}
    </div>
  );
}

/** A word that is missing, or what one means, among four. */
function Choose({ q, onDone }: { q: Extract<Question, { kind: "missing" | "meaning" }>; onDone: (right: boolean) => void }) {
  const tongue = wordsOf(useTongue());
  // The language can be changed in the middle of it, and what was asked stays as it was.
  const [said] = useState(tongue);
  const [picked, pick] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const arabic = q.kind === "missing";
  useEffect(() => {
    if (checked) return;
    const press = (e: KeyboardEvent) => {
      const n = +e.key - 1;
      if (n >= 0 && n < q.options.length && !(e.target as Element).closest("input, select")) pick(n);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [checked, q]);

  return (
    <>
      <div className="hifz-two">
        <div className="hifz-question hifz-panel">
          {q.kind === "meaning" ? <p lang="ar" dir="rtl" className="arabic" data-alone>{q.arabic}</p> : (
            <p lang="ar" dir="rtl" className="arabic" data-long={q.ayah.words.length > 16 || undefined}>
              {q.ayah.words.map((w, i) => <span key={i}>{i === q.at ? <span className="hifz-gap" data-filled={checked || undefined} aria-label={checked ? undefined : "the missing word"}>{checked ? w : "\u00a0"}</span> : w} </span>)}
            </p>
          )}
        </div>
        <ul className="hifz-options">
          {q.options.map((o, i) => (
            <li key={i}>
              <button
                type="button"
                aria-pressed={picked === i}
                disabled={checked}
                data-answer={checked ? (i === q.answer ? "right" : i === picked ? "wrong" : undefined) : undefined}
                onClick={() => pick(i)}
              >
                <kbd aria-hidden>{i + 1}</kbd>
                <span lang={arabic ? "ar" : said.code} dir={arabic || TONGUES.find((t) => t.code === said.code)?.rtl ? "rtl" : "ltr"} className={arabic ? "arabic" : ""}>{o}</span>
                {checked && (i === q.answer || i === picked) && <Qalam name={i === q.answer ? "check" : "close"} size={20} />}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <Foot ready={picked !== null} right={checked ? picked === q.answer : null} onCheck={() => setChecked(true)} onNext={() => onDone(picked === q.answer)} />
    </>
  );
}

/** An ayah whose words are to be laid in their order. */
function Order({ q, onDone }: { q: Extract<Question, { kind: "order" }>; onDone: (right: boolean) => void }) {
  const [laid, lay] = useState<number[]>([]);
  const [checked, setChecked] = useState(false);
  const right = laid.map((i) => q.words[i]).join(" ") === q.ayah.words.map(bare).join(" ");
  return (
    <>
      <div className="card hifz-laid" dir="rtl" lang="ar">
        {laid.length ? laid.map((i) => <button key={i} type="button" className="arabic" disabled={checked} onClick={() => lay(laid.filter((j) => j !== i))}>{q.words[i]}</button>) : <p lang="en" dir="ltr">Press the words below, from the first to the last</p>}
      </div>
      <div className="hifz-loose" dir="rtl" lang="ar">
        {q.words.map((w, i) => <button key={i} type="button" className="arabic" disabled={checked || laid.includes(i)} data-gone={laid.includes(i) || undefined} onClick={() => lay([...laid, i])}>{w}</button>)}
      </div>
      {checked && !right && <div className="hifz-was"><p>It goes like this</p><p lang="ar" dir="rtl" className="arabic">{q.ayah.words.join(" ")}</p></div>}
      <Foot ready={laid.length === q.words.length} right={checked ? right : null} onCheck={() => setChecked(true)} onNext={() => onDone(right)} />
    </>
  );
}

const daysTo = (due: number) => Math.round((due - Date.now()) / 864e5);
/** How it went, and when it comes back. */
function End({ lesson, sum, held, score, onBack }: { lesson: Lesson; sum: Sum; held: Held | null; score: number; onBack: () => void }) {
  const router = useRouter();
  const { session } = useLessons();
  // One that went badly is due at once. It may rest a little first.
  const next = session.todo.find((t) => t.lesson.id !== lesson.id)?.lesson;
  const well = score >= PASS;
  const [days] = useState(() => (held?.due ? Math.max(1, daysTo(held.due)) : 0));
  return (
    <div className="hifz-end">
      <div className="hifz-next hifz-panel" style={auraStyle(well ? "sage" : "clay")}>
        <div>
          {well && <Burst />}
          <p lang="ar" className="arabic">{SURAHS[lesson.surah - 1].arabic}</p>
          <h2>{!held ? "Another time, then" : well ? (held.level > 1 ? "Well held" : "Well learned") : score >= 0.5 ? "Nearly there" : "Once more will help"}</h2>
          <p>{!held ? "Nothing was answered, so nothing was noted." : !held.due ? "It stays in today's lessons until it holds." : `It comes back ${days === 1 ? "tomorrow" : `in ${days} days`}.`}</p>
        </div>
      </div>
      <section className="card">
        {sum.asked > 0 && <p><DotNumber text={`${sum.right}/${sum.asked}`} height={38} /><b>questions right</b></p>}
        {sum.recited > 0 && <p><DotNumber text={`${sum.clean}/${sum.recited}`} height={38} /><b>words recited clean</b></p>}
        {sum.skipped > 0 && <p className="ai-note">You passed over a recitation. A lesson is held more firmly once all of it was recited from memory.</p>}
        <div>
          {next && <LitButton onClick={() => router.push(lessonHref(next))}>Next: {nameOf(next)}</LitButton>}
          <button type="button" className="chip" onClick={onBack}>Back to my hifz</button>
        </div>
      </section>
    </div>
  );
}
