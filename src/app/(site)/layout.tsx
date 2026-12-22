import { PlayerProvider } from "@/components/site/Player";
import SiteFooter from "@/components/site/SiteFooter";
import SiteHeader from "@/components/site/SiteHeader";
import { auraStyle } from "@/lib/aura";

/** Every page but the mushaf, which takes the whole window. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <PlayerProvider>
      <div className="site" style={auraStyle("sage")}>
        <SiteHeader />
        <main id="content" className="flex-1">{children}</main>
        <SiteFooter />
      </div>
    </PlayerProvider>
  );
}
