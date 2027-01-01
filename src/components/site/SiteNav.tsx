"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TINTS } from "@/components/glass/kit";
import Qalam, { type QalamName } from "@/components/glass/Qalam";
import { useOpening } from "@/lib/mushaf";
import { useBookmarks, useLastRead, useMushafPage } from "@/lib/reading";
import { HOME } from "@/lib/site";

interface Place {
  href: string;
  label: string;
  icon: QalamName;
  tint: string;
  within: RegExp;
  /** Where the reader is in it, or what it holds. */
  note: string;
  here: boolean;
}

/** The places of the site. */
export function usePlaces(): Place[] {
  const path = usePathname();
  const last = useLastRead();
  const saved = useBookmarks().length;
  const kept = useMushafPage();
  const page = useOpening()?.page ?? kept;
  const places: Omit<Place, "here">[] = [
    { href: HOME, label: "Quran", icon: "ornament", tint: TINTS.fresh, within: /^\/(home|surah|juz|search)/, note: last ? `At ${last}` : "114 surahs" },
    { href: "/mushaf", label: "Mushaf", icon: "mushaf", tint: TINTS.teal, within: /^\/(mushaf|page)/, note: page && page > 1 ? `Page ${page}` : "604 pages" },
    { href: "/hifz", label: "Hifz", icon: "target", tint: TINTS.plum, within: /^\/hifz/, note: "By heart" },
    { href: "/ai", label: "AI", icon: "spark", tint: TINTS.rose, within: /^\/ai/, note: "It listens" },
    { href: "/learn", label: "Learn", icon: "cards", tint: TINTS.older, within: /^\/learn/, note: "Words, quiz" },
    { href: "/mushtabihat", label: "Similar verses", icon: "compare", tint: TINTS.plum, within: /^\/mushtabihat/, note: "Side by side" },
    { href: "/bookmarks", label: "Bookmarks", icon: "bookmark", tint: TINTS.recent, within: /^\/bookmarks/, note: saved ? `${saved} saved` : "None yet" },
  ];
  return places.map((p) => ({ ...p, here: p.within.test(path) }));
}

/** The places as tabs of the stage. The open one is a single piece of glass with it, which Desk draws. */
export default function SiteNav() {
  return (
    <nav aria-label="Site" className="site-nav">
      {usePlaces().map((p) => (
        <Link key={p.href} href={p.href} aria-current={p.here ? "page" : undefined}>
          <Qalam name={p.icon} size={21} className="max-[1679px]:hidden" nuqta={p.here ? "var(--mid)" : undefined} />
          <span>
            {p.label} <small>{p.note}</small>
          </span>
        </Link>
      ))}
    </nav>
  );
}
