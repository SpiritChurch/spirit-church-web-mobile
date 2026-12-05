// Pure helpers for App Campaigns ("Legacy mode" and future campaign days).
// Kept free of fetch/Next imports so they can be unit tested.

export interface AppCampaign {
  id: string;
  name: string;
  isOn: boolean;
  starts?: string; // ISO date-time
  ends?: string; // ISO date-time
  greeting?: string;
  eyebrow?: string;
  title?: string;
  titleScript?: string;
  titleImageSrc?: string;
  tagline?: string;
  heroImageSrc?: string;
  giveLabel?: string;
  giveHref?: string;
  /** Second give button, e.g. stock / crypto (Overflow main page). */
  altGiveLabel?: string;
  altGiveHref?: string;
  pledgeLabel?: string;
  pledgeHref?: string;
  helperText?: string;
  lanesHeading?: string;
  lanes: string[];
  reportEyebrow?: string;
  reportLine?: string;
  reportHref?: string;
  reportLinkLabel?: string;
}

/** True when the campaign's switch is on and `now` falls inside its optional window. */
export function isCampaignActive(
  campaign: Pick<AppCampaign, "isOn" | "starts" | "ends">,
  now: Date = new Date()
): boolean {
  if (!campaign.isOn) return false;
  const t = now.getTime();
  if (campaign.starts) {
    const s = new Date(campaign.starts).getTime();
    if (!Number.isNaN(s) && t < s) return false;
  }
  if (campaign.ends) {
    const e = new Date(campaign.ends).getTime();
    if (!Number.isNaN(e) && t >= e) return false;
  }
  return true;
}

/** First active campaign, or null. Campaigns that start later in the list lose ties. */
export function pickActiveCampaign<T extends Pick<AppCampaign, "isOn" | "starts" | "ends">>(
  campaigns: T[],
  now: Date = new Date()
): T | null {
  return campaigns.find((c) => isCampaignActive(c, now)) ?? null;
}

/** "A, B, C" or one per line -> ["A", "B", "C"]. */
export function parseLanes(value: unknown): string[] {
  if (typeof value !== "string") return [];
  return value
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}
