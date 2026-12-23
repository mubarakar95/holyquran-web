"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { IconButton, IconTile, TINTS } from "@/components/glass/kit";
import Qalam from "@/components/glass/Qalam";
import { inMushaf, openMushafSettings } from "@/lib/mushaf";
import { HOME } from "@/lib/site";
import ReadingSettings from "./ReadingSettings";
import SearchBox from "./SearchBox";
import SiteNav, { PLACES } from "./SiteNav";

const COLOURS = [TINTS.fresh, TINTS.teal, TINTS.older, TINTS.plum, TINTS.recent];

export default function SiteHeader() {
  const path = usePathname();
  // Where the menu was opened, so that going anywhere closes it.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;

  useEffect(() => {
    if (!open) return;
    const press = (e: KeyboardEvent) => e.key === "Escape" && setOpenAt(null);
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [open]);

  return (
    <header className="site-header">
      <a href="#content" className="skip-link">Skip to content</a>
      <div className="site-bar">
        <Link href={HOME} className="wordmark">
          <Qalam name="ornament" size={24} nuqta="var(--accent)" />
          <span>Quran <span className="font-medium text-[var(--muted)]">Easy Malayalam</span></span>
        </Link>
        <SiteNav className="max-lg:hidden" />
        <div className="ml-auto flex items-center gap-0.5">
          <SearchBox slash className="mr-1 w-[clamp(150px,34vw-198px,380px)] max-md:hidden" />
          <Link href="/search" className="icon-btn md:hidden" aria-label="Search"><Qalam name="search" size={21} /></Link>
          {inMushaf(path) ? <IconButton icon="tune" label="Mushaf settings" onClick={openMushafSettings} /> : <ReadingSettings />}
          <IconButton
            icon={open ? "close" : "lines"}
            label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="site-menu"
            className="lg:hidden"
            onClick={() => setOpenAt(open ? null : path)}
          />
        </div>
      </div>
      {open && (
        <nav id="site-menu" aria-label="Site" className="site-menu lg:hidden">
          {PLACES.map((p, i) => (
            <Link key={p.href} href={p.href} className="row" aria-current={p.within.test(path) ? "page" : undefined} onClick={() => setOpenAt(null)}>
              <IconTile icon={p.icon} tint={COLOURS[i]} />
              <span className="flex-1">{p.label}</span>
              <Qalam name="chevronRight" size={18} />
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
