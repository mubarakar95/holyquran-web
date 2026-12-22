import type { ReactNode } from "react";
import { auraStyle, type AuraName } from "@/lib/aura";
import { IconButton } from "./kit";

/** A step within a page of the site, under its own title. Its Sky is laid behind it separately. */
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
  /** Left out where there is nothing to go back to. */
  onBack?: () => void;
  /** At the end of the title. */
  actions?: ReactNode;
  wide?: boolean;
  children: ReactNode;
}) {
  const width = wide ? "max-w-[980px]" : "max-w-[560px]";
  return (
    <div className={`mx-auto w-full px-3.5 pt-5 ${width}`} style={auraStyle(aura)}>
      <div className="screen-bar mb-3">
        {onBack && <IconButton icon="arrowLeft" label="Back" onClick={onBack} />}
        <h1 className={`min-w-0 flex-1 truncate font-bold tracking-tight ${onBack ? "text-[19px]" : "pl-1 text-[clamp(22px,4vw,34px)] tracking-[-0.03em]"}`}>{title}</h1>
        {actions}
      </div>
      {children}
    </div>
  );
}
