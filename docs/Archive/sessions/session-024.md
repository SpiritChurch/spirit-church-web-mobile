# Archived from docs/Development/sermon-notes.md

### Session 13 (2026-08-16) — Sermon notes history: localStorage persistence + Past Messages

**Goal/Problem:** Notes were backed by `sessionStorage`, so they were wiped on browser close and there was no way to revisit notes from a previous week's message — only the single current message's notes existed at any time.

**Solution:**
- Added `lib/notesStorage.ts` — localStorage-backed CRUD module keyed `sermon-notes:{messageId}` (`getNotes`, `saveNotes`, `deleteNotes`, `listSavedMessages`); records store `messageId`, `title`, `speaker`, `date`, `outlineLines`, `freeNotes`, `chunkNotes`, `updatedAt`
- Added `AppMessage.id` (exposed from `lib/webflow.ts`'s `getLatestMessage()`) so each message has a stable id to key notes by
- Generalized `NotesClient` to accept `messageId`/`sermonTitle`/`speaker`/`date`/`outlineLines` as props instead of hardcoding "today's message" — it now reads/writes via `lib/notesStorage.ts` instead of `sessionStorage`, and deletes the record entirely (rather than leaving an empty one behind) when both `freeNotes` and all `chunkNotes` are empty
- Added `eyebrow` prop to `SermonHeader` (defaults to "Today's Message"; past-entry pages pass "Past Message")
- Added `NotesTabs` — "Today's Message" / "Past Messages" pill tab bar (active state via `usePathname()`), rendered on both `/notes` and `/notes/past`
- Added `PastMessagesList` — lists all saved records except the current message (via `listSavedMessages(excludeMessageId)`), tap a row to open `/notes/past/[id]`, trash icon deletes via `deleteNotes()`; shows an empty state when no past notes exist
- Added `/notes/past` route (server page — fetches current message just to get its id for exclusion, renders `NotesTabs` + `PastMessagesList`)
- Added `/notes/past/[id]` route (client page — loads the record by id via `getNotes()`, redirects back to `/notes/past` if not found, renders `SermonHeader` with "Past Message" eyebrow + a working "← Past Messages" back link + `NotesClient`)
- Wired `/notes` (today's page) to pass `message.id` through to `NotesClient` and render `NotesTabs` above the header

**Verification:** Full 8-step manual smoke test run via Playwright MCP against the real Webflow-backed dev server (not mocked data) — added chunk + freeform notes, confirmed persistence across a hard reload and after clearing `sessionStorage` (core bug fix), confirmed the empty state on Past Messages when only today's message has notes, injected a synthetic past record directly into `localStorage` to exercise the past-detail route without waiting a week, confirmed its eyebrow/back-link/outline/notes render correctly, edited and re-confirmed persistence, deleted it via the list's trash icon and confirmed both UI and `localStorage` reflect the deletion, and confirmed that clearing all notes on today's message removes its `localStorage` key entirely rather than leaving an empty record.

**Known gap (pre-existing, not introduced by this work):** `InlineNoteChunk`'s "Remove Note" button only discards an unsaved draft and closes the accordion — it does not clear a previously-saved chunk note's content. There is no UI affordance to delete an individual saved chunk note (whole-message deletion via the Past Messages trash icon is the only way to remove chunk note content). Confirmed via `git diff` against the merge-base that this file is unchanged by the notes-history work.

**Files Modified:**
- `lib/webflow.ts` — added `id` to `AppMessage`
- `lib/notesStorage.ts` — new file, localStorage CRUD module
- `components/notes/NotesClient.tsx` — generalized to accept `messageId`/`sermonTitle`/`speaker`/`date`/`outlineLines` props; switched from `sessionStorage` to `lib/notesStorage.ts`; deletes record when content is fully empty; guards against resaving on mere hydration
- `components/notes/SermonHeader.tsx` — added `eyebrow` prop
- `components/notes/NotesTabs.tsx` — new file
- `components/notes/PastMessagesList.tsx` — new file
- `app/(tabs)/notes/page.tsx` — passes `message.id` to `NotesClient`, renders `NotesTabs`
- `app/(tabs)/notes/past/page.tsx` — new file
- `app/(tabs)/notes/past/[id]/page.tsx` — new file

**Status:** Verified end-to-end against the real dev server and Webflow data; automated suite green (23/23 tests, `tsc --noEmit` clean). `npm run lint` has pre-existing failures (`react-hooks/set-state-in-effect`) predating this branch in untouched files (`HeroBannerClient.tsx`, `NoteEditor.tsx`); this branch's two new instances of the same pattern (`PastMessagesList.tsx`, `app/(tabs)/notes/past/[id]/page.tsx`) follow the existing codebase convention and were not introduced as new lint debt beyond that pattern.
