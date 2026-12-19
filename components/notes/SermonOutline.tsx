"use client";

import { InlineNoteChunk } from "./InlineNoteChunk";

interface SermonOutlineProps {
  chunks: string[][];
  chunkNotes: string[];
  onChangeNote: (text: string, chunkIndex: number) => void;
  onCommitNote: () => void;
  onRemoveNote: (text: string, chunkIndex: number) => void;
}

export function SermonOutline({
  chunks,
  chunkNotes,
  onChangeNote,
  onCommitNote,
  onRemoveNote,
}: SermonOutlineProps) {
  return (
    <div className="px-4 pb-2">
      <div className="space-y-0">
        {chunks.map((chunk, i) => (
          <div key={i}>
            <InlineNoteChunk
              lines={chunk}
              chunkIndex={i}
              savedNote={chunkNotes[i] ?? ""}
              onChangeNote={onChangeNote}
              onCommitNote={onCommitNote}
              onRemoveNote={onRemoveNote}
            />
            {i < chunks.length - 1 && (
              <div className="h-6" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
