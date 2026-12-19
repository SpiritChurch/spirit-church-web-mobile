"use client";

import { createContext, useContext, type KeyboardEvent } from "react";
import { isBlankAnswer, type Run } from "@/lib/notesFormat";

interface BlanksValue {
  /** What the person typed, one entry per blank in the whole message. */
  values: readonly string[];
  onChange: (text: string, index: number) => void;
}

/** The message's fill-in-the-blank answers. Without a provider, blanks are read-only and empty. */
export const BlanksContext = createContext<BlanksValue>({ values: [], onChange: () => {} });

/** How many blanks come before this chunk, so each blank knows its place in the message. */
export const BlankStartContext = createContext(0);

const MIN_CHARS = 4;
const MAX_CHARS = 40;

/**
 * A fill-in-the-blank word: a short box in the line of text that the person
 * types the word into. What they type is theirs (nothing is marked wrong); when
 * it is the word, the box settles into the sentence.
 *
 * The text is never smaller than 16px, or iPhone zooms the page on focus.
 */
export function BlankInput({ run }: { run: Run }) {
  const { values, onChange } = useContext(BlanksContext);
  const index = useContext(BlankStartContext) + (run.blankIndex ?? 0);
  const value = values[index] ?? "";
  const answer = run.text.trim();
  const solved = isBlankAnswer(value, answer);
  const chars = Math.min(MAX_CHARS, Math.max(MIN_CHARS, answer.length, value.length));

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") e.currentTarget.blur();
  };

  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value, index)}
      onKeyDown={onKeyDown}
      maxLength={MAX_CHARS}
      aria-label={`Fill in the blank, ${answer.length} letters`}
      autoCapitalize="none"
      autoCorrect="off"
      autoComplete="off"
      spellCheck={false}
      enterKeyHint="done"
      data-blank={solved ? "solved" : value === "" ? "empty" : "typed"}
      style={{ width: `calc(${chars}ch + 0.9em)` }}
      className={`note-blank border-brand-400 text-brand-500 ring-brand-200 ${solved ? "" : "bg-brand-50"} ${
        run.italic ? "italic" : ""
      }`}
    />
  );
}
