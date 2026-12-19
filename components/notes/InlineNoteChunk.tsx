"use client";

import { useRef, useState } from "react";
import { PlusCircle } from "lucide-react";
import { sentenceCase, toBlocks, type NoteBlock, type Run } from "@/lib/notesFormat";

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
  const discardRef = useRef(false);
  const lastSavedRef = useRef("");

  const handleToggle = () => {
    if (!isOpen) {
      setIsOpen(true);
      // Focus inside the tap so iPhone opens the keyboard right away, without
      // jumping the page while the box is still growing.
      inputRef.current?.focus({ preventScroll: true });
    } else {
      setIsOpen(false);
      setInputValue("");
      lastSavedRef.current = "";
    }
  };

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
        type="button"
        onClick={handleToggle}
        onMouseDown={() => { if (isOpen) discardRef.current = true; }}
        onTouchStart={() => { if (isOpen) discardRef.current = true; }}
        className="ml-auto mt-3 flex w-fit items-center gap-1.5 rounded-full border border-ink-300 px-3.5 py-1.5 text-[12px] font-semibold text-ink-700 transition-opacity active:opacity-60"
      >
        <PlusCircle
          size={15}
          strokeWidth={1.75}
          className={`transition-transform duration-200 ${isOpen ? "rotate-45" : ""}`}
        />
        {isOpen ? "Remove note" : "Add note"}
      </button>

      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${
          isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
        onTransitionEnd={(e) => {
          if (isOpen && e.propertyName === "grid-template-rows") {
            inputRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
          }
        }}
      >
        <div className="-mx-1 overflow-hidden px-1 pb-1">
          <textarea
            ref={inputRef}
            rows={4}
            value={inputValue}
            tabIndex={isOpen ? 0 : -1}
            aria-hidden={!isOpen}
            onChange={(e) => setInputValue(e.target.value)}
            onBlur={handleBlur}
            placeholder="Type a note…"
            className={`mt-2 w-full resize-none rounded-xl border border-ink-300 bg-ink-200 px-4 py-3 text-[16px] leading-relaxed text-ink-900 placeholder:text-ink-500 focus:border-brand-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-200 transition-[background-color,border-color,box-shadow,transform] duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${
              isOpen ? "translate-y-0" : "-translate-y-2"
            }`}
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
