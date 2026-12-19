"use client";

import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { PlusCircle } from "lucide-react";
import { hasText } from "@/lib/chunkNotes";
import { sentenceCase, toBlocks, type NoteBlock, type Run } from "@/lib/notesFormat";
import { BlankInput } from "./BlankInput";
import { motionNote } from "@/lib/motionDebug";
import {
  bandAboveKeyboard,
  CLOSE_EASING,
  CLOSE_MS,
  COVER_EASING,
  COVER_MS,
  currentShift,
  expectedBand,
  followersOf,
  glideHome,
  isIPhone,
  prefersReducedMotion,
  rememberBand,
  revealIfHidden,
  scrollNeeded,
  scrollPage,
  wipeDown,
} from "@/lib/noteMotion";

interface InlineNoteChunkProps {
  lines: string[];
  chunkIndex: number;
  /** This section's note as saved. The box shows it and edits it in place. */
  savedNote: string;
  /** Every change to the note, as it is typed. */
  onChangeNote: (text: string, chunkIndex: number) => void;
  /** The person changed the note and left the box. */
  onCommitNote: () => void;
  /** "Remove note" on a box: text is what the box held. */
  onRemoveNote: (text: string, chunkIndex: number) => void;
}

/**
 * One section of the outline with its note box. The box is the note: what is
 * typed there is saved as it is typed, and a section that already has a note
 * (from earlier, from Past Messages, or from another phone through MySpirit)
 * shows it in its box, where it was left.
 */
