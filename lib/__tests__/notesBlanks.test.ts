import { describe, expect, it } from "vitest";
import { applyUnderlines, extractUnderlined } from "@/lib/notesBlanks";
import { countBlanks, parseInline, toBlocks } from "@/lib/notesFormat";

// The shape of Google's public HTML export: styling by class, typography as entities.
const STYLE =
  '<style type="text/css">ol{margin:0;padding:0}.c3{color:#000000;font-weight:400;text-decoration:none;font-size:15pt}' +
  ".c0{color:#000000;font-weight:700;text-decoration:none}.c1{font-weight:700}" +
  ".c7{-webkit-text-decoration-skip:none;font-weight:400;text-decoration:underline;text-decoration-skip-ink:none}" +
  ".c8{font-weight:700;text-decoration:underline}.c9{color:#1155cc;text-decoration:underline}</style>";
const doc = (body: string) => `<html><head>${STYLE}</head><body class="c4 doc-content">${body}</body></html>`;

const HTML = doc(
  "<hr>" +
    '<p class="c2"><span class="c1">1:</span><span>&nbsp;Peace is a </span><span class="c7">picture</span><span class="c3">&nbsp;of what&rsquo;s coming.</span></p>' +
    '<p class="c2"><span class="c1">2:</span><span>&nbsp;You are a </span><span class="c7">piece </span><span class="c3">of it.</span></p>' +
    '<hr><p class="c2"><span class="c1">John 14:27 (NIV) - 27</span><span>&nbsp;Peace I leave with you; my </span><span class="c7">peace</span><span class="c3">&nbsp;I give you.</span></p>' +
    '<hr><p class="c2"><span class="c0">Jesus makes you </span><span class="c8">perfect</span><span class="c0">&nbsp;and </span><span class="c8">whole</span><span class="c0">.</span></p>' +
    '<p class="c2"><span>Read more at </span><span class="c9"><a class="c10" href="https://www.google.com/url?q=https://spiritchurch.co">spiritchurch.co</a></span></p>'
);

const LINES = [
  "---",
  "",
  "**1:** Peace is a picture of what’s coming.",
  "",
  "**2:** You are a piece of it.",
  "",
  "---",
  "",
  "**John 14:27 (NIV) \\- 27** Peace I leave with you; my peace I give you.",
  "",
  "---",
  "",
  "**Jesus makes you perfect and whole.**",
  "",
  "Read more at spiritchurch.co",
];

describe("extractUnderlined", () => {
  it("finds underlined words by class, with entities decoded", () => {
    const found = extractUnderlined(HTML).map((p) => ({ text: p.text, words: p.ranges.map(([a, b]) => p.text.slice(a, b)) }));
    expect(found).toEqual([
      { text: "1: Peace is a picture of what’s coming.", words: ["picture"] },
      { text: "2: You are a piece of it.", words: ["piece "] },
      { text: "John 14:27 (NIV) - 27 Peace I leave with you; my peace I give you.", words: ["peace"] },
      { text: "Jesus makes you perfect and whole.", words: ["perfect", "whole"] },
    ]);
  });

  it("reads inline styles too (the Drive export styles each span)", () => {
    const html =
      '<html><body class="doc-content"><p style="margin:0"><span>Peace is a </span>' +
      '<span style="text-decoration-skip-ink:none;-webkit-text-decoration-skip:none;text-decoration:underline">picture</span>' +
      '<span style="text-decoration:none">&nbsp;of it.</span></p></body></html>';
    const [p] = extractUnderlined(html);
    expect(p.text).toBe("Peace is a picture of it.");
    expect(p.ranges).toEqual([[11, 18]]);
  });

  it("skips links, which Google underlines on its own", () => {
    expect(extractUnderlined(HTML).some((p) => p.text.includes("spiritchurch.co"))).toBe(false);
  });

  it("returns nothing for a page that is not the doc", () => {
    expect(extractUnderlined("<html><body><h1>Sign in</h1><p>to continue to Docs</p></body></html>")).toEqual([]);
  });
});

describe("applyUnderlines", () => {
  const out = applyUnderlines(LINES, extractUnderlined(HTML));

  it("wraps each underlined word in its outline line", () => {
    expect(out[2]).toBe("**1:** Peace is a ++picture++ of what’s coming.");
    expect(out[4]).toBe("**2:** You are a ++piece++ of it.");
    expect(out[12]).toBe("**Jesus makes you ++perfect++ and ++whole++.**");
  });

  it("never makes a blank in scripture", () => {
    expect(out[8]).toBe(LINES[8]);
  });

  it("leaves every other line exactly as it was", () => {
    out.forEach((line, i) => {
      if (![2, 4, 12].includes(i)) expect(line).toBe(LINES[i]);
    });
  });

  it("picks the underlined occurrence when the word appears twice", () => {
    const html = doc('<p class="c2"><span>Peace is not the absence of trouble, </span><span class="c7">peace</span><span> is a person.</span></p>');
    const lines = ["Peace is not the absence of trouble, peace is a person."];
    expect(applyUnderlines(lines, extractUnderlined(html))).toEqual(["Peace is not the absence of trouble, ++peace++ is a person."]);
  });

  it("handles a word inside bold, italic and a list item", () => {
    const html = doc(
      '<p class="c2"><span>God is </span><span class="c8">faithful</span><span> always.</span></p>' +
        '<ol><li class="c2"><span>Start with </span><span class="c7">prayer</span><span>.</span></li></ol>'
    );
    const lines = ["God is **faithful** always.", "", "1. Start with prayer."];
    expect(applyUnderlines(lines, extractUnderlined(html))).toEqual([
      "God is **++faithful++** always.",
      "",
      "1. Start with ++prayer++.",
    ]);
  });

  it("matches a word whose punctuation Markdown escaped", () => {
    const html = doc('<p class="c2"><span>Be </span><span class="c7">all-in</span><span> today.</span></p>');
    expect(applyUnderlines(["Be all\\-in today."], extractUnderlined(html))).toEqual(["Be ++all\\-in++ today."]);
  });

  it("leaves a line alone when it cannot place the blank for certain", () => {
    // The underline crosses from plain into bold text.
    const html = doc('<p class="c2"><span>He is our </span><span class="c7">perfect </span><span class="c8">peace</span><span>.</span></p>');
    const lines = ["He is our perfect **peace**."];
    expect(applyUnderlines(lines, extractUnderlined(html))).toEqual(lines);
  });

  it("makes a typed ++ harmless, so only underlines are blanks", () => {
    const [line] = applyUnderlines(["C++ and ++this++ stay as typed."], []);
    expect(parseInline(line).some((r) => r.blank)).toBe(false);
    expect(parseInline(line).map((r) => r.text).join("")).toBe("C++ and ++this++ stay as typed.");
  });

  it("does nothing without the HTML", () => {
    expect(applyUnderlines(LINES, [])).toEqual(LINES);
  });

  it("gives the app blanks it can draw and count", () => {
    expect(countBlanks(out)).toBe(4);
    const blocks = toBlocks(out.slice(12, 13));
    expect(blocks[0]).toMatchObject({ type: "question", text: "Jesus makes you perfect and whole." });
  });
});
