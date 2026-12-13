import { describe, it, expect } from "vitest";
import { parseInline, plainText, sentenceCase, toBlocks } from "../notesFormat";

describe("parseInline", () => {
  it("splits bold and italic runs", () => {
    expect(parseInline("Things that cause people to **stumble** are *bound*")).toEqual([
      { text: "Things that cause people to " },
      { text: "stumble", bold: true },
      { text: " are " },
      { text: "bound", italic: true },
    ]);
  });

  it("unescapes Markdown escapes without treating them as markup", () => {
    expect(parseInline("Arise, O LORD\\! 2 \\* 3 \\- done")).toEqual([{ text: "Arise, O LORD! 2 * 3 - done" }]);
  });
});

describe("plainText", () => {
  it("drops markup", () => {
    expect(plainText("**John 10:10 (NIV) \\- 10** The thief")).toBe("John 10:10 (NIV) - 10 The thief");
    expect(plainText("Plain line")).toBe("Plain line");
  });
});

describe("toBlocks", () => {
  it("reads a scripture line from the Markdown export", () => {
    const [block] = toBlocks([
      "**Luke 17:1–2 (NIV) \\- 1** Jesus said: “Things that cause people to **stumble** are bound to come. **2** It would be better",
    ]);
    expect(block.type).toBe("scripture");
    if (block.type !== "scripture") return;
    expect(block.reference).toBe("Luke 17:1–2");
    expect(block.translation).toBe("NIV");
    expect(block.verses[0]).toEqual({ text: "1", bold: true });
    expect(block.verses.some((r) => r.text === "stumble" && r.bold)).toBe(true);
    expect(block.verses.some((r) => r.text === "2" && r.bold)).toBe(true);
  });

  it("finds headings, questions and numbered points", () => {
    const blocks = toBlocks([
      "**HOW TO RECONCILE**",
      "",
      "**1:** Go honestly.",
      "**What do you do when you’re the one who caused the offense?**",
      "**Sorry** means I feel bad. **Repentance** means I turn around.",
    ]);
    expect(blocks.map((b) => b.type)).toEqual(["heading", "numbered", "question", "paragraph"]);
    expect(blocks[1]).toEqual({ type: "numbered", number: "1", runs: [{ text: "Go honestly." }] });
  });

  it("keeps the old heuristics for plain-text notes", () => {
    const blocks = toBlocks(["HOW WE KNOW", "Points:", "“A quote”", "A normal line"]);
    expect(blocks.map((b) => b.type)).toEqual(["heading", "heading", "quote", "paragraph"]);
  });
});

describe("lists and headings", () => {
  it("groups short lines under a heading into a list", () => {
    const blocks = toBlocks(["**HOW WE KNOW**", "", "You keep score.", "", "You avoid them.", "", "You keep replaying it."]);
    expect(blocks.map((b) => b.type)).toEqual(["heading", "list"]);
    if (blocks[1].type === "list") expect(blocks[1].items).toHaveLength(3);
  });

  it("leaves two short lines as paragraphs", () => {
    const blocks = toBlocks(["**HOW WE KNOW**", "You keep score.", "You avoid them."]);
    expect(blocks.map((b) => b.type)).toEqual(["heading", "paragraph", "paragraph"]);
  });

  it("sentence-cases ALL CAPS headings but keeps I and God", () => {
    expect(sentenceCase("HOW WE KNOW WE’RE OFFENDED")).toBe("How we know we’re offended");
    expect(sentenceCase("HOW DO I KNOW I’VE FORGIVEN?")).toBe("How do I know I’ve forgiven?");
    expect(sentenceCase("TRUST GOD")).toBe("Trust God");
    expect(sentenceCase("Already mixed")).toBe("Already mixed");
  });
});
