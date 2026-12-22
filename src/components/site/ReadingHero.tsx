import type { ReactNode } from "react";
import AuraCard from "@/components/glass/AuraCard";
import DotNumber from "@/components/glass/DotNumber";
import type { AuraName } from "@/lib/aura";
import type { Ayah } from "@/lib/quran";
import AyahRuler from "./AyahRuler";

/** The head of a page of ayahs: what it is, what can be done with it, and all its ayahs in a line. */
export default function ReadingHero({
  aura,
  number,
  title,
  note,
  arabic,
  ayahs,
  children,
}: {
  aura: AuraName;
  number: number;
  title: string;
  note: string;
  arabic?: string;
  ayahs: Ayah[];
  children: ReactNode;
}) {
  return (
    <AuraCard aura={aura} radius={36} className="mb-2 px-5 pt-5 pb-4 sm:px-8 sm:pt-7">
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">
          <DotNumber text={`${number}`} height={26} />
          <h1 className="page-title mt-4">{title}</h1>
          <p className="mt-2 text-[clamp(16px,1.3vw,20px)] tabular-nums">{note}</p>
        </div>
        {arabic && <p lang="ar" className="arabic shrink-0 text-[clamp(46px,9vw,136px)] leading-[1.35]">{arabic}</p>}
      </div>
      <div className="mt-6 mb-3 flex flex-wrap items-center gap-2">{children}</div>
      <AyahRuler ayahs={ayahs.map((a) => a.key)} lengths={ayahs.map((a) => a.arabic.length)} />
    </AuraCard>
  );
}
