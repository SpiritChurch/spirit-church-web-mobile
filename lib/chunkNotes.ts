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
  blanks?: readonly (string | null | undefined)[] | null,
): string {
  const chunks = unpadded(chunkNotes);
  const filled = unpadded(blanks);
  // Fill-in-the-blank answers count as notes too. A message without any signs as it always did.
  return JSON.stringify(filled.length > 0 ? [freeNotes ?? "", chunks, filled] : [freeNotes ?? "", chunks]);
}

function unpadded(list: readonly (string | null | undefined)[] | null | undefined): string[] {
  const out = (list ?? []).map((c) => c ?? "");
  while (out.length > 0 && out[out.length - 1] === "") out.pop();
  return out;
}
