# Sermon Notes Fill-in-the-Blank — PRD

## Purpose

Let the message outline hold fill-in-the-blank words, like a printed sermon handout: the point is on screen with a key word missing, and people type it in as they hear it.

## Requirements

- Whoever writes the notes marks a blank in the Google Doc with no special syntax: **underline the word**.
- In the app the word is replaced by a blank the person taps and types into.
- What they type is saved with their notes: on the phone, in MySpirit when signed in, and in Past Messages.
- Scripture never has a blank, even if a word in it is underlined.
- Copy and Share show what the person typed (or `_____`), never the answer.
- If anything about the Doc is unexpected, the notes still show; the worst case is a word that is not a blank.

## How to add a blank (for whoever writes the notes)

1. In the notes Google Doc, select the word (or short phrase) and underline it.
2. That is all. The app picks it up within about 5 minutes.

Do not underline for emphasis in the notes Doc; use bold or italic. Underlines in scripture and on links are ignored.

## Key Decisions

- **Underline is the mark.** Google's Markdown export drops underline, so the app reads the HTML export as well, only for this. Typed marks such as brackets were rejected: they are easy to mistype and show up as stray characters if anything goes wrong.
- **Typed, not tap-to-reveal** (Brad, 2026-12-19).
- **Nothing is marked wrong.** A blank that holds the right word loses its tint; any other word stays as typed. No reveal for a missed word yet.
- **Saved by position** in reading order across the message (`blanks: string[]`), the same scheme as section notes.

## Scope

**In scope:** `lib/notesBlanks.ts`, blank runs in `lib/notesFormat.ts`, `components/notes/BlankInput.tsx`, `blanks` in the saved record and its sync.

**Out of scope (for now):** revealing the answer, marking wrong answers, counting who filled in what, blanks in scripture.

## Status

Built 2026-12-19. See `docs/Development/sermon-notes.md` (Session 18).
