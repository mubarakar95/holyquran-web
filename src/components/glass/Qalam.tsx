/**
 * The app's own icons, each written as if by a reed pen and most ending in a
 * nuqta, the pen's diamond dot. Drawn in the Flutter app (tool/icons/qalam.txt).
 */
const GLYPHS = {
  mushaf: 0xe002, ask: 0xe003, you: 0xe004, mic: 0xe005, play: 0xe006, pause: 0xe007, stop: 0xe008, next: 0xe009,
  previous: 0xe00a, check: 0xe00b, close: 0xe00e, cancel: 0xe00f, search: 0xe010, warn: 0xe013, info: 0xe014,
  arrowRight: 0xe015, arrowLeft: 0xe016, chevronRight: 0xe017, chevronLeft: 0xe018, chevronDown: 0xe019,
  sound: 0xe01a, eye: 0xe01b, eyeOff: 0xe01c, tune: 0xe01d, replay: 0xe01e, key: 0xe01f, headphones: 0xe020,
  trash: 0xe021, more: 0xe027, globe: 0xe028, spark: 0xe022, cards: 0xe023, star: 0xe024, repeat: 0xe025, repeatOne: 0xe026,
  keyboard: 0xe029, download: 0xe02a, bookmark: 0xe02b, bookmarkOff: 0xe02d, add: 0xe02e, medal: 0xe031, bookmarkAdd: 0xe02c,
  calendar: 0xe02f, ornament: 0xe030,
  translate: 0xe034, target: 0xe035, text: 0xe036, swipe: 0xe037, lines: 0xe038, clock: 0xe039, quiz: 0xe03b,
  pin: 0xe03c, pinned: 0xe03d, pie: 0xe03e, moon: 0xe03f, link: 0xe041, layers: 0xe042, corners: 0xe043, copy: 0xe044, compare: 0xe045,
} as const;

export type QalamName = keyof typeof GLYPHS;

interface Props {
  name: QalamName;
  /** In pixels. */
  size?: number;
  /** Colours the nuqta. The strokes take the colour of the text. */
  nuqta?: string;
  className?: string;
}

/** An icon in two inks: its strokes, and its nuqta. */
export default function Qalam({ name, size = 20, nuqta, className = "" }: Props) {
  return (
    <span
      aria-hidden
      className={`qalam ${className}`}
      data-strokes={String.fromCharCode(GLYPHS[name] + 0x400)}
      data-nuqta={String.fromCharCode(GLYPHS[name] + 0x800)}
      style={{ fontSize: size, "--nuqta": nuqta } as React.CSSProperties}
    />
  );
}
