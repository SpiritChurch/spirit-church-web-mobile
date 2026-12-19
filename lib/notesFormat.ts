/**
 * Sermon notes formatting.
 *
 * The notes Google Doc is fetched as Markdown (export?format=md), so its bold
 * and italic text survives as `**bold**` / `*italic*`. Older saved notes and
 * the plain-text fallback have no markup; those lines still render with the
 * old heuristics (ALL CAPS = heading, leading quote = quote).
 *
 * Block types, in the order they are detected:
 *  - scripture: a chunk that starts with `**Book 1:2 (NIV) - 2** text…`
 *  - heading:   a line that is all bold and ALL CAPS ("HOW TO RECONCILE")
 *  - question:  a line that is all bold and is not ALL CAPS
 *  - numbered:  `**1:** text` or `1. text`
 *  - quote:     a line starting with a quote mark
 *  - paragraph: anything else
 *  - list:      3+ short plain lines right after a heading, shown as tiles
 *
 * Fill-in-the-blank: a word underlined in the Google Doc arrives wrapped in
 * `++word++` (lib/notesBlanks.ts adds the marks, because the Markdown export
 * drops underlines). It parses to a run with `blank: true`, drawn as a box the
 * person types the word into. Scripture never has blanks.
 */

export interface Run {
  text: string;
  bold?: boolean;
  italic?: boolean;
  /** A fill-in-the-blank word: `text` is the answer. */
  blank?: boolean;
  /** Which blank this is, counting from the first one in the chunk. Set by toBlocks. */
  blankIndex?: number;
}

/** Wraps a fill-in-the-blank word in a notes line. */
export const BLANK_MARK = "++";

export type NoteBlock =
  | { type: "scripture"; reference: string; translation?: string; verses: Run[] }
  | { type: "heading"; text: string; runs?: Run[] }
  | { type: "question"; text: string; runs?: Run[] }
  | { type: "numbered"; number: string; runs: Run[] }
  | { type: "quote"; runs: Run[] }
  | { type: "paragraph"; runs: Run[] }
  | { type: "list"; items: Run[][] };

// Private-use stand-ins for escaped characters, so `\*` never reads as markup.
const ESC_STAR = "";
const ESC_UNDERSCORE = "";
const ESC_PLUS = "";

