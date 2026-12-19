/**
 * The notes a person leaves under sections of the outline ("Add note"). One note per
 * section, kept by the section's position: chunkNotes[i] belongs to section i.
 */

/** A copy of the section notes with one section's note replaced. Gaps become "". */
export function withChunkNote(
  notes: readonly (string | null | undefined)[],
  index: number,
  text: string,
): string[] {
  const length = Math.max(notes.length, index + 1);
  const next: string[] = [];
  for (let i = 0; i < length; i++) next.push(i === index ? text : (notes[i] ?? ""));
  return next;
}

/** True when a section's note has something in it besides spaces and blank lines. */
export function hasText(note: string | null | undefined): boolean {
  return (note ?? "").trim() !== "";
}

/**
 * The same words in the same sections give the same signature, however the list is padded
 * (older records hold null for a section with no note). Used to tell a real edit, which is
 * saved and stamped as the newest copy, from the page merely being shown again.
 */
export function notesSignature(
  freeNotes: string | null | undefined,
  chunkNotes: readonly (string | null | undefined)[] | null | undefined,
): string {
  const chunks = (chunkNotes ?? []).map((c) => c ?? "");
  while (chunks.length > 0 && chunks[chunks.length - 1] === "") chunks.pop();
  return JSON.stringify([freeNotes ?? "", chunks]);
}
