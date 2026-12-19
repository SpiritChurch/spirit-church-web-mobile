# Decisions Log

Record key architectural and product decisions with rationale so future sessions understand _why_ things are the way they are.

## Template

### YYYY-MM-DD — Decision Title

**Context:** What situation prompted this decision?
**Decision:** What was decided?
**Rationale:** Why this approach over alternatives?
**Consequences:** What trade-offs were accepted?

## Decisions

### 2026-05-14 — Tech Stack Selection

**Context:** Starting a new mobile-first church web app from scratch.
**Decision:** Next.js 15 + React + Tailwind + shadcn/ui + Supabase.
**Rationale:** Next.js gives a fast, SEO-friendly mobile web experience with App Router. Supabase handles auth and real-time (useful for sermon notes syncing). shadcn/ui provides accessible, composable components without heavy lock-in.
**Consequences:** Requires Supabase project setup before auth or data features can be built. App Router is the default — avoid Pages Router patterns.

### 2026-12-19 — Add note: Safari owns the scroll, the app never scrolls the page

**Context:** Opening an inline note box on iPhone bounced or left the box behind the keyboard through four versions (height animation, fade from transparent, hidden stand-in field with a focus hand-off, script scrolling on visualViewport events). Brad asked for Apple-level motion.
**Decision:** The box is laid out at full size and the real textarea is focused inside the tap with a plain `focus()`. Safari does the one scroll, in step with the keyboard. The opening animation is drawn only with transforms on the content below and with cover layers on top of the box. See `lib/noteMotion.ts`.
**Rationale:** Safari skips its own scroll if the focused box is see-through, clipped, still changing size, or focused with `preventScroll`, and any scroll from script while the keyboard is moving fights it. Working with the system gives one motion with the system's own timing.
**Consequences:** No fade, scale or clip may ever be put on the textarea or its parents while it opens. The resting place of the box is wherever Safari puts it (about the middle of the space above the keyboard). There is no iPhone in CI, so changes here must be tried on a real phone (the Vercel preview link works for this) before going live.
