import Link from "next/link";
import { surahHref } from "@/lib/search";
import type { Surah } from "@/lib/surahs";

export default function SurahLink({ surah }: { surah: Surah }) {
  return (
    <Link href={surahHref(surah.id)} prefetch={false} className="card surah-link springy">
      <span className="surah-number" style={{ "--tint": surah.madinan ? "#189a78" : "#f0541c" } as React.CSSProperties}>{surah.id}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-bold tracking-tight">{surah.name}</span>
        <span className="block truncate text-[13px] text-[var(--muted)]">{surah.meaning}, {surah.ayahs} ayahs</span>
      </span>
      <span lang="ar" className="arabic text-[21px] leading-[1.5]">{surah.arabic}</span>
    </Link>
  );
}
