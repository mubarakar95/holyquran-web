import Link from "next/link";
import Qalam from "@/components/glass/Qalam";
import { HOME, SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";
import { surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";

/** Where the foot of a page leads. */
export const COLUMNS: { title: string; links: [string, string][] }[] = [
  { title: "Read", links: [["All surahs", `${HOME}#surahs`], ["Mushaf", "/mushaf"], ["Search", "/search"], ["Bookmarks", "/bookmarks"]] },
  { title: "Learn by heart", links: [["Vocabulary", "/learn"], ["Similar verses", "/mushtabihat"], ["Juz 30", "/juz/30"], ["Juz 29", "/juz/29"]] },
  {
    title: "Often read",
    links: [...[18, 36, 56, 67].map((n): [string, string] => [SURAHS[n - 1].name, surahHref(n)]), ["Ayat al-Kursi", surahHref(2, 255)]],
  },
  { title: "Site", links: [["About and sources", "/about"]] },
];

export default function SiteFooter() {
  return (
    <footer className="dark site-footer lg:hidden">
      <div className="wide grid gap-x-8 gap-y-10 pt-14 pb-10 lg:grid-cols-[1.4fr_2fr]">
        <div>
          <p className="flex items-center gap-3 text-[clamp(26px,2.6vw,40px)] leading-none font-bold tracking-[-0.035em]">
            <Qalam name="ornament" size={38} nuqta="var(--accent)" /> {SITE_NAME}
          </p>
          <p className="mt-4 max-w-[44ch] text-[15px] leading-relaxed text-[var(--muted)]">{SITE_DESCRIPTION}</p>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4">
          {COLUMNS.map((c) => (
            <section key={c.title} aria-label={c.title}>
              <h2 className="mb-2.5 text-[14px] font-bold">{c.title}</h2>
              <ul className="space-y-1 text-[14px]">
                {c.links.map(([label, href]) => (
                  <li key={href}><Link href={href} prefetch={false}>{label}</Link></li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </footer>
  );
}
