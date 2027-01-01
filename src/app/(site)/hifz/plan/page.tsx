import type { Metadata } from "next";
import Sky from "@/components/glass/Sky";
import PlanForm from "@/components/hifz/PlanForm";

export const metadata: Metadata = { title: "My hifz plan", robots: { index: false } };

export default function PlanPage() {
  return (
    <>
      <Sky aura="orchid" />
      <PlanForm />
    </>
  );
}
