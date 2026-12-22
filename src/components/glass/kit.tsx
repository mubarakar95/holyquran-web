import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from "react";
import { auraStyle, type AuraName } from "@/lib/aura";
import Qalam, { type QalamName } from "./Qalam";

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> & { label: string };

/** An icon to press. `label` is read out, and shown on hover. */
export function IconButton({
  icon,
  label,
  size = 21,
  nuqta,
  className = "",
  children,
  ...rest
}: ButtonProps & { icon: QalamName; size?: number; nuqta?: string; children?: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} className={`icon-btn ${className}`} {...rest}>
      <Qalam name={icon} size={size} nuqta={nuqta} />
      {children}
    </button>
  );
}

/** The dusky capsule that acts, lit at one end, its sign in a white bead. */
export function LitButton({
  aura,
  icon = "arrowRight",
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { aura?: AuraName; icon?: QalamName }) {
  return (
    <button type="button" className={`lit-btn springy ${className}`} style={aura && auraStyle(aura)} {...rest}>
      <span className="flex-1">{children}</span>
      <Bead icon={icon} />
    </button>
  );
}

/** The bead of white glass that says a thing can be pressed. */
export function Bead({ icon, size = 40 }: { icon: QalamName; size?: number }) {
  return (
    <span className="bead" style={{ width: size, height: size }}>
      <Qalam name={icon} size={size * 0.52} nuqta="var(--mid)" />
    </span>
  );
}

interface SegmentsProps<T extends string | number> {
  options: readonly { value: T; label: string }[];
  /** None of the options where nothing is chosen. */
  value: T | null;
  onChange: (value: T) => void;
  label: string;
}

/** A segmented capsule. Its bead of glass slides to what is chosen. */
export function Segments<T extends string | number>({ options, value, onChange, label }: SegmentsProps<T>) {
  const at = options.findIndex((o) => o.value === value);
  return (
    <div role="group" aria-label={label} className="segments" style={{ "--count": options.length, "--at": at } as CSSProperties}>
      {at >= 0 && <span className="segments-bead" aria-hidden />}
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Colours that tell kinds of work apart, the same on every screen. */
export const TINTS = {
  fresh: "#16945f",
  recent: "#db8a1f",
  older: "#3f74d1",
  plum: "#8257c9",
  rose: "#cb5070",
  teal: "#14909b",
};

/** An icon in a pastel circle of its colour. */
export function IconTile({ icon, tint, size = 38 }: { icon: QalamName; tint: string; size?: number }) {
  return (
    <span className="icon-tile" style={{ width: size, height: size, "--tint": tint } as CSSProperties}>
      <Qalam name={icon} size={size * 0.54} nuqta={tint} />
    </span>
  );
}

/** A line that fills up, in one or more colours. Shares are 0 to 1. */
export function Meter({ parts, className = "" }: { parts: { share: number; colour: string }[]; className?: string }) {
  return (
    <span className={`meter ${className}`}>
      {parts.map((p, i) => (
        <span key={i} style={{ width: `${p.share * 100}%`, background: p.colour }} />
      ))}
    </span>
  );
}

export function Spinner({ label = "Loading" }: { label?: string }) {
  return <span role="status" aria-label={label} className="spinner" />;
}

/** A setting that is on or off, as a line in a card. */
export function SwitchRow({
  icon,
  tint,
  label,
  note,
  checked,
  onChange,
  disabled,
  title,
}: {
  icon: QalamName;
  tint: string;
  label: string;
  note?: string;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      disabled={disabled}
      title={title}
      className={`row ${disabled ? "opacity-45" : ""}`}
    >
      <IconTile icon={icon} tint={tint} />
      <span className="flex-1">
        {label}
        {note && <span className="block text-[12px] text-[var(--muted)]">{note}</span>}
      </span>
      <span className="switch" />
    </button>
  );
}