function protectEscapes(text: string): string {
  return text
    .replace(/\\\*/g, ESC_STAR)
    .replace(/\\_/g, ESC_UNDERSCORE)
    .replace(/\\\+/g, ESC_PLUS)
    .replace(/\\([\\`{}\[\]()#+\-.!>~|<])/g, "$1");
}

function restoreEscapes(text: string): string {
  return text
    .replace(new RegExp(ESC_STAR, "g"), "*")
    .replace(new RegExp(ESC_UNDERSCORE, "g"), "_")
    .replace(new RegExp(ESC_PLUS, "g"), "+");
}

/** Splits a Markdown line into bold / italic runs, and its `++blank++` words. */
export function parseInline(line: string): Run[] {
  const text = protectEscapes(line);
  const styled: Run[] = [];
  const pattern = /\*\*\*(.+?)\*\*\*|\*\*(.+?)\*\*|\*(?!\s)(.+?)\*|_(?!\s)(.+?)_/g;
  let last = 0;
  for (const m of text.matchAll(pattern)) {
    const index = m.index ?? 0;
    if (index > last) styled.push({ text: text.slice(last, index) });
    if (m[1] !== undefined) styled.push({ text: m[1], bold: true, italic: true });
    else if (m[2] !== undefined) styled.push({ text: m[2], bold: true });
    else styled.push({ text: m[3] ?? m[4] ?? "", italic: true });
    last = index + m[0].length;
  }
  if (last < text.length) styled.push({ text: text.slice(last) });

  const runs = splitBlanks(styled).map((run) => ({ ...run, text: restoreEscapes(run.text) }));
  return mergeRuns(runs.filter((r) => r.text !== ""));
}

/**
 * Turns `++word++` into blank runs. The marks may sit inside or around bold and
 * italic, so they are read as on / off switches across the styled runs. A line
 * with an odd number of marks has no blanks: its marks stay as typed.
 */
function splitBlanks(styled: Run[]): Run[] {
  const marks = styled.reduce((n, run) => n + run.text.split(BLANK_MARK).length - 1, 0);
  if (marks === 0 || marks % 2 !== 0) return styled;
  const out: Run[] = [];
  let inBlank = false;
  for (const run of styled) {
    run.text.split(BLANK_MARK).forEach((part, i) => {
      if (i > 0) inBlank = !inBlank;
      if (part !== "") out.push(inBlank ? { ...run, text: part, blank: true } : { ...run, text: part });
    });
  }
  return out;
}

function mergeRuns(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const run of runs) {
    const prev = out[out.length - 1];
    const sameStyle = !!prev && !!prev.bold === !!run.bold && !!prev.italic === !!run.italic;
    // One blank is one run, even where its word is part bold.
    if (prev && !!prev.blank === !!run.blank && (run.blank || sameStyle)) prev.text += run.text;
    else out.push({ ...run });
  }
  return out;
}

/** The line as plain text, for sharing and copying notes. */
export function plainText(line: string): string {
  return parseInline(line.replace(/^#{1,6}\s+/, ""))
    .map((r) => r.text)
    .join("");
}

/**
 * A chunk's lines as plain text for sharing and copying. Each fill-in-the-blank
 * shows what the person typed (`typed` gets the blank's number in the chunk),
 * or a gap if they left it empty, never the answer.
 */
export function plainLines(lines: string[], typed: (blankIndex: number) => string): string[] {
  let next = 0;
  return lines.map((line) => {
    const inline = line.trim().replace(/^#{1,6}\s+/, "");
    if (!inline.includes(BLANK_MARK) || scriptureBlock(line.trim())) return plainText(line);
    return parseInline(inline)
      .map((run) => (run.blank ? typed(next++).trim() || "_____" : run.text))
      .join("");
  });
}

function isAllBold(runs: Run[]): boolean {
  const visible = runs.filter((r) => r.text.trim() !== "");
  return visible.length > 0 && visible.every((r) => r.bold);
}

const POINT_PREFIX = /^\s*(\d{1,2})[.:)]\s+/;

/**
 * "1. Release the Picture" with the whole line in bold is a numbered point.
 * The number comes off the front and the bold comes off the words: the point
 * is drawn in its own heavy style, so bold here is not emphasis.
 */
function boldPoint(runs: Run[]): NoteBlock | null {
  const first = runs[0];
  if (!first || first.blank) return null;
  const m = first.text.match(POINT_PREFIX);
  if (!m) return null;
  const rest = [{ ...first, text: first.text.slice(m[0].length) }, ...runs.slice(1)]
    .filter((run) => run.text !== "")
    .map((run) => {
      const copy = { ...run };
      delete copy.bold;
      return copy;
    });
  if (rest.every((run) => run.text.trim() === "")) return null;
  return { type: "numbered", number: m[1], runs: mergeRuns(rest) };
}

function isAllCaps(text: string): boolean {
  return /[A-Z]/.test(text) && text === text.toUpperCase();
}

// "John 10:10 (NIV) - 10", "Luke 17:1–2 (NIV) - 1", "1 Peter 2:23 - 23"
const SCRIPTURE_REF = /^(.+?\d+:\d+(?:[–-]\d+(?::\d+)?)?)\s*(?:\(([A-Za-z]+)\))?\s*[-–]\s*(\d+)\s*$/;

/** The same run as ordinary text: no blank. */
function plainRun(run: Run): Run {
  const copy = { ...run };
  delete copy.blank;
  return copy;
}

function scriptureBlock(line: string): NoteBlock | null {
  const runs = parseInline(line);
  const first = runs[0];
  if (!first?.bold) return null;
  const m = first.text.trim().match(SCRIPTURE_REF);
  if (!m) return null;
  // Scripture is never a fill-in-the-blank, even if a word in it was marked.
  const rest = mergeRuns(runs.slice(1).map(plainRun));
  const verses: Run[] = [{ text: m[3], bold: true }, ...rest];
  return { type: "scripture", reference: m[1].trim(), translation: m[2], verses };
}

// Words that keep a capital when an ALL CAPS heading is sentence-cased.
const KEEP_CAPS = /\b(i|i[’']\w+|god|jesus|christ|lord|holy|spirit|bible|father|son)\b/g;

/** "HOW WE KNOW WE’RE OFFENDED" → "How we know we’re offended". */
export function sentenceCase(text: string): string {
  if (!isAllCaps(text)) return text;
  const lower = text.toLowerCase().replace(KEEP_CAPS, (w) => w.charAt(0).toUpperCase() + w.slice(1));
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

const LIST_MIN = 3;
const LIST_MAX_CHARS = 70;

function isListLine(block: NoteBlock): block is { type: "paragraph"; runs: Run[] } {
  if (block.type !== "paragraph") return false;
  const text = block.runs.map((r) => r.text).join("");
  return text.length <= LIST_MAX_CHARS && !block.runs.some((r) => r.bold);
}

/** Groups short plain lines that follow a heading into one tile list. */
function groupLists(blocks: NoteBlock[]): NoteBlock[] {
  const out: NoteBlock[] = [];
  let i = 0;
  while (i < blocks.length) {
    const block = blocks[i];
    out.push(block);
    i++;
    if (block.type !== "heading") continue;
    let j = i;
    while (j < blocks.length && isListLine(blocks[j])) j++;
    if (j - i >= LIST_MIN) {
      out.push({ type: "list", items: blocks.slice(i, j).map((b) => (b as { runs: Run[] }).runs) });
      i = j;
    }
  }
  return out;
}

/** Turns one chunk of note lines (between `---` rules) into display blocks. */
export function toBlocks(lines: string[]): NoteBlock[] {
  const blocks = groupLists(lineBlocks(lines));
  blankRuns(blocks).forEach((run, i) => {
    run.blankIndex = i;
  });
  return blocks;
}

/** The chunk's fill-in-the-blank runs, in reading order. */
export function blankRuns(blocks: NoteBlock[]): Run[] {
  const out: Run[] = [];
  for (const block of blocks) {
    const groups: Run[][] =
      block.type === "list" ? block.items : block.type === "scripture" ? [] : [block.runs ?? []];
    for (const runs of groups) for (const run of runs) if (run.blank) out.push(run);
  }
  return out;
}

/** How many fill-in-the-blank words a chunk of note lines has. */
export function countBlanks(lines: string[]): number {
  return lines.some((line) => line.includes(BLANK_MARK)) ? blankRuns(toBlocks(lines)).length : 0;
}

/**
 * For each chunk, how many blanks come before it in the message. A chunk
 * numbers its own blanks from 0; adding this gives the blank's place in what
 * is saved (`blanks` in the record).
 */
export function blankStarts(chunks: string[][]): number[] {
  const starts: number[] = [];
  chunks.reduce((before, chunk) => {
    starts.push(before);
    return before + countBlanks(chunk);
  }, 0);
  return starts;
}

const tidyWord = (word: string) =>
  word
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, " ")
    .replace(/^[\s.,;:!?"'()-]+|[\s.,;:!?"'()-]+$/g, "");

/** True when what was typed is the blank's word: case, edge punctuation and curly quotes don't count. */
export function isBlankAnswer(typed: string, answer: string): boolean {
  const word = tidyWord(typed);
  return word !== "" && word === tidyWord(answer);
}

/** A heading or question keeps its runs only when it has a blank to draw. */
function withBlankRuns(runs: Run[]): { runs?: Run[] } {
  return runs.some((r) => r.blank) ? { runs } : {};
}

function lineBlocks(lines: string[]): NoteBlock[] {
  const blocks: NoteBlock[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (line === "") continue;

    const md = line.match(/^(#{1,6})\s+(.*)$/);
    if (md) {
      const text = plainText(md[2]);
      const extra = withBlankRuns(parseInline(md[2]));
      blocks.push(
        md[1].length <= 2 || isAllCaps(text) ? { type: "heading", text, ...extra } : { type: "question", text, ...extra }
      );
      continue;
    }

    const scripture = scriptureBlock(line);
    if (scripture) {
      blocks.push(scripture);
      continue;
    }

    const runs = parseInline(line);
    const text = runs.map((r) => r.text).join("");

    // "**1:** text", a real list item "1. text", or a typed "1. text" (exported as "1\. text").
    const numbered = line.match(/^\*\*(\d+)[:.)]\*\*\s*(.*)$/) ?? line.match(/^(\d+)\\?[.)]\s+(.*)$/);
    if (numbered) {
      blocks.push({ type: "numbered", number: numbered[1], runs: parseInline(numbered[2]) });
      continue;
    }

    if (isAllBold(runs)) {
      // A whole point typed in bold: "**1. Release the Picture**".
      const point = boldPoint(runs);
      if (point) {
        blocks.push(point);
        continue;
      }
      const extra = withBlankRuns(runs);
      blocks.push(
        isAllCaps(text)
          ? { type: "heading", text: text.trim(), ...extra }
          : { type: "question", text: text.trim(), ...extra }
      );
      continue;
    }

    // Plain-text fallback (no markup): keep the old heuristics.
    const hasMarkup = runs.some((r) => r.bold || r.italic);
    if (!hasMarkup && (isAllCaps(text) || text.endsWith(":"))) {
      blocks.push({ type: "heading", text, ...withBlankRuns(runs) });
      continue;
    }
    if (text.startsWith("“") || text.startsWith('"')) {
      blocks.push({ type: "quote", runs });
      continue;
    }
    blocks.push({ type: "paragraph", runs });
  }
  return blocks;
}
