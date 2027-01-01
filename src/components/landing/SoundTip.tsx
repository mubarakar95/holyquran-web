/** Under the button of the sound, while it is on and the browser holds it back: no page is heard before it has been pressed. */
export default function SoundTip() {
  return <span aria-hidden className="bar-tip">Press anywhere for sound</span>;
}
