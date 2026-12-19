"use client";

import { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from "react";
import { toast } from "sonner";
import { SermonOutline } from "./SermonOutline";
import { NoteEditor } from "./NoteEditor";
import { FloatingNoteButton } from "./FloatingNoteButton";
import { MyNotesModal } from "./MyNotesModal";
import { MySpiritSyncCard, type SyncStatus } from "./MySpiritSyncCard";
import { getNotes, saveNotes, deleteNotes } from "@/lib/notesStorage";
import { hasText, notesSignature, withChunkNote } from "@/lib/chunkNotes";
import { useMySpirit } from "@/lib/useMySpirit";
import { forgetAccount } from "@/lib/mySpirit";
import { pullMessage, pushMessage, uploadUnsynced, type SyncOutcome } from "@/lib/notesSync";

interface NotesClientProps {
  messageId: string;
  sermonTitle: string;
  speaker: string;
  date: string;
  outlineLines: string[];
}

/** Wait this long after the last keystroke before saving to MySpirit. */
const PUSH_DELAY_MS = 1500;

let uploadedThisLoad = false;

function chunkLines(lines: string[]): string[][] {
  const chunks: string[][] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (/^[_-]{3,}$/.test(line.trim())) {
      if (current.length > 0) chunks.push(current);
      current = [];
    } else {
      current.push(line);
    }
  }
  if (current.length > 0) chunks.push(current);
  return chunks.length > 0 ? chunks : [lines];
}

