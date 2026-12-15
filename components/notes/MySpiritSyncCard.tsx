"use client";

import { Check, CloudOff, Loader2, UserRound } from "lucide-react";
import { signInUrl } from "@/lib/mySpirit";
import type { MySpiritState } from "@/lib/useMySpirit";

export type SyncStatus = "idle" | "saving" | "saved" | "error";

interface MySpiritSyncCardProps {
  account: MySpiritState;
  syncStatus: SyncStatus;
  hasNotes: boolean;
}

/**
 * Signed out: an invitation to sign in so notes save to MySpirit.
 * Signed in: one quiet line saying where the notes are.
 */
export function MySpiritSyncCard({ account, syncStatus, hasNotes }: MySpiritSyncCardProps) {
  if (account.status === "loading") return null;

  if (account.status === "signed-out") {
    return (
      <div className="mx-4 mb-4 flex items-center gap-3 rounded-2xl bg-brand-50 px-4 py-3">
        <UserRound className="h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-ink-900">Keep your notes in MySpirit</p>
          <p className="text-[12px] text-ink-600">
            Sign in and your notes save to your profile, on any phone.
          </p>
        </div>
        <a
          href={signInUrl("https://app.spiritchurch.co/notes")}
          onClick={(e) => {
            // Come back to the exact page (a past message, too) after signing in.
            e.preventDefault();
            window.location.href = signInUrl(window.location.href);
          }}
          className="shrink-0 rounded-full bg-brand-600 px-4 py-2 text-[13px] font-semibold text-white"
        >
          Sign in
        </a>
      </div>
    );
  }

  if (account.status === "offline" || syncStatus === "error") {
    return (
      <p className="mx-4 mb-3 flex items-center gap-1.5 text-[12px] text-ink-600">
        <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
        Saved on this phone. They&apos;ll save to MySpirit when you&apos;re back online.
      </p>
    );
  }

  const first = account.person.firstName;
  return (
    <p className="mx-4 mb-3 flex items-center gap-1.5 text-[12px] text-ink-600" aria-live="polite">
      {syncStatus === "saving" ? (
        <>
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Saving to MySpirit…
        </>
      ) : (
        <>
          <Check className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
          {hasNotes
            ? `Saved to ${first ? `${first}'s` : "your"} MySpirit`
            : `Signed in${first ? ` as ${first}` : ""}. Your notes save to MySpirit.`}
        </>
      )}
    </p>
  );
}
