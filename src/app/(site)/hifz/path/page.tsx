import type { Metadata } from "next";
import Sky from "@/components/glass/Sky";
import Path from "@/components/hifz/Path";

export const metadata: Metadata = { title: "My path", robots: { index: false } };

export default function PathPage() {
  return (
    <>
      <Sky aura="orchid" />
      <Path />
    </>
  );
}
