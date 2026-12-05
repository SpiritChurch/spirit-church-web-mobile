# Campaign Mode ("Legacy mode") — PRD

## Purpose
On special Sundays (first: Legacy Sunday, Dec 6, 2026) the home screen should lead with that day's ask, Give and Pledge, in the campaign's brand, while keeping the guest next steps (New here, I said yes) at the very top. Staff must be able to turn it on and off each year from Webflow, with no code change.

## Requirements
- Controlled by a Webflow CMS collection, **App Campaigns** (`6b14479ecac501dfcc35f6e2`).
- An item takes over the home screen only when it is **published**, **Is On** is switched on, and now is between **Starts** and **Ends** (each optional).
- Layout 1b (approved by the lead pastor 2026-12-05): header with campaign greeting, first two Mobile Next Steps as photo cards, campaign hero, Give button (gold), Pledge button (outline), helper line, lane tiles, one report line, then the normal Upcoming events and Join a group carousels.
- Every piece of copy, both links, both images and the lane list come from the CMS item; empty fields hide their element.
- When no campaign is active, the home screen is unchanged.

## Key Decisions
- Server-side check on each ISR render (campaign fetch revalidates every 300 s), so start and end times take effect within about 5 minutes, with no flash of the normal home screen.
- Brand fonts (Parabolica, Symphony Pro) are not committed (this repo is public and the web license is unconfirmed). The CMS **Title Image** field lets staff upload the exact wordmark as a PNG; without it the title renders in the app font with a serif italic script word.
- Next-step photos come from a new optional **Card Image** field on Mobile Next Steps; missing images fall back to `/public/images/connect-card-bg.png` and `salvation-card-bg.png`.
- The bottom nav stays in its normal light style for now.

## Scope
In: home screen only. Out: Notes, Events and Giving tabs; any in-app giving or pledging (both link out to Overflow).

## Status
BUILT 2026-12-05, awaiting preview approval before merge.
