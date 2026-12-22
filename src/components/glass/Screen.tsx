import type { ReactNode } from "react";
import { auraStyle, type AuraName } from "@/lib/aura";
import { IconButton } from "./kit";

/** A page of its own that scrolls under a bar of glass. Its Sky is laid behind it separately. */
export default function Screen({
  title,
  aura,
  onBack,
  actions,
  wide,
  children,
}: {
  title: string;
  aura: AuraName;
  onBack: () => void;
  /** At the end of the bar. */
  actions?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  const width = wide ? "max-w-[980px]" : "max-w-[560px]";
  return (
    <div className="screen" style={auraStyle(aura)}>
      <header className={`screen-bar glass ${width}`}>
        <IconButton icon="arrowLeft" label="Back" onClick={onBack} />
        <h1 className="min-w-0 flex-1 truncate text-[16px] font-bold tracking-tight">{title}</h1>
        {actions}
      </header>
      <main className={`mx-auto w-full px-3.5 pt-5 pb-[calc(28px+env(safe-area-inset-bottom,0px))] ${width}`}>{children}</main>
    </div>
  );
}
