/**
 * On-screen numbers for tuning the Add note motion on a real iPhone.
 *
 * Safari's keyboard behavior can't be reproduced in a desktop browser, and a
 * phone's Safari can't be inspected from a cloud session, so guesses about
 * it have been wrong more than once. Opening the notes page with ?motion=1
 * turns this readout on for the tab (?motion=0 turns it off). A screen
 * recording then carries the real numbers on every frame:
 *
 *   sY  window.scrollY            o   visualViewport.offsetTop
 *   pT  visualViewport.pageTop    h   visualViewport.height
 *   i   window.innerHeight        r   top/bottom of the focused note box
 *   nv  top of the tab bar        k   1 while html has keyboard-open
 *
 * Each line starts with the milliseconds since the last Add note tap. Lines
 * ending in ">" and "." are the start and end of a run of scroll events.
 *
 * Off, it does nothing: no listeners, no elements, one boolean check.
 */

const KEY = "motionDebug";
const LOG_LINES = 12;
const BOX_LINES = 6;

let on: boolean | null = null;
let panel: HTMLPreElement | null = null;
let boxPanel: HTMLPreElement | null = null;
let watched: HTMLElement | null = null;
let t0 = 0;
const lines: string[] = [];

function enabled(): boolean {
  if (on !== null) return on;
  if (typeof window === "undefined") return false;
  try {
    const q = new URLSearchParams(window.location.search).get("motion");
    if (q === "1") window.sessionStorage.setItem(KEY, "1");
    if (q === "0") window.sessionStorage.removeItem(KEY);
    on = window.sessionStorage.getItem(KEY) === "1";
  } catch {
    on = false;
  }
  if (on) start();
  return on;
}

const n = (x: number | undefined) => (x === undefined ? "-" : String(Math.round(x)));

function snapshot(): string {
  const vv = window.visualViewport;
  const r = watched?.isConnected ? watched.getBoundingClientRect() : undefined;
  const nav = document.querySelector("nav.fixed")?.getBoundingClientRect();
  const k = document.documentElement.classList.contains("keyboard-open") ? 1 : 0;
  return (
    `sY${n(window.scrollY)} pT${n(vv?.pageTop)} o${n(vv?.offsetTop)} h${n(vv?.height)} ` +
    `i${n(window.innerHeight)} r${n(r?.top)}/${n(r?.bottom)} nv${n(nav?.top)} k${k}`
  );
}

function add(label: string) {
  const ms = String(Math.round(performance.now() - t0)).padStart(4, "0");
  lines.push(`+${ms} ${label} ${snapshot()}`);
  if (lines.length > LOG_LINES) lines.shift();
}

/** Start and end of a run of events, not every event in it. */
function run(name: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return () => {
    if (timer === undefined) add(`${name}>`);
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = undefined;
      add(`${name}.`);
    }, 120);
  };
}

function makePanel(): HTMLPreElement {
  const el = document.createElement("pre");
  el.setAttribute("aria-hidden", "true");
  el.style.cssText =
    "margin:0;padding:2px 3px;pointer-events:none;white-space:pre;overflow:hidden;" +
    "font:9px/11px ui-monospace,Menlo,monospace;color:#9f9;background:rgba(0,0,0,.78);";
  return el;
}

function start() {
  t0 = performance.now();
  panel = makePanel();
  panel.style.cssText +=
    "position:fixed;z-index:2147483647;left:2px;right:2px;" +
    "top:calc(env(safe-area-inset-top, 0px) + 2px);";
  document.body.appendChild(panel);
  boxPanel = makePanel();
  boxPanel.style.cssText += "position:absolute;z-index:1;left:6px;right:6px;bottom:8px;";

  const vv = window.visualViewport;
  vv?.addEventListener("resize", () => add("vv-resize"));
  vv?.addEventListener("scroll", run("vv-scroll"));
  window.addEventListener("scroll", run("scroll"), { passive: true });
  document.addEventListener("focusin", () => add("focusin"));
  document.addEventListener("focusout", () => add("focusout"));

  const paint = () => {
    const live = `now   ${snapshot()}`;
    if (panel) {
      // Fixed boxes hang from the layout viewport; follow the part showing.
      panel.style.transform = `translateY(${vv?.offsetTop ?? 0}px)`;
      panel.textContent = [...lines, live].join("\n");
    }
    if (boxPanel?.isConnected) boxPanel.textContent = [...lines.slice(-BOX_LINES), live].join("\n");
    requestAnimationFrame(paint);
  };
  requestAnimationFrame(paint);
}

/**
 * Record a moment in the Add note motion. Pass the note box to follow it
 * from here on; "tap" also restarts the clock. Free when the readout is off.
 */
export function motionNote(label: string, el?: HTMLElement) {
  if (!enabled()) return;
  if (el) {
    watched = el;
    // A second copy inside the box itself, in case the fixed one is off screen.
    const shell = el.closest<HTMLElement>("[data-note-shell]");
    if (shell && boxPanel && boxPanel.parentElement !== shell) shell.appendChild(boxPanel);
  }
  if (label === "tap") t0 = performance.now();
  add(label);
}
