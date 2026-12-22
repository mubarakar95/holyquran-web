import Link from "next/link";
import Sky from "@/components/glass/Sky";
import { auraStyle } from "@/lib/aura";
import { HOME } from "@/lib/site";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="m-auto flex max-w-md flex-col items-center gap-3 p-8 text-center" style={auraStyle("sky")}>
      <Sky aura="sky" />
      <h1 className="text-[30px] leading-tight font-bold tracking-[-0.03em]">There is no such page</h1>
      <p className="mb-3 text-[16px] leading-relaxed text-[var(--muted)]">The Quran has 114 surahs, 30 juz and, in this mushaf, 604 pages. Check the number, or look for the place by name.</p>
      <div className="flex gap-2">
        <Link href={HOME} className="chip on">Quran home</Link>
        <Link href="/search" className="chip">Search</Link>
      </div>
    </main>
  );
}
