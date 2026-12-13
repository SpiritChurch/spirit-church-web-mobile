# Archived from docs/Development/church-links.md

### Session 06 (2026-06-04) — Home screen section reorder

**Goal:** Move "Your next step" carousel above "Upcoming events" on the home screen.

**Solution:** Swapped the two `<CarouselSection>` blocks in `app/(tabs)/page.tsx`. No data or component changes needed.

**Files Modified:**
- `app/(tabs)/page.tsx` — moved "Your next step" section above "Upcoming events"

**Status:** VERIFIED WORKING (confirmed via browser DOM snapshot)

---

*Older sessions archived in `docs/Archive/sessions/` — see `session-018.md` for Session 03 (Time-gated hero banner, superseded by Session 08 above) and `session-019.md` for Session 04 (Group images in home carousel).*
