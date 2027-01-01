"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import { IconButton, Spinner } from "@/components/glass/kit";
import { useLessons, type State } from "@/lib/lessons";
import { lessonHref, nameOf, planName, rangeOf } from "@/lib/path";
import { SURAHS } from "@/lib/surahs";
import { count, useHere } from "./looks";

const STATES: Record<State, { name: string; icon: QalamName }> = {
  locked: { name: "Not yet open", icon: "key" },
  open: { name: "Next to learn", icon: "add" },
  due: { name: "Time to go over it", icon: "replay" },
  held: { name: "Held", icon: "check" },
  firm: { name: "Held firmly", icon: "star" },
};

/** Every lesson of the plan, from the first to the last. */
export default function Path() {
  const router = useRouter();
  const here = useHere();
  const { stages, path, plan, states, learned } = useLessons();
  const now = useRef<HTMLElement>(null);
  useEffect(() => {
    // Stages out of sight are only as tall as they are thought to be, until they are near.
    let left = 4;
    let frame = 0;
    const go = () => {
      const el = now.current;
      const pane = el?.closest<HTMLElement>(".main-scroll");
      if (!pane) return;
      const own = pane.scrollHeight > pane.clientHeight + 1 && getComputedStyle(pane).overflowY !== "visible";
      const by = el!.getBoundingClientRect().top - (own ? pane.getBoundingClientRect().top : 80);
      if (el!.previousElementSibling) (own ? pane : window).scrollBy({ top: by, behavior: "instant" });
      if (--left) frame = requestAnimationFrame(go);
    };
    go();
    return () => cancelAnimationFrame(frame);
  }, [here]);
  const at = stages.findIndex((s) => s.lessons.some((l) => states.get(l.id) === "open"));

  return (
    <>
      <header className="stage-head">
        <IconButton icon="arrowLeft" label="Back to my hifz" onClick={() => router.push("/hifz")} />
        <div className="min-w-0">
          <h1 className="stage-title">{planName(plan)}</h1>
          <p className="mt-1.5 text-[15px]">{here ? `${learned.toLocaleString("en")} of ${count(path.length, "lesson")} learned` : "…"}</p>
        </div>
        <ul className="hifz-key">{(["open", "due", "held", "firm"] as const).map((s) => <li key={s} data-state={s}><i /> {STATES[s].name}</li>)}</ul>
      </header>
      {!here ? <p className="flex flex-1 items-center justify-center py-24"><Spinner /></p> : (
        <div className="main-scroll hifz-path">
          {stages.map((stage, i) => (
            <section key={`${i}`} ref={i === at ? now : undefined} className="card" data-here={i === at || undefined}>
              <div>
                <h2 className="section-title">{stage.title}</h2>
                <p className="ai-note">{stage.note}</p>
                <small>{stage.lessons.filter((l) => !["open", "locked"].includes(states.get(l.id)!)).length} of {stage.lessons.length}</small>
              </div>
              <ol>
                {stage.lessons.map((l) => {
                  const state = states.get(l.id)!;
                  const { name, icon } = STATES[state];
                  const inside = (
                    <>
                      <Qalam name={icon} size={17} nuqta="var(--mid)" />
                      <span><b>{SURAHS[l.surah - 1].name}</b><small>{rangeOf(l)}</small></span>
                    </>
                  );
                  return (
                    <li key={l.id} data-state={state} title={`${nameOf(l)}: ${name.toLowerCase()}`}>
                      {state === "locked" ? <span aria-label={`${nameOf(l)}, ${name.toLowerCase()}`}>{inside}</span> : <Link href={lessonHref(l)} prefetch={false}>{inside}</Link>}
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
