"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import Qalam, { type QalamName } from "@/components/glass/Qalam";

/** Pictures of the site itself on a phone, in public/landing/screens, one for each theme. */
const SCREENS: { id: string; icon: QalamName; name: string; href: string }[] = [
  { id: "read", icon: "ornament", name: "Read", href: "/surah/54#54:17" },
  { id: "mushaf", icon: "mushaf", name: "Mushaf", href: "/page/604" },
  { id: "learn", icon: "cards", name: "Learn", href: "/learn" },
  { id: "pairs", icon: "compare", name: "Similar verses", href: "/mushtabihat" },
];
const THEMES = ["light", "creme", "dark"];
/** landing.css draws the line under the name for as long. */
const STAYS = 4600;

/** A phone standing in the arch with the site on it. It goes through the screens until one is chosen. */
export default function Phone({ moves }: { moves: boolean }) {
  const [at, setAt] = useState(0);
  const [chosen, setChosen] = useState(false);
  const runs = moves && !chosen;
  useEffect(() => {
    if (!runs) return;
    const turn = setInterval(() => document.hidden || setAt((n) => (n + 1) % SCREENS.length), STAYS);
    return () => clearInterval(turn);
  }, [runs]);
  const screen = SCREENS[at];
  return (
    <>
      <div className="gate">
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
      </div>
      <div role="group" aria-label="On the phone" className="gate-tabs glass" data-runs={runs || undefined}>
        {SCREENS.map((s, i) => (
          <button key={s.id} type="button" aria-pressed={i === at} onClick={() => {
            setChosen(true);
            setAt(i);
          }}>
            <Qalam name={s.icon} size={20} /><span>{s.name}</span>
          </button>
        ))}
      </div>
    </>
  );
}
