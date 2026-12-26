"use client";

import Link from "next/link";
import DotNumber from "@/components/glass/DotNumber";
import { kept, useMushafPage } from "@/lib/reading";
import { useRecord } from "@/lib/record";
import { HOME } from "@/lib/site";

const savedPairs = kept<string[]>("mushtabihat-bookmarks", []);

/** The size of the whole, and how much of it is behind the reader. */
export default function HomeFigures({ pairs, plain }: { pairs: number; /** In the letters of the page rather than in dots. */ plain?: boolean }) {
  const { ayahs, surahs } = useRecord();
  const page = useMushafPage();
  const saved = savedPairs.use().length;
  const n = (v: number) => v.toLocaleString("en");
  return (
    <div className="figures">
      <Figure plain={plain} href={`${HOME}#surahs`} value="114" name="surahs" tag={surahs ? `${surahs} finished` : ""} />
      <Figure plain={plain} href={`${HOME}#surahs`} value="6,236" name="ayahs" tag={ayahs ? `${n(ayahs)} read` : ""} />
      <Figure plain={plain} href="/mushaf" value="604" name="pages" tag={page && page > 1 ? `at ${page}` : ""} />
      <Figure plain={plain} href="/mushtabihat" value={`${pairs}`} name="similar pairs" tag={saved ? `${saved} saved` : ""} />
    </div>
  );
}

function Figure({ href, value, name, tag, plain }: { href: string; value: string; name: string; tag: string; plain?: boolean }) {
  if (plain) return <Link href={href} className="figure-plain"><b>{value}</b> {name}{tag && <small>{tag}</small>}</Link>;
  return (
    <Link href={href} className="figure">
      <span className="flex items-start gap-1.5">
        <DotNumber text={value} height={30} />
        {tag && <span className="figure-tag">{tag}</span>}
      </span>
      <span className="text-[13px]">{name}</span>
    </Link>
  );
}
