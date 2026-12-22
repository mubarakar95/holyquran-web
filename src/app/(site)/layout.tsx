import Desk from "@/components/site/Desk";
import { PlayerProvider } from "@/components/site/Player";

/** Every page but the mushaf, which takes the whole window. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <PlayerProvider>
      <Desk>{children}</Desk>
    </PlayerProvider>
  );
}
