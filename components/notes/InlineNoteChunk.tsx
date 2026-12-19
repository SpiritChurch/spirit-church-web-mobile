"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { PlusCircle } from "lucide-react";
import { sentenceCase, toBlocks, type NoteBlock, type Run } from "@/lib/notesFormat";
import {
  CLOSE_EASING,
  CLOSE_MS,
  SPRING_MS,
  openKeyboardAt,
  prefersReducedMotion,
  revealAboveKeyboard,
  springEasing,
} from "@/lib/noteMotion";

interface InlineNoteChunkProps {
  lines: string[];
  chunkIndex: number;
  savedNote: string;
  onSaveNote: (text: string, chunkIndex: number) => void;
}

export function InlineNoteChunk({ lines, chunkIndex, savedNote, onSaveNote }: InlineNoteChunkProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const discardRef = useRef(false);
  const lastSavedRef = useRef("");
  const animsRef = useRef<Animation[]>([]);
  const cleanupRef = useRef<(() => void) | null>(null);

  // Stop anything still running if the chunk goes away mid-animation.
  useEffect(
    () => () => {
      animsRef.current.forEach((a) => a.cancel());
      cleanupRef.current?.();
    },
    [],
  );

  /** Current height of the shell, so a reversed tap starts where it is. */
  const currentHeight = () => shellRef.current?.getBoundingClientRect().height ?? 0;

  const stopRunning = () => {
    animsRef.current.forEach((a) => a.cancel());
    animsRef.current = [];
  };

  const open = () => {
    const shell = shellRef.current;
    const card = cardRef.current;
    const input = inputRef.current;
    const button = buttonRef.current;
    if (!shell || !card || !input || !button) return;

    const from = currentHeight();
    stopRunning();

    // Measure the open size first (all synchronous, still inside the tap).
    flushSync(() => setIsOpen(true));
    shell.hidden = false;
    shell.style.height = "auto";
    const to = shell.getBoundingClientRect().height;
    shell.style.height = `${from}px`;

    // 1. Start the keyboard with a stand-in the exact size and place of the
    //    open box, so iPhone scrolls once, to the right spot, while it opens.
    const r = button.getBoundingClientRect();
    cleanupRef.current?.();
    let handedOff = false;
    const proxy = openKeyboardAt(
      { top: r.bottom + window.scrollY, left: shell.getBoundingClientRect().left, width: shell.offsetWidth, height: to },
      () => handOff(),
    );
    cleanupRef.current = proxy.remove;

    function handOff() {
      if (handedOff) return;
      handedOff = true;
      // Anything typed into the stand-in carries over to the real box.
      const typed = proxy.take();
      if (typed) setInputValue((v) => v + typed);
      input!.focus({ preventScroll: true });
      proxy.remove();
      cleanupRef.current = null;
      revealAboveKeyboard(card!);
    }

    if (prefersReducedMotion()) {
      handOff();
      return;
    }

    // 2. The box springs open; everything below glides down with it.
    const ease = springEasing();
    shell.style.height = `${from}px`;
    const grow = shell.animate([{ height: `${from}px` }, { height: `${to}px` }], {
      duration: SPRING_MS,
      easing: ease,
    });
    const appear = card.animate(
      [
        { opacity: 0, transform: "translateY(-8px) scale(0.97)", filter: "blur(2px)" },
        { opacity: 1, transform: "none", filter: "blur(0)" },
      ],
      { duration: SPRING_MS - 80, delay: 40, easing: ease, fill: "backwards" },
    );
    animsRef.current = [grow, appear];

    // 3. Once it has room, the real box takes focus. The keyboard stays up.
    grow.finished
      .then(() => {
        shell.style.height = "auto";
        handOff();
        // The keyboard may still be settling; check again once it has.
        setTimeout(() => revealAboveKeyboard(card), 250);
      })
      .catch(() => {});
  };

  const close = () => {
    const shell = shellRef.current;
    const card = cardRef.current;
    if (!shell || !card) return;

    const from = currentHeight();
    stopRunning();
    cleanupRef.current?.();
    cleanupRef.current = null;

    // The keyboard slides down at the same time the box folds away.
    inputRef.current?.blur();
    setIsOpen(false);
    setInputValue("");
    lastSavedRef.current = "";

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
        { opacity: 1, transform: "none" },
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

  const handleBlur = () => {
    if (discardRef.current) {
      discardRef.current = false;
      return;
    }
    const trimmed = inputValue.trim();
    if (!trimmed || trimmed === lastSavedRef.current) return;
    onSaveNote(trimmed, chunkIndex);
    lastSavedRef.current = trimmed;
  };

  return (
    <div>
      <div className="select-text space-y-3">
        {toBlocks(lines).map((block, i) => (
          <NoteBlockView key={i} block={block} />
        ))}
      </div>

      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        onMouseDown={() => { if (isOpen) discardRef.current = true; }}
        onTouchStart={() => { if (isOpen) discardRef.current = true; }}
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

      {/* Height is driven from open()/close() so it can spring and reverse
          mid-flight; the card inside fades and settles into place. */}
      <div ref={shellRef} hidden className="overflow-hidden" style={{ height: 0 }}>
        <div ref={cardRef} className="px-0.5 pb-1 pt-2 will-change-transform">
          <textarea
            ref={inputRef}
            rows={4}
            value={inputValue}
            tabIndex={isOpen ? 0 : -1}
            onChange={(e) => setInputValue(e.target.value)}
            onBlur={handleBlur}
            placeholder="Type a note…"
            className="w-full resize-none rounded-xl border border-ink-300 bg-ink-200 px-4 py-3 text-[16px] leading-relaxed text-ink-900 placeholder:text-ink-500 focus:border-brand-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-200 transition-colors"
          />
        </div>
      </div>
    </div>
  );
}

function Runs({ runs, accent = false }: { runs: Run[]; accent?: boolean }) {
  return (
    <>
      {runs.map((run, i) => {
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

function NoteBlockView({ block }: { block: NoteBlock }) {
  switch (block.type) {
    case "heading":
      return (
        <div className="pt-2">
          <div className="mb-2 h-[3px] w-8 rounded-full bg-brand-500" />
          <h2 className="text-[22px] font-black leading-[1.15] tracking-[-0.01em] text-ink-900">
            {sentenceCase(block.text)}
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
      return <h3 className="pt-1 text-[19px] font-bold leading-snug text-ink-900">{block.text}</h3>;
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
        <div className="flex items-start gap-3.5">
          <span className="w-6 flex-shrink-0 text-[26px] font-black leading-none text-brand-500">{block.number}</span>
          <p className="pt-0.5 text-[16px] leading-relaxed text-ink-800">
            <Runs runs={block.runs} />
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
