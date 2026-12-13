"use client";

import { InlineNoteChunk } from "./InlineNoteChunk";

interface SermonOutlineProps {
  chunks: string[][];
  chunkNotes: string[];
  onSaveNote: (text: string, chunkIndex: number) => void;
}

export function SermonOutline({ chunks, chunkNotes, onSaveNote }: SermonOutlineProps) {
  return (
    <div className="px-4 pb-2">
      <div className="space-y-0">
        {chunks.map((chunk, i) => (
          <div key={i}>
            <InlineNoteChunk
              lines={chunk}
              chunkIndex={i}
              savedNote={chunkNotes[i] ?? ""}
              onSaveNote={onSaveNote}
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
