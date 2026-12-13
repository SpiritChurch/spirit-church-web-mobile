import Image from "next/image";
import { MessageCircle } from "lucide-react";
import { smsHref, type InviteHero } from "@/lib/invite-hero";

// Symphony Pro (Spirit script font) from the Webflow site's font hosting.
const SCRIPT_CSS =
  '@font-face{font-family:SpiritScript;font-display:swap;src:url(https://cdn.prod.website-files.com/68ae1c452c9ac726c7a745ee/fonts/6b142759dfca47d7134c80c2-SymphonyPro.ttf) format("truetype")}';

/** Option A home hero for a seasonal invite: tapping it opens a text with the invite. */
export function InviteHeroCard({ hero }: { hero: InviteHero }) {
  const href = smsHref(hero.message);
  return (
    <div className="px-4">
      <style dangerouslySetInnerHTML={{ __html: SCRIPT_CSS }} />
      <a
        href={href}
        className="relative flex min-h-[300px] flex-col justify-end overflow-hidden rounded-[22px] border border-ink-300 px-5 pb-5 pt-28 active:opacity-90"
      >
        <Image src={hero.imageSrc} alt="" fill className="object-cover" sizes="(max-width: 512px) 100vw, 512px" priority />
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(180deg, rgba(23,26,25,.1) 0%, rgba(23,26,25,.55) 45%, rgba(23,26,25,.95) 100%)" }}
        />
        <div className="relative flex flex-col gap-1.5">
          <span className="text-[11px] font-bold tracking-[0.16em] text-[#84AA98]">{hero.eyebrow}</span>
          <p className="flex flex-wrap items-baseline gap-x-2 leading-none text-white">
            <span className="text-[36px] font-black uppercase tracking-[-0.02em]">{hero.title}</span>
            {hero.titleScript && (
              <span className="text-[38px] text-[#84AA98]" style={{ fontFamily: "SpiritScript, cursive" }}>
                {hero.titleScript}
              </span>
            )}
          </p>
          <span className="text-[14px] text-white/85">{hero.details}</span>
          <span className="mt-2 flex items-center gap-2 self-start rounded-full bg-[#4C725E] px-[18px] py-3 text-[14px] font-bold text-white">
            <MessageCircle size={17} strokeWidth={2.2} />
            {hero.buttonLabel}
          </span>
        </div>
      </a>
    </div>
  );
}
