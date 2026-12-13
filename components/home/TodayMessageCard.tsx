import Link from "next/link";
import { BookOpen, ChevronRight } from "lucide-react";

/** Option A home: a link to this week's sermon notes. */
export function TodayMessageCard({ title, speaker }: { title: string; speaker?: string }) {
  return (
    <div className="px-4 pt-6">
      <Link
        href="/notes"
        className="flex items-center gap-3.5 rounded-[18px] border border-ink-300 bg-white p-4 active:opacity-80"
      >
        <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-[14px] bg-brand-600">
          <BookOpen size={22} strokeWidth={2} className="text-white" />
        </span>
        <span className="flex min-w-0 flex-grow flex-col">
          <span className="text-[11px] font-bold tracking-[0.14em] text-brand-500">TODAY&apos;S MESSAGE</span>
          <span className="truncate text-[17px] font-bold text-ink-900">{title}</span>
          <span className="text-[13px] text-ink-600">{speaker ? `${speaker} · ` : ""}Take notes live</span>
        </span>
        <ChevronRight size={20} strokeWidth={2} className="flex-shrink-0 text-brand-500" />
      </Link>
    </div>
  );
}
