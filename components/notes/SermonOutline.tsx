"use client";

import { useMemo } from "react";
import { blankStarts } from "@/lib/notesFormat";
import { BlankStartContext, BlanksContext } from "./BlankInput";
import { InlineNoteChunk } from "./InlineNoteChunk";

interface SermonOutlineProps {
  chunks: string[][];
  chunkNotes: string[];
  /** What the person typed into each fill-in-the-blank, in reading order. */
  blanks: string[];
  onChangeBlank: (text: string, index: number) => void;
  onChangeNote: (text: string, chunkIndex: number) => void;
  onCommitNote: () => void;
  onRemoveNote: (text: string, chunkIndex: number) => void;
}

export function SermonOutline({
  chunks,
  chunkNotes,
  blanks,
  onChangeBlank,
  onChangeNote,
  onCommitNote,
  onRemoveNote,
}: SermonOutlineProps) {
  // Each chunk numbers its own blanks from 0; this is how many come before it.
  const starts = useMemo(() => blankStarts(chunks), [chunks]);
  const blanksValue = useMemo(() => ({ values: blanks, onChange: onChangeBlank }), [blanks, onChangeBlank]);

  return (
    <div className="px-4 pb-2">
      <BlanksContext.Provider value={blanksValue}>
        <div className="space-y-0">
          {chunks.map((chunk, i) => (
            <div key={i}>
              <BlankStartContext.Provider value={starts[i]}>
                <InlineNoteChunk
                  lines={chunk}
                  chunkIndex={i}
                  savedNote={chunkNotes[i] ?? ""}
                  onChangeNote={onChangeNote}
                  onCommitNote={onCommitNote}
                  onRemoveNote={onRemoveNote}
                />
              </BlankStartContext.Provider>
              {i < chunks.length - 1 && <div className="h-6" />}
            </div>
          ))}
        </div>
      </BlanksContext.Provider>
    </div>
  );
}
