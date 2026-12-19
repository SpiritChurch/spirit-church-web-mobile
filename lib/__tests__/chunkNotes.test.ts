import { describe, expect, it } from "vitest";
import { hasText, notesSignature, withChunkNote } from "../chunkNotes";

describe("withChunkNote", () => {
  it("replaces one section's note and leaves the others", () => {
    expect(withChunkNote(["a", "b", "c"], 1, "B")).toEqual(["a", "B", "c"]);
  });

  it("replaces rather than appends", () => {
    const once = withChunkNote([], 0, "Tes");
    expect(withChunkNote(once, 0, "Test")).toEqual(["Test"]);
  });

  it("fills the sections before a first note with empty notes", () => {
    expect(withChunkNote([], 2, "third")).toEqual(["", "", "third"]);
  });

  it("turns gaps from older saved records into empty notes", () => {
    const sparse: (string | null | undefined)[] = ["a", null, undefined];
    expect(withChunkNote(sparse, 0, "A")).toEqual(["A", "", ""]);
  });

  it("clears a note without moving the notes after it", () => {
    expect(withChunkNote(["a", "b", "c"], 1, "")).toEqual(["a", "", "c"]);
  });

  it("returns a new array every time", () => {
    const notes = ["a"];
    expect(withChunkNote(notes, 0, "a")).not.toBe(notes);
  });
});

describe("hasText", () => {
  it("is false for nothing, spaces and blank lines", () => {
    expect(hasText(undefined)).toBe(false);
    expect(hasText(null)).toBe(false);
    expect(hasText("")).toBe(false);
    expect(hasText("  \n ")).toBe(false);
  });

  it("is true once there is a word", () => {
    expect(hasText(" Peace\n")).toBe(true);
  });
});

describe("notesSignature", () => {
  it("is the same for the same notes however the list is padded", () => {
    expect(notesSignature("", ["a"])).toBe(notesSignature("", ["a", "", ""]));
    expect(notesSignature("", ["a", null, "c"])).toBe(notesSignature("", ["a", "", "c"]));
    expect(notesSignature("", [])).toBe(notesSignature(undefined, undefined));
  });

  it("changes when a note changes, moves section, or the free notes change", () => {
    const base = notesSignature("free", ["a", "b"]);
    expect(notesSignature("free", ["a", "B"])).not.toBe(base);
    expect(notesSignature("free", ["b", "a"])).not.toBe(base);
    expect(notesSignature("free!", ["a", "b"])).not.toBe(base);
    expect(notesSignature("", ["", "a"])).not.toBe(notesSignature("", ["a"]));
  });

  it("does not confuse free notes with a section note", () => {
    expect(notesSignature("a", [])).not.toBe(notesSignature("", ["a"]));
  });

  it("is unchanged by empty blanks and changes when a blank is filled", () => {
    const base = notesSignature("free", ["a"]);
    expect(notesSignature("free", ["a"], [])).toBe(base);
    expect(notesSignature("free", ["a"], ["", ""])).toBe(base);
    expect(notesSignature("free", ["a"], ["picture"])).not.toBe(base);
    expect(notesSignature("free", ["a"], ["picture"])).toBe(notesSignature("free", ["a"], ["picture", ""]));
    expect(notesSignature("free", ["a"], ["", "picture"])).not.toBe(notesSignature("free", ["a"], ["picture"]));
    expect(notesSignature("", [], ["a"])).not.toBe(notesSignature("", ["a"]));
  });
});
