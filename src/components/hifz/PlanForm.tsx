"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import { IconButton, LitButton, Segments } from "@/components/glass/kit";
import { auraStyle, type AuraName } from "@/lib/aura";
import { know, setPlan, unknow, useLessons } from "@/lib/lessons";
import { finishOf, planName, stagesOf, type Goal, type Plan } from "@/lib/path";
import { JUZ_STARTS, SURAHS } from "@/lib/surahs";
import { dateOf } from "./Hifz";
import { count, useHere } from "./looks";

type Choice = "amma" | "surah" | "juz" | "whole";
const CHOICES: { id: Choice; name: string; note: string; icon: QalamName; aura: AuraName }[] = [
  { id: "amma", name: "Juz Amma", note: "Short surahs, the last first", icon: "star", aura: "orchid" },
  { id: "surah", name: "One surah", note: "Any of the 114", icon: "bookmark", aura: "sky" },
  { id: "juz", name: "One juz", note: "Any of the 30", icon: "pie", aura: "clay" },
  { id: "whole", name: "The whole Quran", note: "A juz at a time", icon: "mushaf", aura: "sage" },
];
/** From Monday. */
const DAYS: [number, string][] = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]];

/** What to learn by heart, how much of it each day, and on which days. */
export default function PlanForm({ first }: { first?: boolean }) {
  const here = useHere();
  return <Form key={`${here}`} first={first} />;
}

function Form({ first }: { first?: boolean }) {
  const router = useRouter();
  const all = useLessons();
  const [plan, change] = useState<Plan>(all.plan);
  const set = (next: Partial<Plan>) => change({ ...plan, ...next });
  const path = useMemo(() => stagesOf(plan).flatMap((s) => s.lessons), [plan]);
  const left = path.filter((l) => !all.held[l.id]).length;
  const finish = finishOf(plan, left, new Date());
  const choice: Choice = plan.goal === "end" || plan.goal === "start" ? "whole" : plan.goal;
  const choose = (c: Choice) => {
    if (c === choice) return;
    set(c === "whole" ? { goal: "end" } : c === "surah" ? { goal: c, number: 67 } : { goal: c, number: 30 - +(c === "juz") });
  };

  return (
    <>
      <header className="stage-head">
        {!first && <IconButton icon="arrowLeft" label="Back to my hifz" onClick={() => router.push("/hifz")} />}
        <div className="min-w-0">
          <h1 className="stage-title">{first ? "Learn it by heart" : "My plan"}</h1>
          <p className="mt-1.5 text-[15px]">{first ? "Choose what to memorise. Each day brings a new lesson, and what you hold comes back before it fades." : "What you have learned stays, whatever you choose."}</p>
        </div>
      </header>
      <div className="hifz-form">
        <section className="card main-scroll hifz-choices">
          <h2 className="section-title">What do you want to learn?</h2>
          <div className="hifz-goals" role="group" aria-label="What to learn">
            {CHOICES.map((c) => (
              <button key={c.id} type="button" style={auraStyle(c.aura)} aria-pressed={c.id === choice} onClick={() => choose(c.id)}>
                <Qalam name={c.icon} size={26} nuqta={c.id === choice ? "var(--glow)" : "var(--mid)"} />
                <b>{c.name}</b>
                <small>{c.note}</small>
              </button>
            ))}
          </div>
          {(choice === "surah" || choice === "juz") && (
            <label className="field mt-2.5">
              <select aria-label={choice === "surah" ? "Which surah" : "Which juz"} value={plan.number} onChange={(e) => set({ number: +e.target.value })}>
                {choice === "surah"
                  ? SURAHS.map((s) => <option key={s.id} value={s.id}>{s.id}. {s.name}, {count(s.ayahs, "ayah")}</option>)
                  : JUZ_STARTS.map(([s], i) => <option key={i} value={i + 1}>Juz {i + 1}, from {SURAHS[s - 1].name}</option>)}
              </select>
              <Qalam name="chevronDown" size={18} />
            </label>
          )}
          {choice === "whole" && (
            <div className="mt-2.5"><Segments<Goal> label="Where to begin" options={[{ value: "end", label: "From juz 30 back" }, { value: "start", label: "From juz 1 on" }]} value={plan.goal} onChange={(goal) => set({ goal })} /></div>
          )}

          <h2 className="section-title">New lessons a day</h2>
          <Segments label="New lessons a day" options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: `${n}` }))} value={plan.perDay} onChange={(perDay) => set({ perDay })} />
          <p className="ai-note">A lesson is a few ayahs, half a page at most. What you go over again comes on top.</p>

          <h2 className="section-title">On these days</h2>
          <div className="hifz-days" role="group" aria-label="Days for new lessons">
            {DAYS.map(([d, name]) => {
              const on = plan.days.includes(d);
              return <button key={d} type="button" className="chip" aria-pressed={on} onClick={() => set({ days: on ? plan.days.filter((x) => x !== d) : [...plan.days, d] })}>{name}</button>;
            })}
          </div>
        </section>

        <section className="hifz-sum" style={auraStyle("orchid")}>
          <p>{left ? `${count(left, "lesson")} to learn${path.length > left ? `, ${(path.length - left).toLocaleString("en")} already learned` : ""}` : planName(plan)}</p>
          <h2>{!left ? "All of it is learned" : finish ? `Learned by ${dateOf(finish)}` : "Choose at least one day"}</h2>
          <LitButton icon="check" disabled={!plan.days.length} onClick={() => (setPlan(plan), router.push("/hifz"))}>{all.chosen ? "Save the plan" : "Start this plan"}</LitButton>
        </section>

        <section className="card panel hifz-known">
          <div className="panel-head"><h2>Do you know some already?</h2></div>
          <p className="ai-note px-4 pb-2">Mark them. They come back over the next two weeks, a few each day.</p>
          <ul className="scrolls">
            {SURAHS.toReversed().map((s) => {
              const held = all.knows(s.id);
              const earned = held && all.earned(s.id);
              return (
                <li key={s.id}>
                  <label>
                    <input type="checkbox" checked={held} disabled={earned} onChange={() => (held ? unknow(s.id) : know(s.id))} />
                    <span className="hifz-box"><Qalam name="check" size={15} /></span>
                    <span className="min-w-0 flex-1"><b>{s.name}</b><small>{earned ? "Learned here" : count(s.ayahs, "ayah")}</small></span>
                    <span lang="ar" className="arabic">{s.arabic}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}
