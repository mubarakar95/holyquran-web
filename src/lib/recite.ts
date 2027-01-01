/**
 * Listens to a recitation and follows it word by word. The checker runs in a
 * worker of its own, from public/recite, on the reader's own device: what is
 * heard never leaves it. Built by tools/recite, which also bundles this file
 * for the app on the demo page.
 */

export interface Word {
  surah: number;
  ayah: number;
  word: number;
}
export type WordKind = "wrong_word" | "omitted_word" | "added_word" | "skipped_passage";
/** How a word was said, where it is the right one: its letters, its vowels, and the rules of tajweed. */
export type SoundKind =
  | "short_vowel" | "long_vowel" | "vowel_length" | "missing_shadda" | "madd_natural" | "tafkheem" | "ghunna" | "qalqalah"
  | "consonant_h_ha" | "consonant_ain_hamza" | "consonant_sad_sin" | "consonant_dad_dal" | "consonant_ta_ta" | "consonant_qaf_kaf"
  | "consonant_dhal_zay" | "consonant_tha_sin" | "consonant_zha_dhal" | "consonant_kha_ha" | "consonant_shin_sin" | "consonant_other";
export type MistakeKind = WordKind | SoundKind;
/** The rules that a word holds, as the reference has them. */
export type Rule = "shadda" | "ghunna" | "qalqalah" | "heavy" | "tabii" | "munfasil" | "muttasil" | "lazim" | "aarid" | "leen";
/** One word that was recited. */
export interface Looked {
  at: Word;
  text: string;
  rules: Rule[];
  /** It was heard too unclearly to be judged. */
  unsure?: true;
  /** How many times as long as an ordinary madd of the same reader its long one was held. */
  held?: number;
}
export interface Mistake {
  id: string;
  kind: MistakeKind;
  at: Word;
  /** The last word concerned, where several were passed over. */
  to: Word;
  /** The sound that was wanted, and the one that was heard, in the letters of the reference. */
  want?: string;
  heard?: string;
}
export type Heard =
  | { type: "loading"; share: number }
  | { type: "listening" }
  | { type: "level"; level: number }
  /** `end` where it is the last word there is to recite. */
  | { type: "position"; word: Word; end: boolean }
  | { type: "mistake"; mistake: Mistake }
  /** What looked like a mistake was not one. */
  | { type: "cleared"; id: string }
  /** `words` is every word that was recited, where sounds were asked for, and `whole` whether its last ayah was finished. */
  | { type: "done"; mistakes: Mistake[]; words?: Looked[]; whole?: boolean }
  | { type: "error"; reason: Reason };
export type Reason = "denied" | "microphone" | "unsupported" | "load" | "failed";

export interface Passage {
  surah: number;
  from: number;
  to: number;
}

const HOME = "/recite/";

export const canRecite = () =>
  typeof window !== "undefined" && "mediaDevices" in navigator && "AudioWorkletNode" in window && "WebAssembly" in window && "Worker" in window;

const TAP = `registerProcessor("tap", class extends AudioWorkletProcessor {
  constructor() { super(); this.kept = new Float32Array(4096); this.at = 0; }
  process([[heard]]) {
    if (heard) for (const s of heard) {
      this.kept[this.at++] = s;
      if (this.at === this.kept.length) { this.port.postMessage(this.kept.slice()); this.at = 0; }
    }
    return true;
  }
});`;

let worker: Worker | null = null;
let take = 0;
/** What is open for the take there is now. */
let close: (() => void) | null = null;

/**
 * Begins a take, ending any other. Call it from a press, or some phones refuse the microphone.
 * Without a passage it finds out what is recited, wherever that is. `sounds` is whether the letters,
 * the vowels and the tajweed of each word are checked as well.
 */
export function recite(passage: Passage | null, hear: (heard: Heard) => void, sounds = false) {
  const mine = ++take;
  close?.();
  const tell = (heard: Heard) => {
    if (mine === take) hear(heard);
  };
  if (!canRecite()) {
    queueMicrotask(() => tell({ type: "error", reason: "unsupported" }));
    return;
  }
  const context = new AudioContext();
  void context.resume();
  // Left as it is heard: what cleans up a call spoils a recitation.
  const asked = navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  let shut = false;
  close = () => {
    if (shut) return;
    shut = true;
    close = null;
    asked.then((stream) => stream.getTracks().forEach((t) => t.stop()), () => {});
    void context.close();
  };
  const fail = (reason: Reason) => {
    if (mine !== take) return;
    close?.();
    tell({ type: "error", reason });
  };

  const engine = (worker ??= new Worker(`${HOME}worker.js`, { type: "module" }));
  engine.onerror = () => {
    worker = null;
    fail("load");
  };
  engine.onmessage = ({ data }: MessageEvent<Heard & { take: number }>) => {
    if (data.take !== mine) return;
    if (data.type === "error") fail(data.reason);
    else tell(data);
  };
  engine.postMessage({ type: "start", take: mine, passage, sounds });

  (async () => {
    const stream = await asked;
    // Unplugged, or taken for a call.
    stream.getAudioTracks()[0].onended = () => mine === take && !shut && finish();
    const url = URL.createObjectURL(new Blob([TAP], { type: "text/javascript" }));
    await context.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    if (shut) return;
    const tap = new AudioWorkletNode(context, "tap");
    tap.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
      if (mine !== take || shut) return;
      let sum = 0;
      for (const s of data) sum += s * s;
      tell({ type: "level", level: Math.min(1, Math.sqrt(sum / data.length) * 6) });
      engine.postMessage({ type: "audio", take: mine, samples: data, rate: context.sampleRate }, [data.buffer]);
    };
    // Some browsers run only what leads to the speakers, so it does, in silence.
    const mute = new GainNode(context, { gain: 0 });
    context.createMediaStreamSource(stream).connect(tap).connect(mute).connect(context.destination);
  })().catch((e: Error) => fail(e.name === "NotAllowedError" ? "denied" : "microphone"));
}

/** Ends the take. What was found is told once the last words are through. */
export function finish() {
  close?.();
  worker?.postMessage({ type: "stop", take });
}

/** Drops the take. Nothing more is told of it. */
export function drop() {
  close?.();
  worker?.postMessage({ type: "drop", take });
  take++;
}
