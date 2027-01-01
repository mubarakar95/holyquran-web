"use client";

import { isOpen, useTake } from "@/lib/take";
import { toArabicDigits } from "@/lib/types";
import { usePlayer } from "./Player";

/** The number that ends an ayah. Pressed, it recites that ayah and nothing after it. */
export default function AyahNumber({ ayah }: { ayah: string }) {
  const { only, playOnly } = usePlayer();
  const quiet = isOpen(useTake());
  const label = `Recite ${ayah} only`;
  return (
    <button type="button" className="ayah-end" aria-label={label} title={label} aria-pressed={only === ayah} disabled={quiet} onClick={() => playOnly(ayah)}>
      {`\u06dd${toArabicDigits(+ayah.split(":")[1])}`}
    </button>
  );
}
