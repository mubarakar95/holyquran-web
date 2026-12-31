import Image from "next/image";
import Link from "next/link";
import type { QalamName } from "@/components/glass/Qalam";
import type { AuraName } from "@/lib/aura";

/** Pictures of the site itself on a phone, in public/landing/screens, one for each theme. */
export const SCREENS: { id: string; icon: QalamName; name: string; aura: AuraName; href: string }[] = [
  { id: "read", icon: "ornament", name: "Read", aura: "orchid", href: "/surah/54#54:17" },
  { id: "mushaf", icon: "mushaf", name: "Mushaf", aura: "clay", href: "/page/604" },
  { id: "learn", icon: "cards", name: "Learn", aura: "sage", href: "/learn" },
  { id: "pairs", icon: "compare", name: "Similar", aura: "sky", href: "/mushtabihat" },
];
const THEMES = ["light", "creme", "dark"];

/** A phone with the site on it. */
export default function Phone({ at }: { at: number }) {
  return (
    <Link href={SCREENS[at].href} className="phone" aria-label={`Open ${SCREENS[at].name}`}>
      <span className="phone-glass">
        {SCREENS.map((s, i) => (
          <span key={s.id} className="phone-screen" data-on={i === at || undefined}>
            {THEMES.map((t) => <Image key={t} src={`/landing/screens/${s.id}-${t}.webp`} alt="" fill sizes="340px" className={`in-${t}`} draggable={false} />)}
          </span>
        ))}
        <span aria-hidden className="phone-top"><b>9:41</b><i /><em /></span>
      </span>
    </Link>
  );
}
