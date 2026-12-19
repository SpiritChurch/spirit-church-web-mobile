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

### 2026-12-19 — Add note: Safari owns the scroll, the app never scrolls the page (superseded the same day, see next entry)

**Context:** Opening an inline note box on iPhone bounced or left the box behind the keyboard through four versions (height animation, fade from transparent, hidden stand-in field with a focus hand-off, script scrolling on visualViewport events). Brad asked for Apple-level motion.
**Decision:** The box is laid out at full size and the real textarea is focused inside the tap with a plain `focus()`. Safari does the one scroll, in step with the keyboard. The opening animation is drawn only with transforms on the content below and with cover layers on top of the box. See `lib/noteMotion.ts`.
**Rationale:** Safari skips its own scroll if the focused box is see-through, clipped, still changing size, or focused with `preventScroll`, and any scroll from script while the keyboard is moving fights it. Working with the system gives one motion with the system's own timing.
**Consequences:** No fade, scale or clip may ever be put on the textarea or its parents while it opens. The resting place of the box is wherever Safari puts it (about the middle of the space above the keyboard). There is no iPhone in CI, so changes here must be tried on a real phone (the Vercel preview link works for this) before going live.

### 2026-12-19 — Add note on iPhone: the app makes the one scroll, and tells Safari to stay out

**Context:** With Safari doing the scroll (entry above), Brad's recording showed the first open land well, then: (1) a second after, the page slid back down to where it started; (2) on the second open Safari itself threw its move away 0.45 s in, leaving the box behind the keyboard; (3) after the keyboard closed, the tab bar did not come back. (1) was ours: the safety check added `visualViewport.offsetTop` to the visible area, but WebKit already measures boxes from the top of what is showing (WebKit bug 257375), so a box Safari had just centered looked hidden by exactly the distance Safari had moved it (181 px), and the check "corrected" it by that much. (2) and (3) trace to how Safari moves: it slides the visual viewport over the page instead of scrolling the page, and iOS 26 mishandles a slid view afterwards (WebKit bug 297779 and Apple developer forum thread 800125 describe the family).
**Decision:** On iPhone the box takes focus with `preventScroll` (honored since Safari 15.5, WebKit bug 236584) and the app makes one smooth scroll, inside the tap, to the middle of the strip the keyboard will leave. That strip's height is remembered from the last time the keyboard was up (`localStorage`), and estimated as 44% of the screen the first time. Other browsers keep their own focus scroll. Measuring goes through `bandFor()` in `lib/noteMotion.ts`, which is unit tested with the numbers from the recording.
**Rationale:** A scroll from script moves the page itself and leaves nothing slid, and in every recording those held where they were put. Deciding it once, before the keyboard moves, avoids the fight that made the page bounce in PR 16, which came from re-measuring and correcting while the keyboard was in motion.
**Consequences:** The scroll rides alongside the keyboard instead of being driven by it, so the two are close but not locked together. The first open on a new phone aims with an estimate (a note box stays fully in view even if it is 200 px off). Near the end of the page the app adds hidden length below the page so there is room to scroll, and gives it back when the keyboard closes. There is still no iPhone in CI: open the notes page with `?motion=1` for an on-screen readout (`lib/motionDebug.ts`) and record the screen, so the next change is made from numbers.

### 2026-12-19 — A section's note box is the note: shown where it was left, saved as it is typed

**Context:** Brad left notes with Add note, went to Past Messages, and his notes were not there. They were saved (on the phone and in MySpirit), but the app never drew a saved section note again: the box kept its text only until the page was left, and copied it to the saved record only when the box lost focus, appending each time.
**Decision:** The note box under a section shows and edits that section's saved note directly. It saves on every keystroke, replaces rather than appends, and is open at load wherever a note exists. "Remove note" clears the note and offers Undo. Separately, the notes are written (and stamped as the newest copy) only when they really changed.
**Rationale:** People expect a note to stay where they wrote it. One source of truth (the saved record) removes the gap between what is on screen and what is saved, and saving as typed means leaving the page, locking the phone or closing the tab cannot lose a note. Stamping only real edits keeps "newest copy wins" honest across phones.
**Consequences:** A saved note always shows a four-line box, even for a few words. "Remove note" now deletes a saved note instead of only discarding unsaved typing, which is why it has Undo. Tapping into a box that is already showing uses the browser's own focus scroll, not the Add note motion. Notes saved by the old code that hold repeated lines (an edit saved under the original) show as they were saved and can be tidied by hand.

### 2026-12-19 — Fill-in-the-blank: underline in the Google Doc, typed in the app, never in scripture

**Context:** Brad asked for fill-in-the-blank words in the sermon notes and suggested underlining a word in the Google Doc. Asked how people should fill one in, he chose typing the word over tapping to reveal it. He then added that an underline inside scripture must not become a blank.
**Decision:** An underlined word in the notes Doc is a blank. The app reads the Doc's HTML export only to find underlines (the Markdown export drops them) and marks the word as `++word++` in its line. People type into the blank; what they type is saved with their notes (`blanks` in the record) and goes to MySpirit. Scripture never gets a blank. Links are ignored.
**Rationale:** Underline is what a writer would reach for and needs no special characters in the Doc. Carrying the mark inside the line means the saved outline keeps its blanks with no second data structure. Typing keeps people writing, which is the point of notes.
**Consequences:** The Doc is fetched twice (both cached 5 minutes). A blank is found by matching the underlined paragraph to its Markdown line; if a line cannot be matched or does not read back exactly, it shows as ordinary text rather than risk garbling the notes. Blanks are saved by position, like section notes, so reordering the Doc after people have typed moves their words. Nothing is marked wrong and there is no reveal yet for someone who missed a word; both are open to change. Underline now has a meaning in the notes Doc, so it should not be used there for emphasis.
