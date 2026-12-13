import { describe, it, expect } from "vitest";
import { orderNextSteps, sundayFocus } from "../next-step-order";

const steps = [{ title: "New Here?" }, { title: 'I Said "Yes" to Jesus' }, { title: "Get Baptized" }];
// Arizona is UTC-7 all year. Dec 13 2026 is a Sunday.
const az = (hhmm: string, day = "2026-12-13") => new Date(`${day}T${hhmm}:00-07:00`);

describe("sundayFocus", () => {
  it("follows the Sunday service times", () => {
    expect(sundayFocus(az("08:49"))).toBeNull();
    expect(sundayFocus(az("08:50"))).toBe("new-here");
    expect(sundayFocus(az("09:41"))).toBe("new-here");
    expect(sundayFocus(az("09:42"))).toBe("said-yes");
    expect(sundayFocus(az("10:35"))).toBe("new-here");
    expect(sundayFocus(az("11:27"))).toBe("said-yes");
    expect(sundayFocus(az("18:00"))).toBe("said-yes");
  });

  it("does nothing on other days", () => {
    expect(sundayFocus(az("09:42", "2026-12-14"))).toBeNull();
  });
});

describe("orderNextSteps", () => {
  it("puts Said Yes first after the sermon and keeps the rest in order", () => {
    expect(orderNextSteps(steps, az("09:45")).map((s) => s.title)).toEqual([
      'I Said "Yes" to Jesus',
      "New Here?",
      "Get Baptized",
    ]);
  });

  it("keeps the Webflow order otherwise", () => {
    expect(orderNextSteps(steps, az("12:00", "2026-12-15"))).toEqual(steps);
  });
});
