import Link from "next/link";
import Qalam from "@/components/glass/Qalam";
import { getRecurring, getSimilarIn, type Ayah } from "@/lib/quran";
import { surahHref } from "@/lib/search";
import ReadShare from "./ReadShare";

const keyHref = (key: string) => surahHref(...(key.split(":").map(Number) as [number, number]));

/** Beside a page of ayahs: how far the reader is, facts, and what to study in it. Each scrolls on its own. */
export default function StudyPanel({
  ayahs,
  parts,
  facts,
  learn,
}: {
  ayahs: Ayah[];
  parts: { surah: number; from: number; to: number }[];
  facts: [string, React.ReactNode][];
  /** Where its words are practised. */
  learn: string;
}) {
  const words = getRecurring(ayahs, 24);
  const similar = getSimilarIn(ayahs);
  return (
    <aside aria-label="Study" className="study">
      <section className="card p-4">
        <ReadShare parts={parts} />
        <dl className="facts">
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      {words.length > 0 && (
        <section className="card panel grow">
          <div className="panel-head">
            <h2>Words that come back</h2>
            <Link href={learn} className="icon-btn on" aria-label="Practise these words" title="Practise these words"><Qalam name="cards" size={19} nuqta="var(--mid)" /></Link>
          </div>
          <ul className="scrolls divide-y divide-[var(--hairline)]">
            {words.map((w) => (
              <li key={w.arabic} className="flex items-center justify-between gap-3 py-1">
                <span lang="ml" className="in-ml min-w-0 text-[13px] leading-snug text-[var(--muted)]">{w.ml}</span>
                <span className="ml-auto flex shrink-0 items-center gap-2.5">
                  <span className="text-[12px] text-[var(--muted)] tabular-nums">{w.times > 1 && `${w.times}×`}</span>
                  <span lang="ar" className="arabic text-[22px] leading-[1.7]">{w.arabic}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {similar.length > 0 && (
        <section className="card panel">
          <div className="panel-head">
            <h2>Easily mixed up</h2>
            <Link href="/mushtabihat" className="icon-btn on" aria-label="Practise similar verses" title="Practise similar verses"><Qalam name="compare" size={19} nuqta="var(--mid)" /></Link>
          </div>
          <ul className="scrolls divide-y divide-[var(--hairline)] text-[14px] tabular-nums">
            {similar.map(({ key, others }) => (
              <li key={key} className="flex items-center gap-2 py-2">
                <Link href={keyHref(key)} prefetch={false} className="font-semibold">{key}</Link>
                <Qalam name="compare" size={16} nuqta="var(--mid)" />
                <span className="flex flex-wrap gap-x-2.5 text-[var(--muted)]">
                  {others.slice(0, 4).map((o) => <Link key={o} href={keyHref(o)} prefetch={false}>{o}</Link>)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}
