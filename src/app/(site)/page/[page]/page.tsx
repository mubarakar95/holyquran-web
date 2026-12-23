import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Reader from "@/components/Reader";
import { TOTAL_PAGES } from "@/lib/types";

type Props = { params: Promise<{ page: string }> };

// Each is built when it is first asked for, and kept.
export const generateStaticParams = () => [];

async function pageOf(params: Props["params"]) {
  const { page } = await params;
  if (!/^[1-9]\d*$/.test(page) || +page > TOTAL_PAGES) notFound();
  return +page;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await pageOf(params);
  return {
    title: `Page ${page} of the mushaf`,
    description: `Page ${page} of ${TOTAL_PAGES} of the 15-line Madani mushaf, with recitation and translation.`,
    alternates: { canonical: `/page/${page}` },
  };
}

/** The mushaf open at one page. The reader takes the page from the address, which it changes as pages turn. */
export default async function MushafAtPage({ params }: Props) {
  await pageOf(params);
  return <Reader />;
}
