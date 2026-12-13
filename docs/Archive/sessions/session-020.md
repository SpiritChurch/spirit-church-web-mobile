# Archived from docs/Development/sermon-notes.md

### Session 09 (2026-06-06) — Remove savedNote inline display from outline

**Goal/Problem:** Saved chunk notes were being rendered as a left-bordered block between the outline text and the "Remove Note" button, duplicating the content visibly in the outline while the accordion was open.

**Solution:**
- Removed the `savedNote` render block from `InlineNoteChunk` — the `savedNote` prop is still received (needed for share/copy output) but no longer displayed in the outline UI.

**Files Modified:**
- `components/notes/InlineNoteChunk.tsx` — removed `{savedNote.trim() && <div>...</div>}` block

**Status:** Awaiting device testing
