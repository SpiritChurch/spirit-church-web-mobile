import { BottomNav } from "@/components/nav/BottomNav";
import { getActiveCampaign } from "@/lib/webflow";

export default async function TabsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // While a campaign (e.g. Legacy Sunday) is on, every tab switches to the
  // campaign's dark theme. The marker class drives `body:has(.campaign-theme)`
  // in globals.css, so portals and the fixed nav pick it up too.
  const campaign = await getActiveCampaign().catch(() => null);

  return (
    <>
      {/* Otherwise the everyday Spirit theme (Protea & Aloe) is on. */}
      <span className={`${campaign ? "campaign-theme" : "spirit-theme"} hidden`} aria-hidden="true" />
      <div className="mx-auto w-full max-w-lg pb-20">{children}</div>
      <BottomNav />
    </>
  );
}
