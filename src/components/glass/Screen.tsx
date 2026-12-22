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
  const width = wide ? "wide" : "max-w-[560px] px-3.5 lg:max-w-[1120px]";
  return (
    <div className={`mx-auto w-full pt-8 max-sm:pt-5 ${width}`} style={auraStyle(aura)}>
      <div className={`screen-bar ${onBack ? "mb-4" : "mb-6"}`}>
        {onBack && <IconButton icon="arrowLeft" label="Back" onClick={onBack} />}
        <h1 className={onBack ? "section-title min-w-0 flex-1 truncate" : "page-title flex-1 pl-1"}>{title}</h1>
        {actions}
      </div>
      {children}
    </div>
  );
}
