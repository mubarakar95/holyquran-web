"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { QalamName } from "@/components/glass/Qalam";
import { HOME } from "@/lib/site";

export const PLACES: { href: string; label: string; icon: QalamName; within: RegExp }[] = [
  { href: HOME, label: "Quran", icon: "ornament", within: /^\/(home|surah|juz|search)/ },
  { href: "/mushaf", label: "Mushaf", icon: "mushaf", within: /^\/(mushaf|page)/ },
  { href: "/learn", label: "Learn", icon: "cards", within: /^\/learn/ },
  { href: "/mushtabihat", label: "Similar verses", icon: "compare", within: /^\/mushtabihat/ },
  { href: "/bookmarks", label: "Bookmarks", icon: "bookmark", within: /^\/bookmarks/ },
];

/** The places of the site, in a line. */
export default function SiteNav({ className = "" }: { className?: string }) {
  const path = usePathname();
  return (
    <nav aria-label="Site" className={`site-nav ${className}`}>
      {PLACES.map((p) => (
        <Link key={p.href} href={p.href} aria-current={p.within.test(path) ? "page" : undefined}>
          {p.label}
        </Link>
      ))}
    </nav>
  );
}
