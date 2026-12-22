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
  return (
    <div className={`screen ${wide ? "" : "focused"}`} style={auraStyle(aura)}>
      <div className={`screen-bar ${onBack ? "" : "stage-head"}`}>
        {onBack && <IconButton icon="arrowLeft" label="Back" onClick={onBack} />}
        <h1 className={onBack ? "section-title min-w-0 flex-1 truncate" : "stage-title flex-1"}>{title}</h1>
        {actions}
      </div>
      <div className="main-scroll screen-body" tabIndex={0}>{children}</div>
    </div>
  );
}
