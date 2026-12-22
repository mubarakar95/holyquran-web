import Link from "next/link";
import type { ReactNode } from "react";
import DotNumber from "@/components/glass/DotNumber";
import Qalam from "@/components/glass/Qalam";
import { Bead } from "@/components/glass/kit";

export interface Step {
  href: string;
  label: string;
}

/** Along the top of the stage: what is open, and what can be done with it. */
export default function StageHead({
  number,
  title,
  note,
  arabic,
  what,
  previous,
  next,
  children,
}: {
  number?: number;
  title: string;
  note: ReactNode;
  arabic?: string;
  /** Of what there is one before and one after. */
  what: string;
  previous?: Step;
  next?: Step;
  children?: ReactNode;
}) {
  return (
    <header className="stage-head">
      {number !== undefined && <DotNumber text={`${number}`} height={44} />}
      <div className="min-w-0">
        <h1 className="stage-title">{title}</h1>
        <p className="mt-1.5 truncate text-[15px] tabular-nums">{note}</p>
      </div>
      <div className="stage-actions">
        {children}
        <nav aria-label={`Other ${what}s`} className="flex gap-1.5">
          <To step={previous} icon="arrowLeft" rel="prev" />
          <To step={next} icon="arrowRight" rel="next" />
        </nav>
      </div>
      {arabic && <p lang="ar" className="arabic stage-arabic">{arabic}</p>}
    </header>
  );
}

function To({ step, icon, rel }: { step?: Step; icon: "arrowLeft" | "arrowRight"; rel: "prev" | "next" }) {
  if (!step) return <span className="bead h-11 w-11 opacity-35"><Qalam name={icon} size={20} /></span>;
  return (
    <Link href={step.href} prefetch={false} rel={rel} className="springy" aria-label={`${rel === "prev" ? "Previous" : "Next"}: ${step.label}`} title={step.label}>
      <Bead icon={icon} size={44} />
    </Link>
  );
}
