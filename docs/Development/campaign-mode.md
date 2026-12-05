# Campaign Mode ("Legacy mode") — Development

## Key Files

| File | Purpose |
| ---- | ------- |
| `lib/campaign.ts` | Pure helpers: `AppCampaign` type, `isCampaignActive`, `pickActiveCampaign`, `parseLanes` |
| `lib/__tests__/campaign.test.ts` | Window boundaries, switch off, open-ended, lane parsing |
| `lib/webflow.ts` → `getActiveCampaign()` | Fetches App Campaigns (revalidate 300 s), maps fields, returns the active item or null |
| `lib/webflow.ts` → `getNextSteps()` | Now also returns `imageSrc` from the Next Steps `card-image` field |
| `components/home/campaign/CampaignHome.tsx` | Layout 1b, server component |
| `components/home/HomeHeader.tsx` | New optional `greeting` and `tone="dark"` props |
| `app/(tabs)/page.tsx` | Renders `CampaignHome` when a campaign is active, else the normal home |
| `app/(tabs)/layout.tsx` + `app/globals.css` (`body:has(.campaign-theme)`) | While a campaign is on, every tab (Notes, Events, Home) switches to the dark Legacy theme: ink/brand tokens remapped to cream/gold, white cards to #2A2828, dark nav |

## Webflow CMS

### App Campaigns (`6b14479ecac501dfcc35f6e2`)

| Field slug | Type | Use |
| --- | --- | --- |
| `is-on` | Switch | Master switch |
| `starts` / `ends` | DateTime | Optional window |
| `greeting` | PlainText | Header line, e.g. "Happy Legacy Sunday from" |
| `eyebrow` | PlainText | Gold caps line on hero |
| `title` / `title-script` | PlainText | "LEGACY" / "Sunday" (ignored if `title-image`) |
| `title-image` | Image | Optional wordmark PNG |
| `tagline` | PlainText | "A faith that lasts." |
| `hero-image` | Image | Hero background photo |
| `give-label` / `give-link` | PlainText / Link | Gold button |
| `alt-give-label` / `alt-give-link` | PlainText / Link | Gold-outline second give button between Give and Pledge, e.g. "Give stock or crypto" to the Overflow main page (hidden without link) |
| `pledge-label` / `pledge-link` | PlainText / Link | Plain dark-grey button (hidden without link) |
| `helper-text` | PlainText | Line under buttons |
| `lanes-heading` / `lanes` | PlainText | Lanes as a comma list |
| `report-eyebrow` / `report-line` / `report-link` | PlainText / Link | Report card (hidden without line) |

### Mobile Next Steps (`6a06a5f50e11665321904497`)
New optional `card-image` (Image). Only used in campaign mode for the first two items by sort order.

## Turning it on each year
1. In Webflow CMS › App Campaigns, duplicate last year's item (or edit it), update copy, links, images, Starts and Ends.
2. Switch **Is On** on and **publish the item**. The app picks it up within about 5 minutes once inside the window.
3. Afterwards switch Is On off (or let Ends pass) and publish.

## Recent Sessions

### Session 01 (2026-12-05) — Legacy mode built
- Created App Campaigns collection and Next Steps `card-image` field in Webflow; added draft item "Legacy Sunday 2026" (Is On off; Dec 6 7:00 AM to 2:00 PM Arizona).
- Built `lib/campaign.ts` test-first (8 tests), `getActiveCampaign()`, `CampaignHome`, header props, page switch.
- Verified: 24/24 tests pass, typecheck clean, no new lint findings, rendered locally at 390 px with sample data.
- Connected the Vercel project to this GitHub repo (it had been unlinked since the 2026-10-28 transfer), so pull requests now get Vercel previews and merges to main deploy.

**Status:** BUILT, awaiting Vercel preview approval.
