import Image from "next/image";

/** Pictures of the site itself on a phone, in public/landing/screens, one for each theme. */
export const SCREENS = ["read", "mushaf", "learn", "pairs"];
const THEMES = ["light", "creme", "dark"];

/** A phone with the site on it. */
export default function Phone({ at }: { at: number }) {
  return (
    <div aria-hidden className="phone">
      <span className="phone-glass">
        {SCREENS.map((s, i) => (
          <span key={s} className="phone-screen" data-on={i === at || undefined}>
            {THEMES.map((t) => <Image key={t} src={`/landing/screens/${s}-${t}.webp`} alt="" fill sizes="340px" className={`in-${t}`} draggable={false} />)}
          </span>
        ))}
        <span className="phone-top"><b>9:41</b><i /><em /></span>
      </span>
    </div>
  );
}
