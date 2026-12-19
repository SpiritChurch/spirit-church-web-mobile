/**
 * Motion helpers for the Add note box (InlineNoteChunk).
 *
 * The hard part on iPhone is the keyboard: Safari only opens it when a text
 * box is focused inside the tap itself, and it then scrolls the page on its
 * own. If the box is still growing at that moment, the two motions fight.
 * So the tap focuses a tiny stand-in field placed where the note box will
 * be (the keyboard starts sliding up right away, and Safari scrolls to the
 * right spot), the box springs open, and focus moves to the real box once
 * it has room. The keyboard stays up through the hand-off.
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
export const CLOSE_MS = 300;
export const CLOSE_EASING = "cubic-bezier(0.4, 0, 0.2, 1)";

/**
 * Focus a stand-in field over the spot where the box will open, so the keyboard opens inside the tap.
 * If the person starts typing before the hand-off, onType fires right away
 * so the real box can take over without losing a letter.
 */
export function openKeyboardAt(
  box: { top: number; left: number; width: number; height: number },
  onType: (text: string) => void,
): { take: () => string; remove: () => void } {
  const proxy = document.createElement("input");
  proxy.type = "text";
  proxy.setAttribute("aria-hidden", "true");
  proxy.tabIndex = -1;
  Object.assign(proxy.style, {
    position: "absolute",
    top: `${box.top}px`,
    left: `${box.left}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    caretColor: "transparent",
    opacity: "0",
    fontSize: "16px", // under 16px, iPhone zooms the page
    border: "0",
    padding: "0",
    pointerEvents: "none",
  } satisfies Partial<CSSStyleDeclaration>);
  proxy.addEventListener("input", () => onType(proxy.value), { once: true });
  document.body.appendChild(proxy);
  proxy.focus();
  return {
    take: () => {
      const text = proxy.value;
      proxy.value = "";
      return text;
    },
    remove: () => proxy.remove(),
  };
}

/**
 * Glide the page so `el` sits fully above the keyboard, with some breathing
 * room. Uses the visual viewport, which shrinks while the keyboard is up.
 */
export function revealAboveKeyboard(el: HTMLElement, margin = 24) {
  const vv = window.visualViewport;
  const rect = el.getBoundingClientRect();
  const visibleTop = vv ? vv.offsetTop : 0;
  const visibleBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
  let delta = 0;
  if (rect.bottom + margin > visibleBottom) delta = rect.bottom + margin - visibleBottom;
  else if (rect.top - margin < visibleTop) delta = rect.top - margin - visibleTop;
  if (Math.abs(delta) < 2) return;
  window.scrollBy({ top: delta, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

/**
 * Room to leave under the box. In Safari, the floating address pill sits on
 * top of the page just above the keyboard, so leave space for it too. A
 * home-screen install has no pill.
 */
function bottomMargin() {
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia?.("(display-mode: standalone)").matches;
  return standalone ? 24 : 72;
}

/**
 * Keep `el` fully in view while the keyboard slides up and settles. iPhone
 * reports the keyboard's size in steps, so this re-checks each time the
 * visible area changes, for a short while, instead of guessing a delay.
 */
export function followKeyboard(el: HTMLElement, forMs = 1400) {
  const vv = window.visualViewport;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const check = () => {
    clearTimeout(timer);
    timer = setTimeout(() => revealAboveKeyboard(el, bottomMargin()), 60);
  };
  check();
  if (!vv) return;
  vv.addEventListener("resize", check);
  vv.addEventListener("scroll", check);
  setTimeout(() => {
    vv.removeEventListener("resize", check);
    vv.removeEventListener("scroll", check);
  }, forMs);
}
