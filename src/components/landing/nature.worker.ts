import { answer, loop, type Kind } from "./nature";

/** What is asked of it: one of the sounds of nature, or how a place answers a voice. */
export type Asked = { id: number; rate: number } & ({ kind: Kind } | { long: number; bright: number });
export interface Worked {
  id: number;
  ears: Float32Array<ArrayBuffer>[];
}

/** Works the sounds out away from the page, which would stand still for most of a second meanwhile. */
self.onmessage = ({ data }: MessageEvent<Asked>) => {
  const ears = "kind" in data ? loop(data.kind, data.rate) : answer(data.long, data.bright, data.rate);
  (self as unknown as Worker).postMessage({ id: data.id, ears } satisfies Worked, ears.map((x) => x.buffer));
};
