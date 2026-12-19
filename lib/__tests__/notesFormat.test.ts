import { describe, it, expect } from "vitest";
import {
  blankRuns,
  blankStarts,
  countBlanks,
  isBlankAnswer,
  parseInline,
  plainLines,
  plainText,
  sentenceCase,
  toBlocks,
} from "../notesFormat";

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

describe("a whole point typed in bold", () => {
  it("is a numbered point, without the number or the bold", () => {
    expect(toBlocks(["**1\\. Release the Picture**"])).toEqual([
      { type: "numbered", number: "1", runs: [{ text: "Release the Picture" }] },
    ]);
    expect(toBlocks(["**2) Receive His Piece**"])).toEqual([
      { type: "numbered", number: "2", runs: [{ text: "Receive His Piece" }] },
    ]);
  });

  it("keeps a blank in the point", () => {
    const [block] = toBlocks(["**1\\. Release the ++Picture++**"]);
    expect(block).toEqual({
      type: "numbered",
      number: "1",
      runs: [{ text: "Release the " }, { text: "Picture", blank: true, blankIndex: 0 }],
    });
  });

  it("reads a typed number the same way when the line is not bold", () => {
    expect(toBlocks(["1\\. Release the Picture"])).toEqual([
      { type: "numbered", number: "1", runs: [{ text: "Release the Picture" }] },
    ]);
  });

  it("leaves other bold lines alone", () => {
    expect(toBlocks(["**2 Corinthians is a letter**"])[0].type).toBe("question");
    expect(toBlocks(["**God didn’t come to make imperfect pictures perfect; He came to make broken pieces whole.**"])[0].type).toBe(
      "question"
    );
    expect(toBlocks(["**2026. A year in review**"])[0].type).toBe("question");
    expect(toBlocks(["**1.**"])[0].type).not.toBe("scripture");
    expect(toBlocks(["**Matthew 1:19 (NIV) \\- 19** Because Joseph her husband was faithful"])[0].type).toBe("scripture");
  });
});

describe("fill-in-the-blank words (++word++)", () => {
  it("turns a marked word into one blank run", () => {
    expect(parseInline("Peace is a ++picture++ of what’s coming.")).toEqual([
      { text: "Peace is a " },
      { text: "picture", blank: true },
      { text: " of what’s coming." },
    ]);
  });

  it("keeps the style around and inside a blank", () => {
    expect(parseInline("**Jesus makes you ++perfect++ and ++whole++.**")).toEqual([
      { text: "Jesus makes you ", bold: true },
      { text: "perfect", bold: true, blank: true },
      { text: " and ", bold: true },
      { text: "whole", bold: true, blank: true },
      { text: ".", bold: true },
    ]);
    expect(parseInline("God is **++faithful++** always.")).toEqual([
      { text: "God is " },
      { text: "faithful", bold: true, blank: true },
      { text: " always." },
    ]);
  });

  it("leaves a stray or escaped mark as plain text", () => {
    expect(parseInline("C++ is a language")).toEqual([{ text: "C++ is a language" }]);
    expect(parseInline("2 \\+\\+ 2 and \\+\\+ 3")).toEqual([{ text: "2 ++ 2 and ++ 3" }]);
    expect(plainText("Peace is a ++picture++.")).toBe("Peace is a picture.");
  });

  it("never makes a blank inside scripture", () => {
    const blocks = toBlocks(["**John 14:27 (NIV) \\- 27** ++Peace++ I leave with you; my ++peace++ I give you."]);
    expect(blocks[0].type).toBe("scripture");
    expect(blankRuns(blocks)).toEqual([]);
    expect(countBlanks(["**John 14:27 (NIV) \\- 27** ++Peace++ I leave with you."])).toBe(0);
    const [block] = blocks;
    if (block.type !== "scripture") throw new Error("not scripture");
    expect(block.verses.map((run) => run.text).join("")).toContain("Peace I leave with you");
    expect(block.verses.some((run) => run.blank)).toBe(false);
  });

  it("numbers the blanks of a section in reading order", () => {
    const lines = [
      "**1:** Peace is a ++picture++ of what’s coming.",
      "**2:** You are a ++piece++ of it.",
      "**Jesus makes you ++perfect++ and ++whole++.**",
    ];
    const runs = blankRuns(toBlocks(lines));
    expect(runs.map((run) => [run.blankIndex, run.text])).toEqual([
      [0, "picture"],
      [1, "piece"],
      [2, "perfect"],
      [3, "whole"],
    ]);
    expect(countBlanks(lines)).toBe(4);
    expect(countBlanks(["No blanks here."])).toBe(0);
  });

  it("knows how many blanks come before each section", () => {
    const chunks = [
      ["**1:** Peace is a ++picture++ of what’s coming."],
      ["No blanks here."],
      ["**Jesus makes you ++perfect++ and ++whole++.**"],
      ["One ++more++."],
    ];
    expect(blankStarts(chunks)).toEqual([0, 1, 1, 3]);
    expect(blankStarts([])).toEqual([]);
  });

  it("keeps blanks in headings and questions", () => {
    const blocks = toBlocks(["# The ++gospel++ changes everything", "What does ++peace++ mean to you?"]);
    expect(blankRuns(blocks).map((run) => run.text)).toEqual(["gospel", "peace"]);
  });

  it("accepts the right word however it is typed", () => {
    expect(isBlankAnswer("Picture", "picture")).toBe(true);
    expect(isBlankAnswer("  picture. ", "picture")).toBe(true);
    expect(isBlankAnswer("what's", "what’s")).toBe(true);
    expect(isBlankAnswer("pitcher", "picture")).toBe(false);
    expect(isBlankAnswer("", "picture")).toBe(false);
    expect(isBlankAnswer("", "")).toBe(false);
  });

  it("shares what was typed, never the answer", () => {
    const lines = ["**1:** Peace is a ++picture++ of what’s coming.", "**Jesus makes you ++perfect++ and ++whole++.**"];
    const typed = ["picture", "", "hole"];
    expect(plainLines(lines, (n) => typed[n] ?? "")).toEqual([
      "1: Peace is a picture of what’s coming.",
      "Jesus makes you _____ and hole.",
    ]);
  });
});
