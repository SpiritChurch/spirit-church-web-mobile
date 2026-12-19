/**
 * Motion helpers for the Add note box (InlineNoteChunk).
 *
 * On iPhone the app makes the one scroll that brings a new note box above
 * the keyboard, and tells Safari to stay out of it (focus with
 * preventScroll, honored since Safari 15.5). Everywhere else the browser's
 * own focus scroll is left alone.
 *
 * Why not let Safari do it? It does, and in step with the keyboard, the
 * first time (PR 17). But Safari lifts the box by sliding the visual
 * viewport over the page, not by scrolling the page, and on iOS 26 a slid
 * view goes wrong afterwards. In the 2026-12-19 recording the second open
 * was thrown back to where it started 0.45 s in, the box left behind the
 * keyboard; and once the keyboard had closed on a slid view, the tab bar did
 * not come back. A scroll made from script moves the page itself and leaves
 * nothing slid. Those held every time (PRs 14 to 16, and that recording).
 *
 * What keeps the app's scroll from fighting the keyboard:
 *
 *   1. One scroll per open, decided inside the tap, before the keyboard
 *      moves. It aims at the strip the keyboard will leave (expectedBand):
 *      the height seen last time, or an estimate the first time. Nothing
 *      re-measures and corrects while the keyboard is moving. That loop is
 *      what made the page bounce (PR 16).
 *   2. Boxes are measured the way WebKit measures them. See bandFor():
 *      getting this wrong pulled the page back down a second after it had
 *      been placed (PR 17).
 *   3. The box is at its final size and place the instant it takes focus,
 *      so what is measured is where it will stay. The opening animation is
 *      drawn only with things that don't change that: the content below
 *      glides down with a transform, and two page-colored layers lying on
 *      top of the box (not around it) uncover it: one slides down in step
 *      with the content below, so the box is unveiled from the top exactly
 *      as room opens for it, and one fades out.
 *
 * After that there is one safety net, revealIfHidden(): a single late
 * correction if the box still ended up hidden.
 */

import { motionNote } from "./motionDebug";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Close to UIKit's default spring: quick, settles softly, no wobble. */
const SPRING_FALLBACK = "cubic-bezier(0.32, 0.72, 0, 1)";

let springCache: string | null = null;

/**
 * A spring curve as CSS linear() (Safari 17.2+, Chrome 113+), sampled from a
 * damped spring like SwiftUI's .spring(response: 0.42, dampingFraction: 0.86).
 * Falls back to a close cubic-bezier where linear() isn't supported.
 */
export function springEasing(): string {
  if (springCache) return springCache;
  const supported =
    typeof CSS !== "undefined" && CSS.supports?.("animation-timing-function", "linear(0, 1)");
  if (!supported) return (springCache = SPRING_FALLBACK);

  const response = 0.42;
  const damping = 0.86;
  const omega = (2 * Math.PI) / response;
  const zeta = damping;
  const omegaD = omega * Math.sqrt(1 - zeta * zeta);
  const duration = SPRING_MS / 1000;
  const points: string[] = [];
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * duration;
    const x =
      1 -
      Math.exp(-zeta * omega * t) *
        (Math.cos(omegaD * t) + ((zeta * omega) / omegaD) * Math.sin(omegaD * t));
    points.push((i === steps ? 1 : x).toFixed(4));
  }
  return (springCache = `linear(${points.join(", ")})`);
}

export const SPRING_MS = 520;
export const COVER_MS = 260;
export const COVER_EASING = "cubic-bezier(0.2, 0, 0, 1)";
export const CLOSE_MS = 300;
export const CLOSE_EASING = "cubic-bezier(0.4, 0, 0.2, 1)";

/**
 * Everything on the page that sits after `el` and so moves when `el` changes
 * height: its later siblings, its parent's later siblings, and so on up.
 * Fixed bars don't move with the page, so they're left out. Stops once it is
 * well below the screen; what is further down is never seen moving.
 */
export function followersOf(el: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = [];
  const limit = window.innerHeight * 2.5;
  for (let node: HTMLElement | null = el; node && node !== document.body; node = node.parentElement) {
    for (let sib = node.nextElementSibling; sib; sib = sib.nextElementSibling) {
      if (!(sib instanceof HTMLElement)) continue;
      if (sib.getClientRects().length === 0) continue; // scripts, hidden things
      if (getComputedStyle(sib).position === "fixed") continue;
      if (sib.getBoundingClientRect().top > limit) return out;
      out.push(sib);
    }
  }
  return out;
}

/** How far a gliding element is from its resting place right now, in px. */
export function currentShift(el: HTMLElement | undefined): number {
  if (!el) return 0;
  const t = getComputedStyle(el).transform;
  return t && t !== "none" ? new DOMMatrixReadOnly(t).m42 : 0;
}

