# Sermon Notes — Development

## Overview

Live in-person note-taking feature. Users follow the message outline pulled from a Google Doc via Webflow CMS, tap to add quick notes, and can view, edit, copy, or share their notes.

## Key Files

| File | Purpose |
| ---- | ------- |
| `app/(tabs)/notes/page.tsx` | Server page — fetches message from Webflow, renders SermonHeader + NotesClient |
| `lib/webflow.ts` → `getLatestMessage()` | Fetches latest message item, resolves speaker, pulls Google Doc notes |
| `components/notes/NotesClient.tsx` | Client shell — owns `freeNotes` + `chunkNotes` state (localStorage-backed via `lib/notesStorage.ts`, keyed per `messageId`), wires all child components |
| `components/notes/SermonOutline.tsx` | Renders Google Doc lines; handles text selection → quick note |
| `components/notes/NoteEditor.tsx` | My Notes textarea + include-sermon toggle + copy/share actions |
| `components/notes/FloatingNoteButton.tsx` | Green FileText FAB — opens Notes modal |
| `components/notes/MyNotesModal.tsx` | 3/4-screen bottom sheet modal wrapping NoteEditor |
| `components/notes/SermonHeader.tsx` | Title, speaker, date display at top of page; accepts `eyebrow` prop (defaults to "Today's Message", set to "Past Message" on past-entry pages) |
| `components/notes/InlineNoteChunk.tsx` | Renders one outline chunk and its note box. The box is that section's note: it shows the saved note, edits it in place, and "Remove note" clears it |
| `lib/notesFormat.ts` | Turns the Doc's Markdown lines into blocks (scripture, heading, question, numbered point, paragraph, list). `++word++` in a line is a fill-in-the-blank word (`Run.blank`); never inside scripture |
| `lib/notesBlanks.ts` | Reads which words are underlined in the Doc's HTML export and wraps each one in `++word++` in its Markdown line. Server-side, called from `lib/webflow.ts` |
| `components/notes/BlankInput.tsx` | One fill-in-the-blank word: a short text box in the line of text. Also the two contexts that give it its saved value and its place in the message |
| `lib/chunkNotes.ts` | Small pure helpers for section notes: `withChunkNote` (replace one section's note), `hasText`, `notesSignature` (tells a real edit from the page being shown again) |
| `components/notes/NotesTabs.tsx` | "Today's Message" / "Past Messages" pill tab bar, active state driven by `usePathname()` |
| `components/notes/PastMessagesList.tsx` | Lists all saved-notes records, this week's message included (2026-12-19), tap to view, trash icon to delete; empty state when none exist |
| `lib/notesStorage.ts` | localStorage read/write/list/delete helpers, keyed `sermon-notes:{messageId}` |
| `lib/notesSync.ts` | Keeps localStorage and the person's MySpirit profile in step (push, pull, first-sign-in upload, delete everywhere, merged Past Messages list). See `docs/Development/auth.md` |
| `components/notes/MySpiritSyncCard.tsx` | Sign-in invitation or "Saved to MySpirit" status above the notes |
| `app/(tabs)/notes/past/page.tsx` | Server page — renders `NotesTabs` + `PastMessagesList` |
| `app/(tabs)/notes/past/[id]/page.tsx` | Client page — loads a saved record by id from `lib/notesStorage.ts`, renders `SermonHeader` (Past Message eyebrow) + `NotesClient`, redirects to `/notes/past` if the id isn't found |
| `components/nav/BottomNav.tsx` | Fixed bottom nav (will-change-transform applied for scroll stability) |

## Webflow CMS

- **Collection:** Messages (`68ae1c452c9ac726c7a745fd`)
- **Notes field:** `sermon-notes-download` (Link field — Google Docs URL)
- **Sort:** `lastUpdated` descending so draft items appear
- **Speaker:** resolved via reference to Speakers collection (`68ae1c452c9ac726c7a74691`)
- **Google Doc export:** fetched server-side at `https://docs.google.com/document/d/{id}/export?format=md` (falls back to `format=txt`), and a second time as `format=html` only to learn which words are underlined (fill-in-the-blank words). The Doc must be shared "anyone with the link can view"

## Architecture Notes

- Message items can remain **draft** in Webflow — the app fetches by `lastUpdated` so unpublished notes still appear. Publish the item later after adding the video.
- Notes state lives in `NotesClient` as two separate values: `freeNotes: string` (the freeform textarea) and `chunkNotes: string[]` (one entry per outline chunk, indexed by position). As of the notes-history session, both are backed by per-message `localStorage` (`lib/notesStorage.ts`, key `sermon-notes:{messageId}`) — notes now survive full browser close/reopen, not just tab navigation. `NotesClient` is generalized to accept any `messageId`/`title`/`speaker`/`date`/`outlineLines`, so the same component renders both `/notes` (today's message) and `/notes/past/[id]` (a saved past message). When both `freeNotes` and every entry of `chunkNotes` are empty, the record's localStorage key is deleted outright rather than left behind as an empty record.
- **A section's note box is its note (2026-12-19).** `InlineNoteChunk`'s textarea is controlled by `chunkNotes[i]`: every keystroke replaces that section's note (`withChunkNote`), so it is on the phone at once and nothing is lost by leaving the page with the box still open. A section that already has a note shows its box open with the note in it, on today's page and on a past message, with no animation. "Remove note" clears that section's note and offers Undo for 6 seconds. Before this, a note was only copied into `chunkNotes` when the box lost focus, was appended rather than replaced, and was never drawn again, so notes looked lost after leaving the page.
- **Only a real edit is written.** `NotesClient` keeps a signature of the notes as last saved or loaded (`notesSignature`) and writes only when the notes differ from it. A write stamps a new `updatedAt`, and the copy with the latest stamp wins on every phone, so a re-render with new props must never count as an edit. (Until 2026-12-19, opening a past message re-saved it with a fresh stamp as soon as the sign-in state settled, which let an older copy on one phone overwrite newer notes in MySpirit.)
- **Fill-in-the-blank words (2026-12-19).** Whoever writes the notes underlines a word in the Google Doc. Google's Markdown export drops underlines (tested: bold and italic survive, underline and highlight do not), so `fetchGoogleDocLines` also reads the Doc as HTML, `extractUnderlined` finds the underlined stretches (by CSS class in the public export, by inline style in the Drive API export), and `applyUnderlines` wraps each one in `++word++` in the matching Markdown line. The mark lives in the line itself, so it is snapshotted into the saved record with the rest of the outline and a past message keeps its blanks. `parseInline` turns the marks into `Run.blank`, `toBlocks` numbers them per chunk (`blankIndex`), and `BlankInput` draws a text box in the line. What a person types is saved in the record as `blanks: string[]`, one entry per blank in reading order across the whole message (the same positional scheme as `chunkNotes`), synced to MySpirit with everything else. Rules: scripture never gets a blank (the server skips scripture lines and the parser strips the flag as a second guard); links are skipped (Google underlines them); a line is only changed when it reads back with the same words and the blank in the same place, otherwise it is left alone; a `++` someone types in the Doc is escaped so it never becomes a blank by accident. Nothing is marked wrong: a blank that holds the word (case, edge punctuation and curly quotes ignored, `isBlankAnswer`) just loses its tint. Copy and Share show what the person typed, or `_____`, never the answer (`plainLines`).
- `NoteEditor` and `MyNotesModal` share both state values — edits in the modal reflect everywhere.
- When sharing with "Include full message notes" on, `chunkNotes[i]` appears directly after chunk `i` in the output (prefixed with `> `). Without the toggle, all chunk notes + freeform notes are concatenated under `── Freeform Notes ──`.

## Sunday Time-Gate

**Planned but not yet implemented.** Design:
- Show current message starting Sunday 6:00 AM `America/Phoenix` (UTC-7, no DST)
- Keep visible all week until the following Sunday at 6:00 AM
- Match by a `Sermon Date` field (Date type) to be added to the Messages collection
- Logic runs server-side in `getLatestMessage()` — compute the most recent Sunday-at-6AM window, fetch the item whose date matches

## Recent Sessions

### Session 18 (2026-12-19) — Fill-in-the-blank words; bigger numbered points

**Goal:** Brad: "Can we do fill in the blank? ... Maybe an underline on a point?" He chose typing the word in over tap-to-reveal, added that an underline in scripture must never become a blank, and asked for the points' text to be bigger.

- How the writer marks a blank: underline the word in the notes Google Doc. Tested first with a throwaway Doc: the Markdown export the app reads drops underline, the HTML export keeps it, so the Doc is read a second time as HTML just for that (`lib/notesBlanks.ts`, wired in `fetchGoogleDocLines`). If the second read fails the notes load as before, without blanks.
- The underlined word becomes `++word++` in its line. `lib/notesFormat.ts` parses it into a blank run (style kept, one run per blank), strips it from scripture, and numbers blanks per chunk. Headings and questions carry `runs` only when they hold a blank.
- `BlankInput`: an `<input>` in the line of text, sized to the word (4 to 40 characters wide), never under 16px so iPhone does not zoom, no autocorrect or autocapitalize, Enter closes the keyboard. Its underline hangs 2px below its box so a line with a blank is exactly as tall as one without (measured). The tab bar hides while it has focus (`useKeyboardOpen` already covers text inputs).
- Saving: `blanks` on `SavedNotesRecord`, `notesSignature` takes a third argument (same result as before when no blank is filled, so old records are not re-stamped), `NotesClient` owns the state and passes it down through `SermonOutline` (context) and into `NoteEditor` for the share text.
- Numbered points: 22px bold text in the brightest ink beside a 34px number (was 16px regular beside a 26px number). A whole line typed in bold that starts with a number (`**1\. Release the Picture**`, how the writers type their points) is now a numbered point too: `boldPoint` in `lib/notesFormat.ts`. Before, such a line was a "question" (19px bold, number inside the text), so the first pass at bigger points did not touch the real ones. The older `**1:** text` shape still works, and plain `1\. text` (escaped dot) is accepted.
- The Add note motion (`open()` / `close()` in `InlineNoteChunk`) is untouched.
- Tests: 105 pass (was 77): `lib/__tests__/notesBlanks.test.ts` (14, with a fixture shaped like the real public export: class-based styles, named entities), plus blanks in `notesFormat.test.ts` and `chunkNotes.test.ts`. Headless Chromium on a production build: 5 blanks drawn and none in scripture even with a mark there, typing saves per keystroke, right word settles, reload and Past Messages keep the words, editing on a past message works, a second phone gets the words from a fake MySpirit and pushes nothing back, an old record without `blanks` is not re-stamped, focus does not move the line, both themes. Run again on this Sunday's real outline ("My Perfect Picture", the Doc's own Markdown with the four words marked): points 1 and 2 draw as numbered points at 22px, 4 blanks and none in scripture, typed words save, reload and Past Messages keep them, share text reads right.
- Headless testing note: in Playwright's phone emulation, two taps on the same spot less than about 400 ms apart read as a double tap and the typing after the second is dropped. Pause 600 ms between taps in scripts. It is the emulator, not the app.
- Real export check (2026-12-19): the four words (Picture, Piece, perfect, whole) are underlined in this Sunday's Doc. Its public Markdown export is byte-for-byte what it was before the underlines, so the app on `main` shows nothing new until this merges. Its public HTML export (fetched through a browser, saved with a matching SHA-256) run through `extractUnderlined` and `applyUnderlines` marks exactly those four words, none in scripture, and points 1 and 2 parse as numbered points. In that export an underlined word is a span with two classes (`c6 c0`), one of which carries `text-decoration:underline`; other classes carry `text-decoration:none`.
- Not tested: a real iPhone. The Vercel preview cannot be opened without a Vercel sign-in, so the first look at the deployed page with real blanks is after go-live.

**Files:** `lib/notesBlanks.ts` (new), `components/notes/BlankInput.tsx` (new), `lib/notesFormat.ts`, `lib/webflow.ts`, `lib/chunkNotes.ts`, `lib/notesStorage.ts`, `components/notes/NotesClient.tsx`, `SermonOutline.tsx`, `InlineNoteChunk.tsx`, `NoteEditor.tsx`, `MyNotesModal.tsx`, `app/globals.css`, tests.

### Session 17 (2026-12-19) — Saved section notes show in their boxes; only real edits are written

**Goal:** Brad: "when I leave a note and go to past messages - those notes aren't there anymore." Reproduced on the live app: the message was listed and the record held his notes, but no saved section note was drawn anywhere on the page (0 of 25 boxes had text).

- Cause: `InlineNoteChunk` received `savedNote` and never used it. A note lived in the box's own state until the page was left, was copied into `chunkNotes` only when the box lost focus (appended, so editing a note saved a second copy under the first), and after that existed only in the Copy and Share text.
- Fix: the box is now the note. The textarea shows and edits `chunkNotes[i]` directly, saving on every keystroke. Sections with a note open their box at load with no motion. "Notes saved" shows once when a changed note is left. "Remove note" clears the section's note and shows "Note removed" with Undo. The Add note motion from Session 16 is untouched: `open()` and `close()` only lost the old private text state.
- Tapping straight into a box that is already showing is the browser's own focus and scroll, the same as the Additional Notes box. Only the Add note button uses the app's scroll.
- Second fix found on the way: opening a past message re-saved it with a new `updatedAt` once the sign-in state settled (the page set the record again, which gave `NotesClient` a new `outlineLines` array, which its save effect took for an edit). With two phones, or Safari and the home-screen app, an older copy could be stamped newest and pushed over newer notes in MySpirit. `NotesClient` now writes only when the notes differ from what was last saved or loaded (`notesSignature`), and the past page keeps the record it already has.
- `NotesClient` loads this phone's copy in a layout effect so saved notes are in place on the first paint where possible. Outline chunks are memoized and `InlineNoteChunk` is `memo`, so typing re-renders one section.
- Tests: `lib/__tests__/chunkNotes.test.ts` (11 tests). Headless Chromium on a production build with a fake MySpirit: type and leave by the Past Messages tab without leaving the box, note is listed and in its box; edit replaces; reload keeps; Remove and Undo; another phone gets the notes in their boxes on both pages; an older local copy takes MySpirit's newer one and pushes nothing; opening a message writes nothing. Not tested on an iPhone.
- Sign-in return (Rock side, same day): Rock only sends people back to trusted hosts after sign-in, so `app.spiritchurch.co` was added to the External Website site's "Allowed Redirect Domain(s)". See `docs/Development/auth.md`.

### Session 16 (2026-12-19) — Past Messages includes this week's message; no zoom on note boxes

**Goal:** Brad found it confusing that notes taken on this week's message didn't appear under Past Messages until the next message replaced it.

- `/notes/past` no longer excludes the current message, so a message is listed as soon as a note is taken on it. The page no longer fetches the latest message just to exclude it.
- Empty state now reads "Notes you take will show up here."
- Add note box (`InlineNoteChunk` + `lib/noteMotion.ts`), final design after six tries the same day: **on iPhone the app makes the one scroll that brings the box above the keyboard, inside the tap, and tells Safari to stay out of it.** The tap lays the box out at full size (`flushSync`), focuses the real textarea with `preventScroll`, and starts one smooth scroll to the middle of the strip the keyboard will leave. The strip's height is the one measured last time the keyboard was up (`localStorage`, `noteBand:*`), or 44% of the screen the first time. When a keyboard is already up (typing in one note, tapping Add note on another) the same code aims at the real strip. Other browsers keep their own focus scroll. Near the end of the page a hidden spacer is added below the page so there is room to scroll, and `useKeyboardOpen` gives it back when the keyboard closes. What sits below the box is pushed down by the layout at once and glides to its new place with a transform (`followersOf` + `glideHome`, a UIKit-like spring as CSS `linear()`, 520 ms, cubic-bezier fallback). Two page-colored layers lie on top of the box: a wipe that slides down in step with the content below, so the box is uncovered from the top as room opens, and a veil that fades out in 260 ms. Close folds the box away in 300 ms while the keyboard drops, and a tap mid-animation carries on from what is on screen in either direction. The plus turns to an x with a slight spring, labels cross-fade, and the pill squeezes on press. Reduced motion skips all of it.
- While any text field has focus, `<html>` gets `keyboard-open` (`lib/useKeyboardOpen.ts`, mounted in `BottomNav`), and the tab bar and floating notes button slide away, then glide back when typing ends.
- What went wrong before, so nobody repeats it (from Brad's iPhone recordings, iOS 26 Safari): (1) a box that fades in from opacity 0 at the moment of focus gets the keyboard but no scroll from Safari, so it stays hidden behind the keyboard until a key is typed; (2) a hidden stand-in field that hands focus to the real box half a second later makes the page sit still under the keyboard, then move late; (3) scrolling from script on `visualViewport` resize/scroll events, re-measuring while the keyboard moves, made the page go up, down, up and settle in a different place each time; (4) leaving the scroll to Safari (plain `focus()`) looked right on the first open, but Safari moves by sliding the visual viewport, and on iOS 26 the second open was thrown back to its start 0.45 s in and the tab bar did not return after the keyboard closed; (5) a safety check that added `visualViewport.offsetTop` to the visible area pulled the page back down 181 px a second after Safari had centered the box, because WebKit already measures boxes from the top of what is showing. Measure only through `bandFor()`. On iOS 26 the bottom of `visualViewport` sits just above Safari's floating address pill, so a box inside it is clear of the pill and the keyboard's toolbar. `revealIfHidden` is only a safety net: it looks at 0.6, 1.1 and 1.7 s, never acts while anything is still moving, scrolls at most once, and stands down as soon as the person touches the page or types.
- No iPhone can be attached to a cloud session, so `lib/motionDebug.ts` puts the real numbers on screen: open `/notes?motion=1`, record the screen, and every frame shows scroll position, visual viewport offset and height, and where the note box is, with a timestamped log of taps, focus changes and scrolls (`?motion=0` turns it off; it is off for everyone else). Tests for the measuring: `lib/__tests__/noteMotion.test.ts`.
- Note boxes (`NoteEditor`, `InlineNoteChunk`) now use 16px text. iPhone Safari zooms the page into any text box under 16px when it's tapped.

### Session 15 (2026-12-15) — Notes save to MySpirit when signed in (OW-1334)

**Goal:** Notes lived only in the phone's browser storage: lost on a new phone or a cleared browser, and Safari can clear storage for a site not opened in 7 days (a Sunday-to-Sunday gap). Save them to the signed-in person's MySpirit (Rock) profile instead, the way the Daily Bible journal and highlights already work.

- New `lib/mySpirit.ts`, `lib/useMySpirit.ts`, `lib/notesSync.ts`, `components/notes/MySpiritSyncCard.tsx` (details in `docs/Development/auth.md`).
- `NotesClient`: localStorage is still written first on every change (offline-safe). When signed in, it uploads anything taken before sign-in or offline (once per page load), pulls this message (another phone's newer copy wins), and saves to MySpirit 1.5 s after the last change, and right away when the phone locks or the page closes. Signing in never counts as an edit, so it can't overwrite a newer copy from another phone.
- `PastMessagesList`: signed in, lists this phone's notes and MySpirit's together; delete asks first and removes from both.
- `/notes/past/[id]`: a message saved only in MySpirit (taken on another phone) loads from there.
- Rock stores one private note per person per message holding the whole record (outline included, so past messages render exactly as they were taken) and keeps whichever copy has the later `updatedAt`. The first save of a message records one "Took Notes" interaction for the Church Health dashboard.
- Tests: `lib/__tests__/notesSync.test.ts` (fake Rock: push once, newer wins both ways, delete when emptied, 401, first-sign-in upload, merged list, UTF-16LE encoding). Also run once against live Rock from app.spiritchurch.co in a browser (save, newer copy from another device, list, delete; test data removed).

**Not testable on previews:** Vercel preview URLs aren't in Rock's CORS list, so previews always show the signed-out card. Test sign-in on app.spiritchurch.co after merge.

---

### Session 14 (2026-12-13) — Formatted notes (Option A, Protea & Aloe)

**Goal:** Notes rendered flat because the Google Doc was fetched as plain text. Keep the Doc's bold text and give headings, scripture and numbered points real styles.

- `lib/webflow.ts` `fetchGoogleDocLines` now tries `export?format=md` first, then falls back to `format=txt`.
- New `lib/notesFormat.ts` parses Markdown runs and classifies lines: scripture (`**Book 1:2 (NIV) - 2** text`) → card with reference label and superscript verse numbers; bold ALL CAPS line → heading; other all-bold line → question; `**1:** text` → numbered point; bold words → accent color. Plain-text lines (old saved notes) keep the old heuristics. Tests in `lib/__tests__/notesFormat.test.ts`.
- Shared/copied notes use `plainText()` so no `**` shows up.
- Outline no longer sits in one white card; Add note is a small pill.
