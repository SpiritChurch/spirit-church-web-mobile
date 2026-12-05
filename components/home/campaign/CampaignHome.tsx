import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { HomeHeader } from "@/components/home/HomeHeader";
import type { AppCampaign } from "@/lib/campaign";
import type { AppNextStep } from "@/lib/webflow";

// Legacy brand colors (Legacy Sunday kit). Any future campaign reuses this look.
const GOLD = "#D1AE62";
const INK = "#1E1D1D";
const TILE = "#2A2828";
const CREAM = "#F4EFE6";

// Used when a next step has no Card Image in Webflow.
const FALLBACK_STEP_IMAGES = ["/images/connect-card-bg.png", "/images/salvation-card-bg.png"];

// Brand fonts are loaded from the Webflow site's font hosting (uploaded in
// Webflow > Site settings > Fonts), so no font files live in this public repo.
const WF_FONTS = "https://cdn.prod.website-files.com/68ae1c452c9ac726c7a745ee/fonts";
const CAMPAIGN_CSS = `
@font-face{font-family:LegacyDisplay;font-weight:400;font-display:swap;src:url(${WF_FONTS}/6b1427585695f081c81fe21c-Parabolica-Regular.ttf) format("truetype")}
@font-face{font-family:LegacyDisplay;font-weight:500;font-display:swap;src:url(${WF_FONTS}/6b1427585351ae5e2f46cd22-Parabolica-Medium.ttf) format("truetype")}
@font-face{font-family:LegacyDisplay;font-weight:700;font-display:swap;src:url(${WF_FONTS}/6af3825820876be5d6ddb932-ParabolicaText-Bold.woff2) format("woff2")}
@font-face{font-family:LegacyDisplay;font-weight:900;font-display:swap;src:url(${WF_FONTS}/6b142758aa1b3b7fa1db05e1-Parabolica-Black.ttf) format("truetype")}
@font-face{font-family:LegacyScript;font-weight:400;font-display:swap;src:url(${WF_FONTS}/6b142759dfca47d7134c80c2-SymphonyPro.ttf) format("truetype")}
nav.fixed{background:#1A1919!important;border-top-color:#3A3737!important}
nav.fixed .text-brand-600{color:${"#D1AE62"}!important}
nav.fixed .text-ink-600{color:#8F887C!important}
`;
const DISPLAY_FONT = "LegacyDisplay, system-ui, sans-serif";
const SCRIPT_FONT = "LegacyScript, cursive";

interface CampaignHomeProps {
  campaign: AppCampaign;
  nextSteps: AppNextStep[];
  /** The normal home sections (events, groups) shown under the campaign. */
  children?: React.ReactNode;
}

/**
 * "Legacy mode" home screen (layout 1b, approved 2026-12-05):
 * next-step photo cards first, then the campaign hero, Give / Pledge buttons,
 * lanes and one report line. Everything comes from the Webflow "App Campaigns"
 * item, so next year staff only edit Webflow.
 */