/** Glide elements from `fromY` px away back to where the layout has them. */
export function glideHome(els: HTMLElement[], fromY: number): Animation[] {
  if (!fromY) return [];
  const easing = springEasing();
  return els.map((el) =>
    el.animate([{ transform: `translateY(${fromY}px)` }, { transform: "translateY(0)" }], {
      duration: SPRING_MS,
      easing,
    }),
  );
}

/**
 * Slide the page-colored wipe down off the box, in step with glideHome().
 * `hiddenFrom` is how much of the box is already showing, `full` its height.
 */
export function wipeDown(wipe: HTMLElement, hiddenFrom: number, full: number): Animation {
  return wipe.animate(
    [{ transform: `translateY(${hiddenFrom}px)` }, { transform: `translateY(${full}px)` }],
    { duration: SPRING_MS, easing: springEasing() },
  );
}

/** iPhone and iPad. Every browser there is WebKit. */
const isAppleTouch = () =>
  typeof CSS !== "undefined" && CSS.supports?.("-webkit-touch-callout", "none") === true;

/** A keyboard is at least this tall; Safari's own bars are shorter. */
const KEYBOARD_MIN = 120;
/** Air wanted above and below the box. */
const EDGE = 12;
/** Of a box too tall to fit, this much from its top is enough to type in. */
const FIRST_LINES = 56;

export interface Band {
  top: number;
  bottom: number;
}

/**
 * The strip left showing above an on-screen keyboard, in the coordinates
 * getBoundingClientRect() uses. Pure, so the numbers can be unit tested.
 *
 * The trap: WebKit measures boxes from the top of what is *showing* (the
 * visual viewport), so on iPhone the strip always starts at 0. Chrome and
 * Firefox measure from the layout viewport, so there it starts at
 * visualViewport.offsetTop (WebKit bug 257375). When Safari lifts a focused
 * box above the keyboard it does so by sliding the visual viewport, so
 * offsetTop becomes the distance it moved, and adding it on iPhone makes a
 * box Safari has just centered look hidden by exactly that distance.
 *
 * Returns null when no keyboard is up, or the page is pinch-zoomed.
 */
export function bandFor(v: {
  innerHeight: number;
  height: number;
  offsetTop: number;
  scale: number;
  webkit: boolean;
}): Band | null {
  if (v.scale > 1.01) return null;
  if (v.innerHeight - v.height < KEYBOARD_MIN) return null;
  const top = v.webkit ? 0 : v.offsetTop;
  return { top, bottom: top + v.height };
}

/** iPhone, in any browser: the one place the app does the scroll itself. */
export const isIPhone = () =>
  typeof navigator !== "undefined" && /iPhone|iPod/.test(navigator.userAgent) && isAppleTouch();

/**
 * How tall the strip above the keyboard will be on an iPhone, asked before
 * the keyboard is up. Pure. `remembered` is what was measured last time;
 * without it, a share of the screen that fits every current iPhone closely
 * enough to place a note box (measured: 387 of 874 on a 6.3 inch phone, and
 * a box stays fully in view even if this is off by 200).
 */
export function expectedBandHeight(v: {
  remembered: number | null;
  screenLong: number;
  screenShort: number;
  portrait: boolean;
}): number {
  const { remembered } = v;
  if (remembered && remembered >= 80 && remembered < v.screenLong) return Math.round(remembered);
  return Math.round(v.portrait ? v.screenLong * 0.44 : v.screenShort * 0.3);
}

/** The keyboard's height differs by orientation and in the home-screen app. */
function bandKey(): string {
  const portrait = window.innerHeight >= window.innerWidth;
  const standalone = (navigator as { standalone?: boolean }).standalone === true;
  return `noteBand:${portrait ? "portrait" : "landscape"}:${standalone ? "app" : "browser"}`;
}

/** Keep the real height of the strip for next time. */
export function rememberBand(band: Band) {
  try {
    window.localStorage.setItem(bandKey(), String(Math.round(band.bottom - band.top)));
  } catch {
    // Private mode: the estimate is used again next time.
  }
}

/** The strip to aim at on an iPhone whose keyboard isn't up yet. */
export function expectedBand(): Band {
  let remembered: number | null = null;
  try {
    remembered = Number(window.localStorage.getItem(bandKey())) || null;
  } catch {
    // No storage: estimate.
  }
  const height = expectedBandHeight({
    remembered,
    screenLong: Math.max(window.screen.width, window.screen.height),
    screenShort: Math.min(window.screen.width, window.screen.height),
    portrait: window.innerHeight >= window.innerWidth,
  });
  return { top: 0, bottom: height };
}

/** bandFor() with this window's numbers. */
export function bandAboveKeyboard(): Band | null {
  const vv = window.visualViewport;
  if (!vv) return null;
  return bandFor({
    innerHeight: window.innerHeight,
    height: vv.height,
    offsetTop: vv.offsetTop,
    scale: vv.scale,
    webkit: isAppleTouch(),
  });
}