export const InlineNoteChunk = memo(function InlineNoteChunk({
  lines,
  chunkIndex,
  savedNote,
  onChangeNote,
  onCommitNote,
  onRemoveNote,
}: InlineNoteChunkProps) {
  const [isOpen, setIsOpen] = useState(false);
  const hasNote = hasText(savedNote);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const wipeRef = useRef<HTMLDivElement>(null);
  const removingRef = useRef(false);
  const noteAtFocusRef = useRef("");
  const animsRef = useRef<Animation[]>([]);
  const glidingRef = useRef<HTMLElement | undefined>(undefined);
  const cancelRevealRef = useRef<(() => void) | null>(null);

  // Stop anything still running if the chunk goes away mid-animation.
  useEffect(
    () => () => {
      animsRef.current.forEach((a) => a.cancel());
      cancelRevealRef.current?.();
    },
    [],
  );

  const stopRunning = () => {
    animsRef.current.forEach((a) => a.cancel());
    animsRef.current = [];
    glidingRef.current = undefined;
    cancelRevealRef.current?.();
    cancelRevealRef.current = null;
  };

  // A note that is already there sits in its box from the start: shown in
  // place with no motion, because nobody tapped anything. Runs when the saved
  // notes load, when a newer copy arrives from MySpirit, and on Undo.
  useLayoutEffect(() => {
    const shell = shellRef.current;
    if (!hasNote || isOpen || !shell) return;
    animsRef.current.forEach((a) => a.cancel());
    animsRef.current = [];
    glidingRef.current = undefined;
    shell.hidden = false;
    shell.style.height = "auto";
    setIsOpen(true);
  }, [hasNote, isOpen]);

  /**
   * Open. See lib/noteMotion.ts for why it is built this way: the box goes
   * to full size and takes focus in the same instant, inside the tap, so the
   * keyboard comes up, and in that same instant the page starts the one
   * scroll that carries the box to where it will sit above the keyboard.
   */
  const open = () => {
    const shell = shellRef.current;
    const card = cardRef.current;
    const veil = veilRef.current;
    const wipe = wipeRef.current;
    const input = inputRef.current;
    if (!shell || !card || !veil || !wipe || !input) return;

    // Where the box ends on screen right now (it may be mid-close), and how
    // much of it is showing, so a quick re-tap carries on from there.
    const wasClosed = shell.hidden;
    if (wasClosed) {
      shell.hidden = false;
      shell.style.height = "0px";
    }
    const before = shell.getBoundingClientRect().bottom;
    const showing = wasClosed ? 0 : Number(getComputedStyle(card).opacity);
    // The strip the box has to end up in, asked before focus moves: what
    // shows above a keyboard that is already up (typing in another note),
    // or on iPhone what will show once it is. null: leave it to the browser.
    const upNow = bandAboveKeyboard();
    if (upNow) rememberBand(upNow);
    const band = upNow ?? (isIPhone() ? expectedBand() : null);
    stopRunning();

    // 1. Full size and focused, all inside the tap, so the keyboard opens
    //    and the box can be measured where it will stay.
    flushSync(() => setIsOpen(true));
    shell.style.height = "auto";
    motionNote("tap", input);
    if (band) {
      // This move is ours: Safari is told to stay out of it, and the page
      // glides the box to the middle of the strip, once.
      input.focus({ preventScroll: true });
      const by = scrollNeeded(input.getBoundingClientRect(), band);
      if (by) scrollPage(by);
      motionNote(`${upNow ? "up" : "est"} ${Math.round(band.bottom - band.top)}: scroll ${by}`, input);
    } else {
      input.focus();
      motionNote("focused", input);
    }
    cancelRevealRef.current = revealIfHidden(input);

    if (prefersReducedMotion()) return;

    // 2. What sits below was just pushed down by the layout. Put it back
    //    where it was and let it glide to its new place.
    const box = shell.getBoundingClientRect();
    const pushed = box.bottom - before;
    const followers = followersOf(shell);
    glidingRef.current = followers[0];
    // 3. The box is uncovered from the top as that room opens, and fades in.
    const fadeIn = veil.animate([{ opacity: 1 - showing }, { opacity: 0 }], {
      duration: COVER_MS,
      easing: COVER_EASING,
    });
    animsRef.current = [
      ...glideHome(followers, -pushed),
      wipeDown(wipe, box.height - pushed, box.height),
      fadeIn,
    ];
  };

  const close = () => {
    const shell = shellRef.current;
    const card = cardRef.current;
    const veil = veilRef.current;
    if (!shell || !card || !veil) return;

    // Start from what is on screen: if the open glide is still running, the
    // content below hasn't reached its place yet and the box is only
    // uncovered that far.
    const from = Math.max(0, shell.getBoundingClientRect().height + currentShift(glidingRef.current));
    const showing = 1 - Number(getComputedStyle(veil).opacity);
    stopRunning();

    // The keyboard slides down at the same time the box folds away, and the
    // note goes with it (the screen above offers Undo).
    removingRef.current = true;
    inputRef.current?.blur();
    removingRef.current = false;
    setIsOpen(false);
    if (savedNote !== "") onRemoveNote(savedNote, chunkIndex);

    const done = () => {
      shell.hidden = true;
      shell.style.height = "0px";
    };
    if (prefersReducedMotion()) {
      done();
      return;
    }
    shell.style.height = `${from}px`;
    const shrink = shell.animate([{ height: `${from}px` }, { height: "0px" }], {
      duration: CLOSE_MS,
      easing: CLOSE_EASING,
    });
    const fade = card.animate(
      [
        { opacity: showing, transform: "none" },
        { opacity: 0, transform: "translateY(-6px) scale(0.98)" },
      ],
      { duration: CLOSE_MS - 60, easing: CLOSE_EASING, fill: "forwards" },
    );
    animsRef.current = [shrink, fade];
    shrink.finished
      .then(() => {
        fade.cancel();
        done();
      })
      .catch(() => {});
  };

  const handleToggle = () => (isOpen ? close() : open());

  const handleFocus = () => {
    removingRef.current = false;
    noteAtFocusRef.current = savedNote;
  };

  // The note is already saved, keystroke by keystroke. Leaving the box only
  // says so, once, and not when the tap that took focus was "Remove note".
  const handleBlur = () => {
    if (removingRef.current) {
      removingRef.current = false;
      return;
    }
    if (hasNote && savedNote !== noteAtFocusRef.current) onCommitNote();
  };

  return (
    <div>
      <div className="select-text space-y-3">
        {toBlocks(lines).map((block, i) => (
          <NoteBlockView key={i} block={block} />
        ))}
      </div>

      <button
        type="button"
        onClick={handleToggle}
        onMouseDown={() => { if (isOpen) removingRef.current = true; }}
        onTouchStart={() => { if (isOpen) removingRef.current = true; }}
        aria-expanded={isOpen}
        className="note-toggle ml-auto mt-3 flex w-fit items-center gap-1.5 rounded-full border border-ink-300 px-3.5 py-1.5 text-[12px] font-semibold text-ink-700"
      >
        <PlusCircle
          size={15}
          strokeWidth={1.75}
          className={`note-toggle-icon ${isOpen ? "rotate-45" : ""}`}
        />
        <span className="grid">
          <span
            className={`note-toggle-label col-start-1 row-start-1 ${isOpen ? "opacity-0" : "opacity-100"}`}
            aria-hidden={isOpen}
          >
            Add note
          </span>
          <span
            className={`note-toggle-label col-start-1 row-start-1 ${isOpen ? "opacity-100" : "opacity-0"}`}
            aria-hidden={!isOpen}
          >
            Remove note
          </span>
        </span>
      </button>

      {/* Opens at full size at once (see open()). The veil and the wipe lie
          on top of the box, not around it, so the box itself is never
          see-through or clipped while it takes focus. */}
      <div ref={shellRef} hidden data-note-shell className="relative overflow-hidden" style={{ height: 0 }}>
        <div ref={cardRef} className="px-0.5 pb-1 pt-2">
          <textarea
            ref={inputRef}
            rows={4}
            value={savedNote}
            tabIndex={isOpen ? 0 : -1}
            onChange={(e) => onChangeNote(e.target.value, chunkIndex)}
            onFocus={handleFocus}
            onBlur={handleBlur}
            placeholder="Type a note…"
            className="w-full resize-none rounded-xl border border-ink-300 bg-ink-200 px-4 py-3 text-[16px] leading-relaxed text-ink-900 placeholder:text-ink-500 focus:border-brand-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-200 transition-colors"
          />
        </div>
        <div
          ref={veilRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-background"
          style={{ opacity: 0 }}
        />
        <div
          ref={wipeRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-background"
          style={{ transform: "translateY(100%)" }}
        />
      </div>
    </div>
  );
});

function Runs({ runs, accent = false }: { runs: Run[]; accent?: boolean }) {
  return (
    <>
      {runs.map((run, i) => {
        if (run.blank) return <BlankInput key={i} run={run} />;
        let node: React.ReactNode = run.text;
        if (run.italic) node = <em>{node}</em>;
        if (run.bold) {
          node = (
            <strong className={`font-bold ${accent ? "text-brand-500" : "text-ink-900"}`}>{node}</strong>
          );
        }
        return <span key={i}>{node}</span>;
      })}
    </>
  );
}

/** A heading's runs in sentence case, like its plain text (the case change keeps every length). */
function casedRuns(runs: Run[]): Run[] {
  const cased = sentenceCase(runs.map((r) => r.text).join(""));
  let at = 0;
  return runs.map((run) => {
    const text = cased.slice(at, at + run.text.length);
    at += run.text.length;
    return { ...run, text };
  });
}

function NoteBlockView({ block }: { block: NoteBlock }) {
  switch (block.type) {
    case "heading":
      return (
        <div className="pt-2">
          <div className="mb-2 h-[3px] w-8 rounded-full bg-brand-500" />
          <h2 className="text-[22px] font-black leading-[1.15] tracking-[-0.01em] text-ink-900">
            {block.runs ? <Runs runs={casedRuns(block.runs)} /> : sentenceCase(block.text)}
          </h2>
        </div>
      );
    case "list":
      return (
        <div className="grid grid-cols-2 gap-2">
          {block.items.map((runs, i) => (
            <p key={i} className="rounded-xl bg-white px-3 py-2.5 text-[13.5px] leading-[1.35] text-ink-800">
              <Runs runs={runs} />
            </p>
          ))}
        </div>
      );
    case "question":
      return (
        <h3 className="pt-1 text-[19px] font-bold leading-snug text-ink-900">
          {block.runs ? <Runs runs={block.runs} /> : block.text}
        </h3>
      );
    case "scripture":
      return (
        <figure className="rounded-2xl border border-ink-300 bg-white px-4 py-4">
          <figcaption className="mb-2 text-[12px] font-bold uppercase tracking-[0.14em] text-brand-500">
            {block.reference}
            {block.translation && <span className="text-ink-600"> · {block.translation}</span>}
          </figcaption>
          <blockquote className="text-[17px] leading-[1.6] text-ink-800">
            {block.verses.map((run, i) =>
              run.bold && /^\d+$/.test(run.text.trim()) ? (
                <sup key={i} className="mr-0.5 text-[11px] font-bold text-brand-500">
                  {run.text.trim()}
                </sup>
              ) : (
                <Runs key={i} runs={[run]} accent />
              )
            )}
          </blockquote>
        </figure>
      );
    case "numbered":
      return (
        <div className="flex items-start gap-3">
          <span className="w-8 flex-shrink-0 text-[34px] font-black leading-[0.95] text-brand-500">{block.number}</span>
          <p className="pt-[3px] text-[22px] font-bold leading-[1.25] tracking-[-0.01em] text-ink-900">
            <Runs runs={block.runs} accent />
          </p>
        </div>
      );
    case "quote":
      return (
        <p className="border-l-2 border-brand-300 pl-3 text-[15px] italic leading-relaxed text-ink-600">
          <Runs runs={block.runs} />
        </p>
      );
    default:
      return (
        <p className="text-[16px] leading-relaxed text-ink-800">
          <Runs runs={block.runs} accent />
        </p>
      );
  }
}
