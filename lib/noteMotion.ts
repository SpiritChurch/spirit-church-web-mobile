/**
 * Motion helpers for the Add note box (InlineNoteChunk).
 *
 * The rule that everything here follows: on iPhone, the page scroll that
 * brings a text box above the keyboard belongs to Safari. Safari does it by
 * itself, in step with the keyboard, when a box is focused inside a tap and
 * three things are true at that moment:
 *
 *   1. the box is already at its final size and place,
 *   2. the box is not see-through (no opacity fade on it or its parents),
 *   3. focus() is called without preventScroll.
 *
 * Break any of them and Safari skips its scroll, and a scroll done from
 * script afterwards fights the keyboard and bounces. So the box is laid out
 * at full size at once, and the opening animation is drawn only with things
 * Safari's scroll doesn't look at: the content below glides down with a
 * transform, and two page-colored layers lying on top of the box (not around
 * it) uncover it: one slides down in step with the content below, so the box
 * is unveiled from the top exactly as room opens for it, and one fades out.
 */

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

/**
 * Safety net, not the main path. Once the keyboard has settled, if the box
 * is still partly hidden, center it in the space above the keyboard with one
 * scroll. It looks once (twice if the keyboard is late) and then stops for
 * good: a check that keeps re-running is what made the page bounce before.
 * Returns a function that cancels it.
 */
export function revealOnceIfHidden(el: HTMLElement): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const look = (attempt: number) => {
    if (document.activeElement !== el) return;
    const vv = window.visualViewport;
    // No keyboard reported (desktop, or the phone hasn't said yet).
    if (!vv || window.innerHeight - vv.height < 120) {
      if (attempt === 0) timer = setTimeout(() => look(1), 700);
      return;
    }
    const top = vv.offsetTop;
    const bottom = vv.offsetTop + vv.height;
    const r = el.getBoundingClientRect();
    const pad = 12;
    if (r.top >= top + pad && r.bottom <= bottom - pad) return;
    window.scrollBy({
      top: (r.top + r.bottom) / 2 - (top + bottom) / 2,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };
  timer = setTimeout(() => look(0), 1000);
  return () => clearTimeout(timer);
}
