import { SITE_NAME } from "@/lib/site";
import { LOGO } from "@/lib/logo";

/** The site's name, with the moon as its Q. Its colours and size are in site.css. */
export default function Logo({ className = "" }: { className?: string }) {
  return (
    <svg className={`logo ${className}`} viewBox={LOGO.box} role="img" aria-label={SITE_NAME}>
      <path d={LOGO.letters} />
      <g transform={LOGO.at}>
        <path d={LOGO.moon} fillRule="evenodd" />
        <circle {...LOGO.light} />
      </g>
    </svg>
  );
}
