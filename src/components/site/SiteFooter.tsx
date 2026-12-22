import Link from "next/link";
import { SITE_NAME } from "@/lib/site";
import { surahHref } from "@/lib/search";
import { SURAHS } from "@/lib/surahs";

const COLUMNS: { title: string; links: [string, string][] }[] = [
  { title: "Read", links: [["All surahs", "/#surahs"], ["Mushaf", "/mushaf"], ["Search", "/search"], ["Bookmarks", "/bookmarks"]] },
  { title: "Learn by heart", links: [["Vocabulary", "/learn"], ["Similar verses", "/mushtabihat"], ["Juz 30", "/juz/30"], ["Juz 29", "/juz/29"]] },
  {
    title: "Often read",
    links: [...[18, 36, 56, 67].map((n): [string, string] => [SURAHS[n - 1].name, surahHref(n)]), ["Ayat al-Kursi", surahHref(2, 255)]],
  },
  { title: "Site", links: [["About and sources", "/about"]] },
];

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="mx-auto grid max-w-[1180px] grid-cols-2 gap-x-6 gap-y-8 px-6 py-10 md:grid-cols-4">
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
      <p className="mx-auto max-w-[1180px] border-t border-[var(--hairline)] px-6 pt-5 pb-8 text-[13px] text-[var(--muted)]">{SITE_NAME}</p>
    </footer>
  );
}
