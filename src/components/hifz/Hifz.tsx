"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import AuraCard from "@/components/glass/AuraCard";
import DotNumber from "@/components/glass/DotNumber";
import Qalam from "@/components/glass/Qalam";
import { Bead, IconButton, Spinner } from "@/components/glass/kit";
import { auraStyle } from "@/lib/aura";
import { setPageGoal, useLessons, usePageGoal, type Overview, type Track } from "@/lib/lessons";
import { ayahsOf, lessonHref, nameOf, planName, type Lesson } from "@/lib/path";
import { usePagesToday } from "@/lib/record";
import { SURAHS } from "@/lib/surahs";
import { wordsBetween } from "@/lib/word-counts";
import { count, LOOKS, useHere } from "./looks";
import PlanForm from "./PlanForm";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** What to learn and go over today, and how far it has come. */
export default function Hifz() {
  const here = useHere();
  const all = useLessons();
  if (!here) return <p className="flex flex-1 items-center justify-center py-24"><Spinner /></p>;
  // Nothing was chosen and nothing learned yet, so that comes first.
  if (!all.chosen && !Object.keys(all.held).length) return <PlanForm first />;
  return <Today all={all} />;
}

function Today({ all }: { all: Overview }) {
  const { todo, done } = all.session;
  const whole = todo.length + done.length;
  // On a day with little to do there is room to look ahead.
  const ahead = all.path.filter((l) => !all.held[l.id] && !todo.some((t) => t.lesson.id === l.id)).slice(0, Math.max(0, 5 - whole));
  return (
    <>
      <header className="stage-head">
        <div className="min-w-0">
          <h1 className="stage-title">My hifz</h1>
          <p className="mt-1.5 text-[15px]">{whole ? `${done.length} of ${count(whole, "lesson")} done today` : "Nothing is due today"}</p>
        </div>
        <div className="stage-actions">
          <Link href="/hifz/path" className="chip"><Qalam name="lines" size={18} /> Path</Link>
          <Link href="/hifz/plan" className="chip"><Qalam name="tune" size={18} /> Plan</Link>
        </div>
      </header>
      <div className="main-scroll fills hifz">
        <Next all={all} />
        <section className="card hifz-today">
          <h2 className="section-title">Today</h2>
          {whole ? (
            <ul>
              {todo.map(({ lesson, track }, i) => <Row key={lesson.id} lesson={lesson} track={track} next={!i} />)}
              {done.map(({ lesson, track }) => <Row key={lesson.id} lesson={lesson} track={track} done />)}
            </ul>
          ) : (
            <p className="ai-note">{all.plan.days.includes(new Date().getDay()) ? "All of this plan is learned. What you hold comes back here when it is time." : "This is not one of your days for new lessons, and nothing you hold is due yet."}</p>
          )}
          {ahead.length > 0 && (
            <>
              <h3>Coming up</h3>
              <ul>{ahead.map((l) => <li key={l.id} className="hifz-ahead"><span className="min-w-0 flex-1"><b>{nameOf(l)}</b><small>{sizeOf(l)}</small></span><span lang="ar" className="arabic">{SURAHS[l.surah - 1].arabic}</span></li>)}</ul>
            </>
          )}
        </section>

        <section className="card hifz-tile">
          <DotNumber text={all.ayahs.toLocaleString("en")} height={46} />
          <p><b>{all.ayahs === 1 ? "ayah" : "ayahs"} by heart</b><small>of 6,236</small></p>
        </section>
        <section className="card hifz-tile">
          <DotNumber text={`${all.streak}`} height={46} />
          <p><b>{all.streak === 1 ? "day" : "days"} in a row</b></p>
          <ol className="hifz-week" aria-label="The last seven days">
            {all.week.map(({ day, took }, i) => <li key={i} data-took={took || undefined} title={`${i === 6 ? "Today" : DAYS[day]}: ${took ? "a lesson" : "no lesson"}`}><span aria-hidden>{DAYS[day][0]}</span><span className="sr-only">{DAYS[day]}, {took ? "a lesson" : "no lesson"}</span></li>)}
          </ol>
        </section>
        <Pages />

        <section className="card hifz-juz">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="section-title">What you hold, by juz</h2>
            <small>{all.juz.filter((n) => n > 0).length} of 30 begun</small>
          </div>
          <ol>
            {all.juz.map((share, i) => (
              <li key={i} title={`Juz ${i + 1}: ${share ? Math.max(1, Math.round(share * 100)) : 0}%`} data-held={share > 0 || undefined}>
                <i style={{ height: share ? `${Math.max(5, share * 100)}%` : 0 }} />
                <span>{i + 1}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className="card hifz-plan">
          <h2 className="section-title">{planName(all.plan)}</h2>
          <p className="ai-note">{all.learned.toLocaleString("en")} of {count(all.path.length, "lesson")} learned</p>
          <span className="meter mt-3"><span style={{ width: `${(all.learned / all.path.length) * 100}%`, background: "linear-gradient(90deg, #ffcf6b, #f0541c, #c2264f)" }} /></span>
          <p className="mt-auto pt-3 text-[15px]">{all.finish ? <>Learned by <b>{dateOf(all.finish)}</b></> : <b>All of it is learned</b>}</p>
        </section>
        {all.weak.length > 0 && (
          <section className="card hifz-weak">
            <h2 className="section-title">Weak spots</h2>
            <p className="ai-note">These slip the most. Going over one counts at any time.</p>
            <ul>{all.weak.slice(0, 6).map((l) => <li key={l.id}><Link href={lessonHref(l)} prefetch={false} className="chip">{nameOf(l)}</Link></li>)}</ul>
          </section>
        )}
      </div>
    </>
  );
}

export const dateOf = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", ...(d.getFullYear() !== new Date().getFullYear() && { year: "numeric" }) });
const sizeOf = (l: Lesson) => `${count(ayahsOf(l), "ayah")}, ${count(wordsBetween(l.surah, l.from, l.to), "word")}`;

/** What is next, large. */
function Next({ all }: { all: Overview }) {
  const next = all.session.todo[0];
  if (!next) {
    // There is always more to learn for who wants to, or something to go over.
    const more = all.path.find((l) => all.states.get(l.id) === "open");
    return (
      <AuraCard aura="sage" core={{ inset: 34 }} className="hifz-next">
        <div>
          <Qalam name="check" size={56} nuqta="var(--glow)" />
          <h2>{all.session.done.length ? "Done for today" : "A day of rest"}</h2>
          <p>{more ? `Next on your path is ${nameOf(more)}.` : "You have reached the end of this plan."}</p>
          <Link href={more ? lessonHref(more) : "/hifz/plan"} prefetch={false} className="lit-btn springy"><span className="flex-1">{more ? "Learn one more" : "Choose what is next"}</span><Bead icon="arrowRight" /></Link>
        </div>
      </AuraCard>
    );
  }
  const { lesson, track } = next;
  const look = LOOKS[track];
  return (
    <AuraCard key={track} aura={look.aura} core={{ inset: 34 }} className="hifz-next">
      <div>
        <p className="hifz-kind"><Qalam name={look.icon} size={17} nuqta="var(--glow)" /> {look.name}, {look.term.toLowerCase()}</p>
        <p lang="ar" className="arabic">{SURAHS[lesson.surah - 1].arabic}</p>
        <h2>{nameOf(lesson)}</h2>
        <p>{sizeOf(lesson)}</p>
        <Link href={lessonHref(lesson)} className="lit-btn springy"><span className="flex-1">{track === "fresh" ? "Learn it" : "Go over it"}</span><Bead icon="arrowRight" /></Link>
      </div>
    </AuraCard>
  );
}

function Row({ lesson, track, next, done }: { lesson: Lesson; track: Track; next?: boolean; done?: boolean }) {
  const look = LOOKS[track];
  return (
    <li>
      <Link href={lessonHref(lesson)} prefetch={false} style={auraStyle(look.aura)} aria-current={next ? "step" : undefined} data-done={done || undefined}>
        <span className="hifz-sign"><Qalam name={done ? "check" : look.icon} size={20} nuqta="var(--mid)" /></span>
        <span className="min-w-0 flex-1"><b>{nameOf(lesson)}</b><small>{done ? "Done" : look.name}, {sizeOf(lesson)}</small></span>
        <span lang="ar" className="arabic">{SURAHS[lesson.surah - 1].arabic}</span>
      </Link>
    </li>
  );
}

/** Pages read today, towards as many as the reader has set. */
function Pages() {
  const goal = usePageGoal();
  const read = usePagesToday();
  return (
    <section className="card hifz-tile">
      <DotNumber text={`${read}/${goal}`} height={46} />
      <p><b>{goal === 1 ? "page" : "pages"} read today</b></p>
      <span className="hifz-goal-set">
        <span className="meter flex-1"><span style={{ width: `${Math.min(1, read / goal) * 100}%`, background: "#189a78" } as CSSProperties} /></span>
        <IconButton icon="chevronDown" size={18} label="A page fewer each day" disabled={goal <= 1} onClick={() => setPageGoal(goal - 1)} />
        <IconButton icon="add" size={18} label="A page more each day" disabled={goal >= 40} onClick={() => setPageGoal(goal + 1)} />
      </span>
    </section>
  );
}
