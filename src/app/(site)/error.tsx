"use client";

import Problem from "@/components/glass/Problem";
import Sky from "@/components/glass/Sky";

export default function SiteError({ reset }: { reset: () => void }) {
  return (
    <div className="m-auto px-3.5 py-20">
      <Sky aura="orchid" />
      <Problem icon="warn" text="This page could not be loaded. Check your connection, then try again.">
        <button type="button" className="chip" onClick={reset}>Try again</button>
      </Problem>
    </div>
  );
}
