import "server-only";

/** Short ayahs that stand on their own. */
const CHOSEN = [
  "2:152", "2:153", "2:186", "2:201", "2:255", "2:286", "3:8", "3:139", "3:160", "3:173", "4:36", "5:8", "6:59", "7:23", "7:56",
  "9:51", "10:57", "11:6", "13:28", "14:7", "14:40", "16:90", "16:97", "17:80", "20:114", "21:87", "21:107", "24:35", "25:63",
  "25:74", "29:69", "31:17", "33:56", "35:15", "39:53", "40:60", "41:34", "42:30", "49:13", "50:16", "57:4", "59:22", "64:11",
  "65:3", "66:8", "67:2", "93:5", "94:5", "99:7",
];

/** The same for everyone through a day. */
export function ayahOfTheDay(): [surah: number, ayah: number] {
  const [s, a] = CHOSEN[Math.floor(Date.now() / 86_400_000) % CHOSEN.length].split(":").map(Number);
  return [s, a];
}
