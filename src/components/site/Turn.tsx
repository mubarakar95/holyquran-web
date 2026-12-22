import Link from "next/link";
import Qalam from "@/components/glass/Qalam";

interface Step {
  href: string;
  label: string;
}

/** To what comes before and after. */
export default function Turn({ previous, next, what }: { previous?: Step; next?: Step; what: string }) {
  return (
    <nav aria-label={`Other ${what}s`} className="mt-3 grid grid-cols-2 gap-2">
      {previous ? (
        <Link href={previous.href} prefetch={false} rel="prev" className="card springy flex items-center gap-3 px-4 py-3.5">
          <Qalam name="arrowLeft" size={20} />
          <span className="min-w-0">
            <span className="block text-[13px] text-[var(--muted)]">Previous {what}</span>
            <span className="block truncate text-[15px] font-bold">{previous.label}</span>
          </span>
        </Link>
      ) : <span />}
      {next && (
        <Link href={next.href} prefetch={false} rel="next" className="card springy flex items-center justify-end gap-3 px-4 py-3.5 text-right">
          <span className="min-w-0">
            <span className="block text-[13px] text-[var(--muted)]">Next {what}</span>
            <span className="block truncate text-[15px] font-bold">{next.label}</span>
          </span>
          <Qalam name="arrowRight" size={20} />
        </Link>
      )}
    </nav>
  );
}
