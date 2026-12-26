import type { Metadata } from "next";
import Demo from "@/components/demo/Demo";
import { PAIRS } from "@/lib/quran";
import "../phone.css";
import "./demo.css";

export const metadata: Metadata = {
  title: "App demo",
  description: "The HolyQuran app running live in the browser: tap it, scroll it and play it.",
  alternates: { canonical: "/demo" },
};

export default function DemoPage() {
  return <Demo pairs={PAIRS} />;
}
