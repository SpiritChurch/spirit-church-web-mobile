# Archived from docs/Development/sermon-notes.md

### Session 12 (2026-06-06) — Default "Include full message notes" toggle to on

**Goal/Problem:** The "Include full message notes" toggle in NoteEditor defaulted to off, requiring users to manually enable it before copying or sharing.

**Solution:**
- Changed `useState(false)` to `useState(true)` for `includeSermon` in `NoteEditor`

**Files Modified:**
- `components/notes/NoteEditor.tsx` — `includeSermon` initial state changed from `false` to `true`

**Status:** Awaiting device testing
