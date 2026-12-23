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
import SiteNav, { usePlaces } from "./SiteNav";

const COLOURS = [TINTS.fresh, TINTS.teal, TINTS.older, TINTS.plum, TINTS.recent];

export default function SiteHeader() {
  const path = usePathname();
  // Where the menu was opened, so that going anywhere closes it.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;
  const places = usePlaces();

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
          <span className="mark"><Qalam name="ornament" size={23} nuqta="var(--glow)" /></span>
          <span>Quran <small>Easy Malayalam</small></span>
        </Link>
        <SiteNav />
        <div className="site-tools">
          <SearchBox slash className="max-md:hidden" />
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
          {places.map((p, i) => (
            <Link key={p.href} href={p.href} className="row" aria-current={p.here ? "page" : undefined} onClick={() => setOpenAt(null)}>
              <IconTile icon={p.icon} tint={COLOURS[i]} />
              <span className="flex-1 font-semibold">{p.label}</span>
              <small className="text-[13px] text-[var(--muted)] tabular-nums">{p.note}</small>
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
