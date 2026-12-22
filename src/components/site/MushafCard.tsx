"use client";

import AuraCard from "@/components/glass/AuraCard";
import DotNumber from "@/components/glass/DotNumber";
import { Bead } from "@/components/glass/kit";
import { useMushafPage } from "@/lib/reading";

export default function MushafCard({ className = "" }: { className?: string }) {
  const page = useMushafPage() ?? 1;
  return (
    <AuraCard aura="sky" core={{ at: [0.5, 0.46], share: [0.58, 0.3] }} href="/mushaf" radius={28} className={`min-h-56 ${className}`}>
      <span className="absolute top-4 left-5 text-[16px] font-bold tracking-tight">Mushaf</span>
      <span className="absolute top-3.5 right-3.5"><Bead icon="mushaf" /></span>
      <span className="absolute top-[46%] left-1/2 -translate-x-1/2 -translate-y-1/2 text-white"><DotNumber text={`${page}`} height={34} /></span>
      <span className="absolute inset-x-5 bottom-4 text-[14px]">Open at page {page} of 604</span>
    </AuraCard>
  );
}
