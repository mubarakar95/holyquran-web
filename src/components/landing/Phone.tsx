import Image from "next/image";

/** Pictures of the site itself on a phone, in public/landing/screens, one for each theme. */
export const SCREENS = ["read", "mushaf", "learn", "pairs"];
const THEMES = ["light", "creme", "dark"];

/** A phone on a marble stand among roses, with the site on it. The picture is from tools/palace/phone.ts. */
export default function Phone({ at }: { at: number }) {
  return (
    <div aria-hidden className="stand">
      {["day", "night"].map((t) => <Image key={t} src={`/landing/phone/${t}.webp`} alt="" fill sizes="1500px" className={`by-${t}`} draggable={false} />)}
      <span className="stand-screen phone-glass">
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
