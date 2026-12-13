import { describe, it, expect } from "vitest";
import { activeInviteHero, smsHref, INVITE_HEROES } from "../invite-hero";

describe("activeInviteHero", () => {
  it("shows Christmas before the last service and hides it after", () => {
    expect(activeInviteHero(new Date("2026-12-13T21:00:00Z"))?.id).toBe("christmas-2026");
    expect(activeInviteHero(new Date("2026-12-20T19:59:00Z"))?.id).toBe("christmas-2026");
    expect(activeInviteHero(new Date("2026-12-20T20:01:00Z"))).toBeNull();
  });
});

describe("smsHref", () => {
  it("encodes the message and keeps the Christmas link", () => {
    const href = smsHref(INVITE_HEROES[0].message);
    expect(href.startsWith("sms:?&body=")).toBe(true);
    expect(decodeURIComponent(href.slice("sms:?&body=".length))).toContain("https://www.spiritchurch.co/christmas");
  });
});
