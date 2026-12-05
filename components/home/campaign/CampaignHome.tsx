import Image from "next/image";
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
    <div className="pb-6 text-[#F4EFE6]">
      {/* Full-screen dark background behind the centered column */}
      <div aria-hidden className="fixed inset-0 -z-10" style={{ backgroundColor: INK }} />

      <HomeHeader greeting={c.greeting} tone="dark" />

      {photoSteps.length > 0 && (
        <section className="px-4 pb-5 pt-1">
          <h2 className="mb-3 text-[15px] font-semibold">Your next step</h2>
          <div className="grid grid-cols-2 gap-2.5">
            {photoSteps.map((step, i) => (
              <a
                key={step.id}
                href={step.href}
                target="_blank"
                rel="noopener noreferrer"
                className="relative flex h-32 flex-col justify-between overflow-hidden rounded-2xl p-3 active:opacity-80"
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
                <span className="relative text-[16px] font-extrabold leading-tight text-white">
                  {step.title}
                </span>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Hero */}
      <div className="px-4">
        <div
          className="relative overflow-hidden rounded-[22px] px-5 pb-6 pt-36"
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
                  <span className="text-[48px] font-black tracking-[-0.02em]">{c.title}</span>
                )}
                {c.titleScript && (
                  <span className="font-serif text-[40px] italic" style={{ color: GOLD }}>
                    {c.titleScript}
                  </span>
                )}
              </h1>
            )}
            {c.tagline && <p className="text-[17px] text-[#E8E1D4]">{c.tagline}</p>}
          </div>
        </div>
      </div>

      {/* Give / Pledge */}
      {(c.giveHref || c.pledgeHref) && (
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
          {c.pledgeHref && (
            <a
              href={c.pledgeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-16 items-center justify-between rounded-full border-2 px-6 text-[19px] font-black active:scale-[0.97]"
              style={{ borderColor: GOLD, color: GOLD }}
            >
              <span>{c.pledgeLabel ?? "Make a pledge"}</span>
              <ArrowRight size={22} strokeWidth={2.4} />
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
          {c.lanesHeading && <h2 className="mb-3 text-[15px] font-semibold">{c.lanesHeading}</h2>}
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
            className="flex flex-col gap-1.5 rounded-2xl p-4 active:opacity-80"
            style={{ backgroundColor: CREAM, color: INK }}
          >
            {c.reportEyebrow && (
              <span className="text-[11px] font-bold tracking-[0.14em]">{c.reportEyebrow}</span>
            )}
            <span className="text-[20px] font-black leading-tight">{c.reportLine}</span>
            {c.reportHref && (
              <span className="flex items-center gap-1 text-[13px] text-[#3A3633]">
                Read the report <ArrowUpRight size={14} />
              </span>
            )}
          </a>
        </div>
      )}

      {/* Normal home sections continue below, re-themed for the dark background */}
      <div className="[&_h2]:!text-[#F4EFE6] [&_section>div:first-child_a]:!text-[#BDB6AA]">{children}</div>
    </div>
  );
}
