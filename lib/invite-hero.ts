/**
 * Seasonal "invite a friend" hero for the home screen. While one is inside its
 * window it replaces the Webflow header card. The button opens a text message
 * with the invite already written. Add next year's invite here (or move this
 * to Webflow if it becomes a regular thing).
 */
export interface InviteHero {
  id: string;
  /** Shown from this instant… */
  start: string;
  /** …until this instant (ISO, with offset). */
  end: string;
  eyebrow: string;
  title: string;
  /** Script-font words after the title, e.g. "at Spirit". */
  titleScript?: string;
  details: string;
  buttonLabel: string;
  /** The text message body. Keep the link at the end. */
  message: string;
  imageSrc: string;
}

export const INVITE_HEROES: InviteHero[] = [
  {
    id: "christmas-2026",
    start: "2026-12-01T00:00:00-07:00",
    // After the last Christmas service (Sun Dec 20, 11 AM) ends.
    end: "2026-12-20T13:00:00-07:00",
    eyebrow: "DECEMBER 19 & 20",
    title: "Christmas",
    titleScript: "at Spirit",
    details: "Sat 5 PM · Sun 9:30 & 11 AM",
    buttonLabel: "Invite a friend",
    message:
      "Come to Christmas at Spirit with me! Saturday Dec 19 at 5 PM or Sunday Dec 20 at 9:30 or 11 AM. https://www.spiritchurch.co/christmas",
    imageSrc:
      "https://cdn.prod.website-files.com/68ae1c452c9ac726c7a745ef/6af751bb45aefd61e549cd8b_6af37e168335580a3bf808ab_xmas26-christmas-worship.jpeg",
  },
];

export function activeInviteHero(now: Date = new Date(), heroes: InviteHero[] = INVITE_HEROES): InviteHero | null {
  const t = now.getTime();
  return heroes.find((h) => t >= Date.parse(h.start) && t < Date.parse(h.end)) ?? null;
}

/** An sms: link that opens Messages with the body filled in (iOS and Android). */
export function smsHref(message: string): string {
  return `sms:?&body=${encodeURIComponent(message)}`;
}
