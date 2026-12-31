import Link from "next/link";
import type { ReactNode } from "react";
import { Bead } from "@/components/glass/kit";

/** The one way on from a section. */
export function Go({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="lit-btn springy"><span>{children}</span><Bead icon="arrowRight" /></Link>;
}

/** What a section says beside what it shows. */
export default function Say({ title, children, href, go, inert }: { title: ReactNode; children: ReactNode; href: string; go: string; inert?: boolean }) {
  return (
    <div className="say" inert={inert}>
      <h2>{title}</h2>
      <p>{children}</p>
      <Go href={href}>{go}</Go>
    </div>
  );
}
