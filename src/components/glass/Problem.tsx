import type { ReactNode } from "react";
import Qalam, { type QalamName } from "./Qalam";

/** Says what went wrong, on a card, and offers what can be done about it in `children`. */
export default function Problem({ icon = "warn", text, children }: { icon?: QalamName; text: string; children?: ReactNode }) {
  return (
    <div role="alert" className="card m-auto flex max-w-sm flex-col items-center gap-4 p-7 text-center">
      <Qalam name={icon} size={34} nuqta="var(--rose)" />
      <p className="text-[15px] leading-relaxed [overflow-wrap:anywhere]">{text}</p>
      <div className="flex flex-wrap justify-center gap-2">{children}</div>
    </div>
  );
}
