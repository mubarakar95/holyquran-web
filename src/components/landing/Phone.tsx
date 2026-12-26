"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bead } from "@/components/glass/kit";
import type { QalamName } from "@/components/glass/Qalam";

/** Pictures of the site itself on a phone, in public/landing/screens, one for each theme. */
const SCREENS: { id: string; icon: QalamName; name: string; note: string; href: string }[] = [
  { id: "read", icon: "ornament", name: "Read", note: "Ayah by ayah, with its meaning", href: "/surah/54#54:17" },
  { id: "mushaf", icon: "mushaf", name: "Mushaf", note: "The page as it is printed", href: "/page/604" },
  { id: "learn", icon: "cards", name: "Learn", note: "Its words, on cards", href: "/learn" },
  { id: "pairs", icon: "compare", name: "Similar verses", note: "Told apart for good", href: "/mushtabihat" },
];
const THEMES = ["light", "creme", "dark"];
const STAYS = 4600;

/** A phone in the courtyard with the site on it. It goes through the screens until one is chosen. */
export default function Phone({ moves }: { moves: boolean }) {
  const [at, setAt] = useState(0);
  const [chosen, setChosen] = useState(false);
  useEffect(() => {
    if (!moves || chosen) return;
    const turn = setInterval(() => document.hidden || setAt((n) => (n + 1) % SCREENS.length), STAYS);
    return () => clearInterval(turn);
  }, [moves, chosen]);
  const screen = SCREENS[at];
  return (
    <div className="shown">
      <Link href={screen.href} className="phone" aria-label={`Open ${screen.name}`}>
        <span className="phone-glass">
          {SCREENS.map((s, i) => (
            <span key={s.id} className="phone-screen" data-on={i === at || undefined}>
              {THEMES.map((t) => <Image key={t} src={`/landing/screens/${s.id}-${t}.webp`} alt="" fill sizes="340px" className={`in-${t}`} draggable={false} />)}
            </span>
          ))}
          <span aria-hidden className="phone-top"><b>9:41</b><i /><em /></span>
        </span>
      </Link>
      <div role="group" aria-label="On the phone" className="shown-tabs">
        {SCREENS.map((s, i) => (
          <button key={s.id} type="button" className="glass" aria-pressed={i === at} onClick={() => {
            setChosen(true);
            setAt(i);
          }}>
            <Bead icon={s.icon} size={42} />
            <span><b>{s.name}</b><small>{s.note}</small></span>
          </button>
        ))}
      </div>
    </div>
  );
}
