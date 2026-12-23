import Desk from "@/components/site/Desk";

/** Around every page but the first: the header and the list of surahs. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <Desk>{children}</Desk>;
}
