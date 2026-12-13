"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import type { AppNextStep } from "@/lib/webflow";
import { orderNextSteps } from "@/lib/next-step-order";

// Photos picked by Brad (12/13) that win over the Webflow Card Image.
// Remove an entry to let Webflow's Card Image show again.
const OVERRIDES: { match: RegExp; src: string }[] = [
  { match: /said .*yes/i, src: "/images/next-steps/hands-raised.jpg" }, // hands raised in worship
];

// Real Spirit photos used when a next step has no Card Image in Webflow.
// Set Card Image on the Mobile Next Steps item to replace these.
const FALLBACKS: { match: RegExp; src: string }[] = [
  { match: /new here/i, src: "/images/legacy/new-here.jpg" },
  { match: /yes/i, src: "/images/next-steps/hands-raised.jpg" },
  { match: /baptiz/i, src: "/images/next-steps/baptized.jpg" },
  { match: /dedicat/i, src: "/images/next-steps/dedication.jpg" },
  { match: /serve|team/i, src: "/images/next-steps/serve.jpg" },
  { match: /pray/i, src: "/images/next-steps/prayer.jpg" },
];
const ROTATION = ["/images/next-steps/friends.jpg", "/images/next-steps/serve.jpg", "/images/next-steps/prayer.jpg"];

export function photoFor(step: AppNextStep, i: number): string {
  const override = OVERRIDES.find((o) => o.match.test(step.title));
  if (override) return override.src;
  if (step.imageSrc) return step.imageSrc;
  return FALLBACKS.find((f) => f.match.test(step.title))?.src ?? ROTATION[i % ROTATION.length];
}

/**
 * Option A home: the first step is a big featured card, the rest sit in a
 * 2-column grid. On Sundays the featured step follows the service times
 * (lib/next-step-order.ts); the order is worked out in the browser so it
 * uses the phone's current time.
 */
export function NextStepGrid({ steps }: { steps: AppNextStep[] }) {
  const [ordered, setOrdered] = useState(steps);

  useEffect(() => {
    const update = () => setOrdered(orderNextSteps(steps));
    update();
    const timer = setInterval(update, 60_000);
    return () => clearInterval(timer);
  }, [steps]);

  if (ordered.length === 0) return null;
  const [featured, ...rest] = ordered;

  return (
    <section className="px-4 pt-7">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-[19px] font-bold text-ink-900">Your next step</h2>
        <span className="text-[11px] font-bold tracking-[0.14em] text-brand-500">
          {ordered.length} {ordered.length === 1 ? "STEP" : "STEPS"}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <StepCard step={featured} photo={photoFor(featured, 0)} featured className="col-span-2" />
        {rest.map((step, i) => (
          <StepCard
            key={step.id}
            step={step}
            photo={photoFor(step, i + 1)}
            className={i === rest.length - 1 && rest.length % 2 === 1 ? "col-span-2" : ""}
          />
        ))}
      </div>
    </section>
  );
}

function StepCard({
  step,
  photo,
  featured = false,
  className = "",
}: {
  step: AppNextStep;
  photo: string;
  featured?: boolean;
  className?: string;
}) {
  return (
    <a
      href={step.href}
      target="_blank"
      rel="noopener noreferrer"
      className={`relative flex flex-col justify-between overflow-hidden rounded-[18px] border border-ink-300 p-3.5 active:opacity-80 ${
        featured ? "h-[200px] p-4" : "h-[150px]"
      } ${className}`}
    >
      <Image
        src={photo}
        alt=""
        fill
        className="object-cover"
        sizes={featured ? "(max-width: 512px) 100vw, 512px" : "(max-width: 512px) 50vw, 256px"}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/5 via-black/25 to-black/85" />
      <span className="relative flex h-[30px] w-[30px] items-center justify-center self-end rounded-full bg-brand-600">
        <ArrowUpRight size={16} strokeWidth={2.4} className="text-white" />
      </span>
      <span className="relative flex flex-col gap-0.5">
        <span className={`font-black leading-[1.15] text-white ${featured ? "text-[24px]" : "text-[17px]"}`}>
          {step.title}
        </span>
        {step.subtitle && (
          <span className={`text-white/80 ${featured ? "text-[14px]" : "text-[12px]"}`}>{step.subtitle}</span>
        )}
      </span>
    </a>
  );
}
