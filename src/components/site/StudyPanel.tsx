import Link from "next/link";
import Qalam from "@/components/glass/Qalam";
import { getRecurring, getSimilarIn, type Ayah } from "@/lib/quran";
import { surahHref } from "@/lib/search";
import ReadShare from "./ReadShare";

const keyHref = (key: string) => surahHref(...(key.split(":").map(Number) as [number, number]));

/** Beside a page of ayahs: how far the reader is, facts, and what to study in it. */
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
  const words = getRecurring(ayahs, 7);
  const similar = getSimilarIn(ayahs);
  return (
    <aside aria-label="Study" className="study">
      <ReadShare parts={parts} />
      <dl className="card facts">
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {words.length > 0 && (
        <section className="card p-5">
          <h2 className="text-[16px] font-bold tracking-tight">Words that come back</h2>
          <ul className="mt-2 divide-y divide-[var(--hairline)]">
            {words.map((w) => (
              <li key={w.arabic} className="flex items-center justify-between gap-3 py-1.5">
                <span lang="ml" className="min-w-0 text-[14px] leading-snug text-[var(--muted)]">{w.ml}</span>
                <span className="flex shrink-0 items-center gap-2.5">
                  <span className="text-[12px] text-[var(--muted)] tabular-nums">{w.times > 1 && `${w.times}×`}</span>
                  <span lang="ar" className="arabic text-[22px] leading-[1.7]">{w.arabic}</span>
                </span>
              </li>
            ))}
          </ul>
          <Link href={learn} className="chip mt-3 w-full"><Qalam name="cards" size={17} /> Practise these words</Link>
        </section>
      )}
      {similar.length > 0 && (
        <section className="card p-5">
          <h2 className="text-[16px] font-bold tracking-tight">Easily mixed up</h2>
          <ul className="mt-2 divide-y divide-[var(--hairline)] text-[14px] tabular-nums">
            {similar.slice(0, 6).map(({ key, others }) => (
              <li key={key} className="flex items-center gap-2 py-2">
                <Link href={keyHref(key)} prefetch={false} className="font-semibold">{key}</Link>
                <Qalam name="compare" size={16} nuqta="var(--mid)" />
                <span className="flex flex-wrap gap-x-2.5 text-[var(--muted)]">
                  {others.slice(0, 4).map((o) => <Link key={o} href={keyHref(o)} prefetch={false}>{o}</Link>)}
                </span>
              </li>
            ))}
          </ul>
          {similar.length > 6 && <p className="pt-1 text-[13px] text-[var(--muted)]">and {similar.length - 6} more ayahs</p>}
        </section>
      )}
    </aside>
  );
}