/**
 * How far the page has to scroll for a box to sit in the middle of the
 * strip, the place Safari itself puts it. 0 when the whole box is already
 * showing: a box that can be seen is never moved again.
 */
export function scrollNeeded(box: { top: number; bottom: number }, band: Band): number {
  const room = band.bottom - band.top;
  let by: number;
  if (box.bottom - box.top + EDGE * 2 > room) {
    // Taller than the strip: keep the top, where typing starts, in view.
    if (box.top >= band.top && box.top + FIRST_LINES <= band.bottom) return 0;
    by = box.top - (band.top + EDGE);
  } else {
    if (box.top >= band.top + EDGE && box.bottom <= band.bottom - EDGE) return 0;
    by = (box.top + box.bottom) / 2 - (band.top + band.bottom) / 2;
  }
  by = Math.round(by);
  return Math.abs(by) < 2 ? 0 : by;
}

let spacer: HTMLElement | null = null;

/**
 * Near the end of the page there isn't enough page left to scroll a box up
 * above the keyboard. Add just the missing length below the page, where it
 * can't be seen, for as long as the keyboard is up.
 */
function ensureScrollRoom(by: number) {
  if (by <= 0) return;
  const doc = document.documentElement;
  const slid = Math.abs(window.visualViewport?.offsetTop ?? 0);
  const room = doc.scrollHeight - window.innerHeight - window.scrollY - slid;
  if (room >= by) return;
  if (!spacer) {
    spacer = document.createElement("div");
    spacer.setAttribute("aria-hidden", "true");
    document.body.appendChild(spacer);
  }
  spacer.style.height = `${Math.ceil(spacer.offsetHeight + by - room + 1)}px`;
}

/**
 * The keyboard has closed: give that extra length back. If the page is
 * resting on it, ease the page down first so nothing jumps.
 */
export function releaseScrollRoom() {
  const el = spacer;
  if (!el) return;
  spacer = null;
  const doc = document.documentElement;
  const over = window.scrollY - (doc.scrollHeight - el.offsetHeight - window.innerHeight);
  if (over <= 1 || prefersReducedMotion()) return el.remove();
  window.scrollBy({ top: -over, behavior: "smooth" });
  setTimeout(() => el.remove(), 450);
}

/** One scroll of the page, eased by the browser. */
export function scrollPage(by: number) {
  ensureScrollRoom(by);
  window.scrollBy({ top: by, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

/** When the net looks, after the tap. The keyboard is up by about 450 ms. */
const LOOKS_MS = [600, 1100, 1700];
/** A look only counts if nothing moved for this long: never act mid-motion. */
const STILL_MS = 100;

/**
 * Safety net, not the main path. Once the keyboard has settled, if the box
 * is still partly hidden, center it above the keyboard with one scroll. It
 * looks a few times because a phone can report its keyboard late, but it
 * scrolls at most once and then stops for good: a check that keeps
 * correcting is what made the page bounce before. It never acts while the
 * page or the keyboard is still moving, and it stands down the moment the
 * person touches the page or types; from then on where the page sits is
 * theirs.
 * Returns a function that cancels it.
 */
export function revealIfHidden(el: HTMLElement): () => void {
  const timers: ReturnType<typeof setTimeout>[] = [];
  const cancel = () => {
    timers.forEach(clearTimeout);
    timers.length = 0;
    window.removeEventListener("touchstart", cancel);
    window.removeEventListener("wheel", cancel);
    window.removeEventListener("keydown", cancel);
  };
  const measure = () => {
    // No keyboard reported (desktop, or the phone hasn't said yet).
    const band = bandAboveKeyboard();
    return band ? { band, box: el.getBoundingClientRect() } : null;
  };
  const look = () => {
    if (document.activeElement !== el) return cancel();
    const first = measure();
    if (!first) return;
    timers.push(
      setTimeout(() => {
        if (document.activeElement !== el) return cancel();
        const now = measure();
        if (!now) return;
        const moving =
          Math.abs(now.box.top - first.box.top) > 1 ||
          Math.abs(now.band.bottom - first.band.bottom) > 1;
        if (moving) return motionNote("net: moving", el);
        rememberBand(now.band);
        const by = scrollNeeded(now.box, now.band);
        motionNote(by ? `net: scroll ${by}` : "net: ok", el);
        if (!by) return;
        cancel();
        scrollPage(by);
      }, STILL_MS),
    );
  };
  for (const ms of LOOKS_MS) timers.push(setTimeout(look, ms));
  window.addEventListener("touchstart", cancel, { passive: true });
  window.addEventListener("wheel", cancel, { passive: true });
  window.addEventListener("keydown", cancel);
  return cancel;
}
