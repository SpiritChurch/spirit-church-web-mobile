# Auth / User Account (MySpirit sign-in)

## Overview

The app has no login of its own. People sign in to **MySpirit** (Rock RMS at `my.spiritchurch.co`) and the app reuses that login from the browser. Built 2026-12-15 for sermon notes (OW-1334); the same pattern the Daily Bible on spiritchurch.co uses.

## How it works

- The browser calls Lava endpoints on `https://my.spiritchurch.co/api/v2/lava-app/1/daily-bible/<slug>` with `credentials: "include"` and the header `X-Helix-CSRF-Protection: true` (Rock answers 401 without it; the custom header also forces a CORS preflight).
- Rock only answers this origin because `https://app.spiritchurch.co` is in Rock's **REST CORS Domains (Advanced)** list (Defined Type 46). Vercel preview URLs and localhost are **not** in that list, so signed-in sync can only be tested on app.spiritchurch.co. Everything else falls back to "Saved on this phone".
- The Rock login cookie belongs to `my.spiritchurch.co`. app.spiritchurch.co is the same site (spiritchurch.co), so the browser sends it. A sign-in on rms.spiritchurch.co (staff) is a different login and doesn't count.
- Signed out, Rock answers **401**. `lib/mySpirit.ts` turns that into "signed-out".
- Sign in: `https://my.spiritchurch.co/Login?returnurl=<this page>` (`signInUrl()`), Rock sends the person back afterwards. Rock (19.8) only does that for hosts it trusts: its own, the Organization Website (`www.spiritchurch.co`) and the hosts in the External Website site's **Allowed Redirect Domain(s)** (Site 3 in Rock, Admin Tools > CMS Configuration > Websites). `app.spiritchurch.co` was added there on 2026-12-19. Without it Rock ignores the return address and lands on `/MyProfile`. To check without signing in: load `/Login?returnurl=<address>` and read `redirectUrl` in the page source.

## Key files

| File | Purpose |
| ---- | ------- |
| `lib/mySpirit.ts` | Client for the endpoints: `getAccount`, `fetchRemoteNotes`, `listRemoteNotes`, `pushNotes`, `deleteRemoteNotes`, `signInUrl`, `encodeUtf16Base64` |
| `lib/useMySpirit.ts` | `useMySpirit()` hook: one `me` call per page load, shared by every component |
| `components/notes/MySpiritSyncCard.tsx` | Signed out: "Keep your notes in MySpirit" card with Sign in. Signed in: one line ("Saving to MySpirit…", "Saved to Brad's MySpirit", or "Saved on this phone" when offline) |

## Rock side (for reference; owned by the Rock RMS project)

| Thing | Id / slug |
| ----- | --------- |
| Lava Application | 2 "Spirit Daily Bible", slug `daily-bible` |
| Endpoints | 22 `me`, 23 `sermon-notes`, 24 `sermon-notes-save`, 25 `sermon-notes-all` (POST, Endpoint Execute for All Authenticated Users, CSRF on, Sql) |
| Note Type | 34 "Sermon Notes" on Person, private, security copied from the Daily Bible journal |
| Interaction Channel | 23 "Sermon Notes" (operation "Took Notes", one per person per message) |

The endpoints live on the Daily Bible app because Rock 19.7 only learns a new Lava Application's slug at startup; a "Spirit App" application (Id 5, inactive) exists and the endpoints can move there after a Rock restart. If they move, change `API_BASE` in `lib/mySpirit.ts`.

## Known limits

- iPhone home-screen installs keep their own cookies, separate from Safari. Signing in from inside the installed app needs a real-device test; if it fails, open the sign-in in a popup instead.
- `me` is cached in sessionStorage (`myspirit-me`) for 10 minutes; a signed-out answer is never cached, so coming back from sign-in shows the signed-in state at once.
