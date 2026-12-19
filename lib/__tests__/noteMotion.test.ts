import { describe, expect, it } from "vitest";
import { bandFor, expectedBandHeight, scrollNeeded } from "@/lib/noteMotion";

// Numbers measured from a screen recording on an iPhone (iOS 26 Safari,
// 2026-12-19). Above the keyboard 387 px of page shows. Safari had lifted
// the note box 181 px and centered it there, at 127 to 259 from the top of
// what was showing, and reported visualViewport.offsetTop = 181.
const iphone = { innerHeight: 760, height: 387, scale: 1 };
const centered = { top: 127, bottom: 259 };

describe("bandFor", () => {
  it("is null with no keyboard up", () => {
    expect(bandFor({ ...iphone, height: 760, offsetTop: 0, webkit: true })).toBeNull();
    // iOS 26 leaves a small mismatch behind after the keyboard closes.
    expect(bandFor({ ...iphone, height: 736, offsetTop: 24, webkit: true })).toBeNull();
  });

  it("is null while pinch-zoomed", () => {
    expect(bandFor({ ...iphone, scale: 2, offsetTop: 0, webkit: true })).toBeNull();
  });

  it("starts at 0 on iPhone however far Safari slid the view", () => {
    expect(bandFor({ ...iphone, offsetTop: 181, webkit: true })).toEqual({ top: 0, bottom: 387 });
  });

  it("starts at offsetTop in other engines", () => {
    expect(bandFor({ ...iphone, offsetTop: 181, webkit: false })).toEqual({ top: 181, bottom: 568 });
  });
});

describe("scrollNeeded", () => {
  const band = { top: 0, bottom: 387 };

  it("leaves alone a box Safari has just centered (the pull-back bug)", () => {
    const onIphone = bandFor({ ...iphone, offsetTop: 181, webkit: true })!;
    expect(scrollNeeded(centered, onIphone)).toBe(0);
    // The same moment in an engine that measures from the layout viewport.
    const elsewhere = bandFor({ ...iphone, offsetTop: 181, webkit: false })!;
    expect(scrollNeeded({ top: 127 + 181, bottom: 259 + 181 }, elsewhere)).toBe(0);
  });

  it("leaves alone any box that is fully showing, centered or not", () => {
    expect(scrollNeeded({ top: 20, bottom: 152 }, band)).toBe(0);
    expect(scrollNeeded({ top: 240, bottom: 372 }, band)).toBe(0);
  });

  it("centers a box that is cut off by the keyboard", () => {
    // Opened at 364 to 496: the bottom is behind the keyboard.
    const by = scrollNeeded({ top: 364, bottom: 496 }, band);
    expect(by).toBe(237);
    expect(scrollNeeded({ top: 364 - by, bottom: 496 - by }, band)).toBe(0);
    // Lands on the middle of the strip, to the nearest pixel.
    expect(Math.abs((364 - by + 496 - by) / 2 - 387 / 2)).toBeLessThanOrEqual(0.5);
  });

  it("centers a box that is cut off at the top", () => {
    expect(scrollNeeded({ top: -40, bottom: 92 }, band)).toBe(-167);
  });

  it("shows the top of a box too tall to fit", () => {
    const short = { top: 0, bottom: 120 };
    expect(scrollNeeded({ top: 200, bottom: 332 }, short)).toBe(188);
    // Top already showing with room to type: leave it.
    expect(scrollNeeded({ top: 12, bottom: 144 }, short)).toBe(0);
  });
});

describe("expectedBandHeight", () => {
  const phone = { screenLong: 874, screenShort: 402, portrait: true };

  it("estimates close to what was measured on a real phone (387)", () => {
    const h = expectedBandHeight({ ...phone, remembered: null });
    expect(Math.abs(h - 387)).toBeLessThan(20);
  });

  it("uses the height seen last time", () => {
    expect(expectedBandHeight({ ...phone, remembered: 352 })).toBe(352);
  });

  it("ignores a remembered height that can't be right", () => {
    const estimate = expectedBandHeight({ ...phone, remembered: null });
    expect(expectedBandHeight({ ...phone, remembered: 12 })).toBe(estimate);
    expect(expectedBandHeight({ ...phone, remembered: 2000 })).toBe(estimate);
  });

  it("places a box fully in view even when the estimate is well off", () => {
    // Aim with the estimate, then check against strips 80 px shorter and taller.
    const aim = { top: 0, bottom: expectedBandHeight({ ...phone, remembered: null }) };
    const by = scrollNeeded({ top: 500, bottom: 632 }, aim);
    const placed = { top: 500 - by, bottom: 632 - by };
    for (const real of [307, 387, 467]) {
      expect(scrollNeeded(placed, { top: 0, bottom: real })).toBe(0);
    }
  });

  it("is shorter in landscape", () => {
    expect(expectedBandHeight({ ...phone, portrait: false, remembered: null })).toBeLessThan(150);
  });
});