export function CampaignHome({ campaign, nextSteps, children }: CampaignHomeProps) {
  const c = campaign;
  const photoSteps = nextSteps.slice(0, 2);

  return (
    <div className="pb-6 text-[#F4EFE6]" style={{ fontFamily: DISPLAY_FONT }}>
      <style dangerouslySetInnerHTML={{ __html: CAMPAIGN_CSS }} />
      {/* Full-screen dark background behind the centered column */}
      <div aria-hidden className="fixed inset-0 -z-10" style={{ backgroundColor: INK }} />

      <HomeHeader greeting={c.greeting} tone="dark" />

      {photoSteps.length > 0 && (
        <section className="px-4 pb-5 pt-1">
          <h2 className="mb-3 text-[18px] font-bold">Your next step</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {photoSteps.map((step, i) => (
              <a
                key={step.id}
                href={step.href}
                target="_blank"
                rel="noopener noreferrer"
                className="relative flex h-[132px] flex-col justify-between overflow-hidden rounded-[18px] p-3.5 active:opacity-80"
                style={{ border: `1px solid ${GOLD}59` }}
              >
                <Image
                  src={step.imageSrc || FALLBACK_STEP_IMAGES[i] || FALLBACK_STEP_IMAGES[0]}
                  alt=""
                  fill
                  className="object-cover"
                  sizes="(max-width: 512px) 50vw, 256px"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/5 via-black/20 to-black/85" />
                <span
                  className="relative flex h-7 w-7 items-center justify-center self-end rounded-full"
                  style={{ backgroundColor: i === 1 ? GOLD : "rgba(255,255,255,.92)" }}
                >
                  <ArrowUpRight size={15} strokeWidth={2.6} color={INK} />
                </span>
                <span className="relative flex flex-col gap-0.5">
                  <span className="text-[17px] font-black leading-[1.15] text-white">{step.title}</span>
                  {step.subtitle && <span className="text-[12px] text-[#E8E1D4]">{step.subtitle}</span>}
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Hero */}
      <div className="px-4">
        <div
          className="relative overflow-hidden rounded-[22px] px-[22px] pb-6 pt-[150px]"
          style={{ border: `1px solid ${GOLD}59`, backgroundColor: TILE }}
        >
          {c.heroImageSrc && (
            <Image
              src={c.heroImageSrc}
              alt=""
              fill
              className="object-cover"
              sizes="(max-width: 512px) 100vw, 512px"
              priority
            />
          )}
          <div
            className="absolute inset-0"
            style={{ background: "linear-gradient(180deg, rgba(30,29,29,.25) 0%, rgba(30,29,29,.92) 78%)" }}
          />
          <div className="relative flex flex-col gap-1.5">
            {c.eyebrow && (
              <span className="text-[11px] font-bold tracking-[0.16em]" style={{ color: GOLD }}>
                {c.eyebrow}
              </span>
            )}
            {c.titleImageSrc ? (
              <Image
                src={c.titleImageSrc}
                alt={[c.title, c.titleScript].filter(Boolean).join(" ") || c.name}
                width={300}
                height={90}
                className="h-auto w-[78%] max-w-[300px]"
              />
            ) : (
              <h1 className="flex items-baseline gap-2 leading-none">
                {c.title && (
                  <span className="text-[52px] font-black tracking-[-0.02em]">{c.title}</span>
                )}
                {c.titleScript && (
                  <span className="text-[44px]" style={{ color: GOLD, fontFamily: SCRIPT_FONT }}>
                    {c.titleScript}
                  </span>
                )}
              </h1>
            )}
            {c.tagline && <p className="text-[17px] text-[#E8E1D4]">{c.tagline}</p>}
          </div>
        </div>
      </div>

      {/* Give / Give stock or crypto / Pledge */}
      {(c.giveHref || c.altGiveHref || c.pledgeHref) && (
        <div className="flex flex-col gap-3 px-4 pb-2 pt-5">
          {c.giveHref && (
            <a
              href={c.giveHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-16 items-center justify-between rounded-full px-6 text-[19px] font-black active:scale-[0.97]"
              style={{ backgroundColor: GOLD, color: INK }}
            >
              <span>{c.giveLabel ?? "Give"}</span>
              <ArrowRight size={22} strokeWidth={2.4} />
            </a>
          )}
          {c.altGiveHref && (
            <a
              href={c.altGiveHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-16 items-center justify-between rounded-full border-2 px-6 text-[19px] font-black active:scale-[0.97]"
              style={{ borderColor: GOLD, color: GOLD }}
            >
              <span>{c.altGiveLabel ?? "Give stock or crypto"}</span>
              <ArrowRight size={22} strokeWidth={2.4} />
            </a>
          )}
          {c.pledgeHref && (
            <a
              href={c.pledgeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-16 items-center justify-between rounded-full px-6 text-[19px] font-black active:scale-[0.97]"
              style={{ backgroundColor: TILE, color: CREAM }}
            >
              <span>{c.pledgeLabel ?? "Make a pledge"}</span>
              <ArrowRight size={22} strokeWidth={2.4} style={{ color: GOLD }} />
            </a>
          )}
          {c.helperText && (
            <p className="text-center text-[13px] leading-normal text-[#A9A296]">{c.helperText}</p>
          )}
        </div>
      )}

      {/* Lanes */}
      {c.lanes.length > 0 && (
        <section className="px-4 pt-5">
          {(c.lanesHeading || c.reportHref) && (
            <div className="mb-3 flex items-center justify-between">
              {c.lanesHeading && <h2 className="text-[18px] font-bold">{c.lanesHeading}</h2>}
              {c.reportHref && (
                <a href={c.reportHref} target="_blank" rel="noopener noreferrer" className="text-[13px]" style={{ color: GOLD }}>
                  See the report
                </a>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            {c.lanes.map((lane, i) => (
              <div
                key={lane}
                className={`flex flex-col gap-1 rounded-2xl p-3.5 ${
                  i === c.lanes.length - 1 && c.lanes.length % 2 === 1 ? "col-span-2" : ""
                }`}
                style={{ backgroundColor: TILE }}
              >
                <span className="text-[11px] font-bold tracking-[0.12em]" style={{ color: GOLD }}>
                  LANE {i + 1}
                </span>
                <span className="text-[15px] font-bold">{lane}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* One line from the report */}
      {c.reportLine && (
        <div className="px-4 pt-4">
          <a
            href={c.reportHref ?? "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col gap-1.5 rounded-[18px] bg-cover bg-center p-[18px] active:opacity-80"
            style={{
              backgroundColor: CREAM,
              backgroundImage: "url(/images/legacy/report-texture.jpg)",
              border: `1px solid ${GOLD}4D`,
              color: CREAM,
            }}
          >
            {c.reportEyebrow && (
              <span className="text-[11px] font-bold tracking-[0.14em]" style={{ color: GOLD }}>
                {c.reportEyebrow}
              </span>
            )}
            <span className="text-[22px] font-black leading-[1.2]">{c.reportLine}</span>
            {c.reportHref && (
              <span className="flex items-center gap-1 text-[13px]" style={{ color: GOLD }}>
                {c.reportLinkLabel ?? "Read the report"} <ArrowUpRight size={14} />
              </span>
            )}
          </a>
        </div>
      )}

      {/* Today's notes (sermon notes tab) */}
      <section className="px-4 pt-6">
        <h2 className="mb-3 text-[18px] font-bold">Today&apos;s notes</h2>
        <Link
          href="/notes"
          className="flex items-center justify-between rounded-2xl p-4 active:opacity-80"
          style={{ backgroundColor: TILE }}
        >
          <span className="text-[15px] font-medium">Open the sermon notes</span>
          <ArrowUpRight size={20} color={GOLD} />
        </Link>
      </section>

      {/* Normal home sections continue below, re-themed for the dark background */}
      <div className="[&_h2]:!text-[#F4EFE6] [&_section>div:first-child_a]:!text-[#BDB6AA]">{children}</div>
    </div>
  );
}