export function NotesClient({ messageId, sermonTitle, speaker, date, outlineLines }: NotesClientProps) {
  const [freeNotes, setFreeNotes] = useState<string>("");
  const [chunkNotes, setChunkNotes] = useState<string[]>([]);
  // What the person typed into the outline's fill-in-the-blank words, in reading order.
  const [blanks, setBlanks] = useState<string[]>([]);
  const [isNotesModalOpen, setIsNotesModalOpen] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("idle");
  // The notes as this phone last saved or loaded them. Only a real edit is written: a write
  // stamps a new updatedAt, and the copy with the latest stamp wins everywhere, so showing
  // the page again (new props, signing in) must never count as one.
  const savedSignatureRef = useRef(notesSignature("", []));
  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const account = useMySpirit();
  const signedIn = account.status === "signed-in";
  // Read through refs in the save effect so signing in never counts as an edit (an edit
  // stamps a new updatedAt, which would beat a newer copy saved from another phone).
  const signedInRef = useRef(signedIn);

  const applyOutcome = useCallback((outcome: SyncOutcome) => {
    if (outcome === "signed-out") {
      // The MySpirit login ran out while the page was open. Notes stay on this phone.
      forgetAccount();
      setSyncStatus("error");
      return;
    }
    setSyncStatus(outcome === "saved" ? "saved" : "error");
  }, []);

  const flushPush = useCallback(async () => {
    if (pushTimerRef.current) {
      clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
    setSyncStatus("saving");
    applyOutcome(await pushMessage(messageId));
  }, [messageId, applyOutcome]);
  const flushPushRef = useRef(flushPush);
  useEffect(() => {
    signedInRef.current = signedIn;
    flushPushRef.current = flushPush;
  }, [signedIn, flushPush]);

  // Load this phone's copy first so the page works offline and without signing in. Before
  // the first paint where it can be, so saved notes are in their boxes from the start
  // instead of popping in a frame later.
  useLayoutEffect(() => {
    const record = getNotes(messageId);
    const free = record?.freeNotes ?? "";
    const chunks = record?.chunkNotes ?? [];
    const filled = record?.blanks ?? [];
    savedSignatureRef.current = notesSignature(free, chunks, filled);
    setFreeNotes(free);
    setChunkNotes(chunks);
    setBlanks(filled);
    setIsHydrated(true);
  }, [messageId]);

  // Once we know someone is signed in: send anything taken before sign-in or offline, then
  // bring this message up to date (another phone may have a newer copy).
  useEffect(() => {
    if (!isHydrated || !signedIn) return;
    let live = true;
    (async () => {
      setSyncStatus("saving");
      try {
        if (!uploadedThisLoad) {
          uploadedThisLoad = true;
          const up = await uploadUnsynced();
          if (up === "signed-out") return applyOutcome(up);
        }
        const newer = await pullMessage(messageId);
        if (!live) return;
        if (newer) {
          savedSignatureRef.current = notesSignature(newer.freeNotes, newer.chunkNotes, newer.blanks);
          setFreeNotes(newer.freeNotes ?? "");
          setChunkNotes(newer.chunkNotes ?? []);
          setBlanks(newer.blanks ?? []);
        }
        setSyncStatus("saved");
      } catch {
        if (live) setSyncStatus("error");
      }
    })();
    return () => {
      live = false;
    };
  }, [isHydrated, signedIn, messageId, applyOutcome]);

  useEffect(() => {
    if (!isHydrated) return;
    const signature = notesSignature(freeNotes, chunkNotes, blanks);
    if (signature === savedSignatureRef.current) return;
    savedSignatureRef.current = signature;
    const hasBlanks = blanks.some(hasText);
    const hasContent = freeNotes.trim() !== "" || chunkNotes.some(hasText) || hasBlanks;
    if (hasContent) {
      saveNotes({
        messageId,
        title: sermonTitle,
        speaker,
        date,
        outlineLines,
        freeNotes,
        chunkNotes,
        ...(hasBlanks ? { blanks } : {}),
        updatedAt: new Date().toISOString(),
      });
    } else {
      deleteNotes(messageId);
    }
    if (signedInRef.current) {
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
      pushTimerRef.current = setTimeout(() => void flushPushRef.current(), PUSH_DELAY_MS);
    }
  }, [freeNotes, chunkNotes, blanks, isHydrated, messageId, sermonTitle, speaker, date, outlineLines]);

  // Don't lose the last few keystrokes when the person locks the phone or leaves the page.
  useEffect(() => {
    if (!signedIn) return;
    const onHide = () => {
      if (document.visibilityState === "hidden" && pushTimerRef.current) void flushPush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
      if (pushTimerRef.current) void flushPush();
    };
  }, [signedIn, flushPush]);

  const chunks = useMemo(() => chunkLines(outlineLines), [outlineLines]);
  const hasNotes = freeNotes.trim() !== "" || chunkNotes.some(hasText) || blanks.some(hasText);

  // A blank is saved the same way a section's note is: each keystroke, to this phone at
  // once and to MySpirit a moment later.
  const changeBlank = useCallback((text: string, index: number) => {
    setBlanks((prev) => withChunkNote(prev, index, text));
  }, []);

  // A section's box is its note: each keystroke replaces that section's note (the save
  // effect above writes it to this phone at once and to MySpirit a moment later), so a
  // note is never lost by leaving the page with the box still open.
  const changeChunkNote = useCallback((text: string, chunkIndex: number) => {
    setChunkNotes((prev) => withChunkNote(prev, chunkIndex, text));
  }, []);

  const noteCommitted = useCallback(() => {
    toast.success("Notes saved");
  }, []);

  const removeChunkNote = useCallback((text: string, chunkIndex: number) => {
    setChunkNotes((prev) => withChunkNote(prev, chunkIndex, ""));
    if (!hasText(text)) return;
    toast("Note removed", {
      duration: 6000,
      action: {
        label: "Undo",
        onClick: () => setChunkNotes((prev) => withChunkNote(prev, chunkIndex, text)),
      },
    });
  }, []);

  return (
    <>
      <MySpiritSyncCard account={account} syncStatus={syncStatus} hasNotes={hasNotes} />
      <SermonOutline
        chunks={chunks}
        chunkNotes={chunkNotes}
        blanks={blanks}
        onChangeBlank={changeBlank}
        onChangeNote={changeChunkNote}
        onCommitNote={noteCommitted}
        onRemoveNote={removeChunkNote}
      />
      <NoteEditor
        notes={freeNotes}
        onNotesChange={setFreeNotes}
        sermonTitle={sermonTitle}
        speaker={speaker}
        outlineChunks={chunks}
        chunkNotes={chunkNotes}
        blanks={blanks}
      />
      <FloatingNoteButton
        onOpenNotesModal={() => setIsNotesModalOpen(true)}
      />
      <MyNotesModal
        isOpen={isNotesModalOpen}
        onClose={() => setIsNotesModalOpen(false)}
        notes={freeNotes}
        onNotesChange={setFreeNotes}
        sermonTitle={sermonTitle}
        speaker={speaker}
        outlineChunks={chunks}
        chunkNotes={chunkNotes}
        blanks={blanks}
      />
    </>
  );
}
