"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Bead } from "@/components/glass/kit";

/** Where the app is in the stores. Until it is there, the site itself is put on the device as an app. */
const STORES: { apple?: string; google?: string } = {};

/** What a browser gives when it can put a site on the device by itself. */
interface Offer extends Event {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
}
let offer: Offer | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  const tell = (next: Offer | null) => {
    offer = next;
    listeners.forEach((f) => f());
  };
  // It comes soon after the page does, long before the button is seen.
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    tell(e as Offer);
  });
  window.addEventListener("appinstalled", () => tell(null));
}

type Device = "iphone" | "android" | "mac" | "other";
const deviceOf = (): Device => {
  const { userAgent: ua, maxTouchPoints } = navigator;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1)) return "iphone";
  if (/Android/.test(ua)) return "android";
  return /Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Firefox|Edg/.test(ua) ? "mac" : "other";
};
const STEPS: Record<Device, string[]> = {
  iphone: ["Open this page in Safari and touch Share", "Choose Add to Home Screen", "Touch Add"],
  android: ["Open the menu of your browser", "Choose Install app, or Add to Home screen", "Touch Install"],
  mac: ["Open the File menu in Safari", "Choose Add to Dock", "Press Add"],
  other: ["Open holyquran.si in Chrome or Edge", "Press the install mark at the end of the address", "Press Install"],
};

/** Puts the app on the device: from its store, by the browser, or else by telling how. */
export default function Download() {
  const box = useRef<HTMLDivElement>(null);
  const [told, setTold] = useState<Device | null>(null);
  const can = useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => offer, () => null);

  const get = async () => {
    const device = deviceOf();
    const store = device === "android" ? STORES.google : device === "other" ? undefined : STORES.apple;
    if (store) window.location.href = store;
    else if (can) {
      await can.prompt();
      // It can be asked only once.
      offer = null;
      listeners.forEach((f) => f());
    } else setTold(told ? null : device);
  };
  useEffect(() => {
    if (!told) return;
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current!.contains(e.target as Node)) setTold(null);
    };
    window.addEventListener("keydown", away);
    window.addEventListener("pointerdown", away);
    return () => {
      window.removeEventListener("keydown", away);
      window.removeEventListener("pointerdown", away);
    };
  }, [told]);

  return (
    <div ref={box} className="get">
      <button type="button" className="lit-btn springy" aria-expanded={!!told} onClick={get}><span>Download now</span><Bead icon="download" /></button>
      <Link href="/demo" className="get-try">Try it here first</Link>
      {told && (
        <div className="get-how" role="status">
          <b>Put HolyQuran on this device</b>
          <ol>{STEPS[told].map((s) => <li key={s}>{s}</li>)}</ol>
        </div>
      )}
    </div>
  );
}
