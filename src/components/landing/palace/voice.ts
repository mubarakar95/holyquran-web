/** How often in a second the loudness of a recitation is taken. */
const RATE = 50;
const known = new Map<string, Promise<Float32Array | null>>();

async function measure(url: string) {
  // Two of the three places that the recitations come from let a page read them. The third goes by way of the site.
  const from = url.includes("cdn.islamic.network") ? `/api/audio?url=${encodeURIComponent(url)}` : url;
  const got = await fetch(from);
  if (!got.ok) return null;
  const sound = await new OfflineAudioContext(1, 1, 22050).decodeAudioData(await got.arrayBuffer());
  const wave = sound.getChannelData(0);
  const each = Math.floor(sound.sampleRate / RATE);
  const loud = new Float32Array(Math.ceil(wave.length / each));
  for (let i = 0; i < loud.length; i++) {
    let sum = 0;
    const end = Math.min(wave.length, (i + 1) * each);
    for (let k = i * each; k < end; k += 2) sum += wave[k] * wave[k];
    loud[i] = Math.sqrt((sum * 2) / each);
  }
  const most = [...loud].sort((a, b) => a - b)[Math.floor(loud.length * 0.95)] || 1;
  return loud.map((v) => Math.min(1, v / most));
}

/** How loud a recitation is at each moment, for the water to move with. It is only measured, and what is heard is left alone. */
export function loudness(url: string) {
  let found = known.get(url);
  if (!found) {
    found = measure(url).catch(() => null);
    known.set(url, found);
    if (known.size > 12) known.delete(known.keys().next().value!);
  }
  return found;
}
export const loudAt = (loud: Float32Array, seconds: number) => loud[Math.min(loud.length - 1, Math.max(0, Math.round(seconds * RATE)))] ?? 0;
