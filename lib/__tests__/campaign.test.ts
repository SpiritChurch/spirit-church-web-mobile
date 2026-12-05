import { describe, it, expect } from "vitest";
import { isCampaignActive, pickActiveCampaign, parseLanes } from "../campaign";

// Legacy Sunday window: Dec 6, 2026 7:00 AM to 2:00 PM Arizona (UTC-7)
const WINDOW = {
  isOn: true,
  starts: "2026-12-06T14:00:00.000Z",
  ends: "2026-12-06T21:00:00.000Z",
};

describe("isCampaignActive", () => {
  it("is off when the switch is off, even inside the window", () => {
    expect(isCampaignActive({ ...WINDOW, isOn: false }, new Date("2026-12-06T17:00:00Z"))).toBe(false);
  });

  it("is on inside the window", () => {
    expect(isCampaignActive(WINDOW, new Date("2026-12-06T17:00:00Z"))).toBe(true);
  });

  it("starts exactly at the start time", () => {
    expect(isCampaignActive(WINDOW, new Date("2026-12-06T14:00:00Z"))).toBe(true);
    expect(isCampaignActive(WINDOW, new Date("2026-12-06T13:59:59Z"))).toBe(false);
  });

  it("ends exactly at the end time", () => {
    expect(isCampaignActive(WINDOW, new Date("2026-12-06T20:59:59Z"))).toBe(true);
    expect(isCampaignActive(WINDOW, new Date("2026-12-06T21:00:00Z"))).toBe(false);
  });

  it("runs open-ended when no dates are set", () => {
    expect(isCampaignActive({ isOn: true }, new Date("2030-01-01T00:00:00Z"))).toBe(true);
  });
});

describe("pickActiveCampaign", () => {
  it("returns the first active campaign or null", () => {
    const a = { id: "a", isOn: false };
    const b = { id: "b", ...WINDOW };
    expect(pickActiveCampaign([a, b], new Date("2026-12-06T17:00:00Z"))?.id).toBe("b");
    expect(pickActiveCampaign([a, b], new Date("2026-12-07T17:00:00Z"))).toBeNull();
  });
});

describe("parseLanes", () => {
  it("splits on commas and new lines and trims", () => {
    expect(parseLanes("Local Outreach, Church Planting,\nGlobal ,, ")).toEqual([
      "Local Outreach",
      "Church Planting",
      "Global",
    ]);
  });

  it("returns [] for empty input", () => {
    expect(parseLanes(null)).toEqual([]);
  });
});
