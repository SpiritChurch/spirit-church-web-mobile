/**
 * Sunday ordering for the home "Your next step" cards. The first card is the
 * big featured one. Times are Arizona time and match the Planning Center
 * order (12/13): services 9:00 and 10:45, sermon starts 22 minutes in.
 *
 *  - 10 minutes before each service, "New Here?" is featured.
 *  - 20 minutes into the sermon, "I Said Yes" is featured, until the next
 *    service's New Here window (or the end of Sunday).
 *  - Any other time, the Webflow sort order is used as is.
 */

export const SUNDAY_SERVICE_STARTS = [9 * 60, 10 * 60 + 45]; // minutes after midnight
export const SERMON_START_OFFSET = 22;
export const NEW_HERE_LEAD = 10;
export const SAID_YES_AFTER_SERMON_START = 20;

const NEW_HERE = /new here/i;
const SAID_YES = /said .*yes/i;

type Focus = "new-here" | "said-yes" | null;

function phoenixClock(now: Date): { weekday: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Phoenix",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "0";
  return { weekday: get("weekday"), minutes: parseInt(get("hour"), 10) * 60 + parseInt(get("minute"), 10) };
}

export function sundayFocus(now: Date = new Date()): Focus {
  const { weekday, minutes } = phoenixClock(now);
  if (weekday !== "Sun") return null;
  const marks: { at: number; focus: Focus }[] = SUNDAY_SERVICE_STARTS.flatMap((start) => [
    { at: start - NEW_HERE_LEAD, focus: "new-here" as const },
    { at: start + SERMON_START_OFFSET + SAID_YES_AFTER_SERMON_START, focus: "said-yes" as const },
  ]).sort((a, b) => a.at - b.at);
  let focus: Focus = null;
  for (const mark of marks) if (minutes >= mark.at) focus = mark.focus;
  return focus;
}

/** Steps in display order: the featured step first, the rest in sort order. */
export function orderNextSteps<T extends { title: string }>(steps: T[], now: Date = new Date()): T[] {
  const focus = sundayFocus(now);
  const pattern = focus === "new-here" ? NEW_HERE : focus === "said-yes" ? SAID_YES : null;
  const index = pattern ? steps.findIndex((s) => pattern.test(s.title)) : -1;
  if (index <= 0) return steps;
  return [steps[index], ...steps.slice(0, index), ...steps.slice(index + 1)];
}
