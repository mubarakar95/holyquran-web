import Desk from "@/components/site/Desk";
import { PlayerProvider } from "@/components/site/Player";

/** Around every page: the header, the list of surahs and the player. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <PlayerProvider>
      <Desk>{children}</Desk>
    </PlayerProvider>
  );
}
