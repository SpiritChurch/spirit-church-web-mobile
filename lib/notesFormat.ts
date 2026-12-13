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
 */

export interface Run {
  text: string;
  bold?: boolean;
  italic?: boolean;
}

export type NoteBlock =
  | { type: "scripture"; reference: string; translation?: string; verses: Run[] }
  | { type: "heading"; text: string }
  | { type: "question"; text: string }
  | { type: "numbered"; number: string; runs: Run[] }
  | { type: "quote"; runs: Run[] }
  | { type: "paragraph"; runs: Run[] }
  | { type: "list"; items: Run[][] };

// Private-use stand-ins for escaped characters, so `\*` never reads as markup.
const ESC_STAR = "";
const ESC_UNDERSCORE = "";

function protectEscapes(text: string): string {
  return text
    .replace(/\\\*/g, ESC_STAR)
    .replace(/\\_/g, ESC_UNDERSCORE)
    .replace(/\\([\\`{}\[\]()#+\-.!>~|<])/g, "$1");
}

function restoreEscapes(text: string): string {
  return text.replace(new RegExp(ESC_STAR, "g"), "*").replace(new RegExp(ESC_UNDERSCORE, "g"), "_");
}

/** Splits a Markdown line into bold / italic runs. */
export function parseInline(line: string): Run[] {
  const text = protectEscapes(line);
  const runs: Run[] = [];
  const pattern = /\*\*\*(.+?)\*\*\*|\*\*(.+?)\*\*|\*(?!\s)(.+?)\*|_(?!\s)(.+?)_/g;
  let last = 0;
  for (const m of text.matchAll(pattern)) {
    const index = m.index ?? 0;
    if (index > last) runs.push({ text: restoreEscapes(text.slice(last, index)) });
    if (m[1] !== undefined) runs.push({ text: restoreEscapes(m[1]), bold: true, italic: true });
    else if (m[2] !== undefined) runs.push({ text: restoreEscapes(m[2]), bold: true });
    else runs.push({ text: restoreEscapes(m[3] ?? m[4] ?? ""), italic: true });
    last = index + m[0].length;
  }
  if (last < text.length) runs.push({ text: restoreEscapes(text.slice(last)) });
  return mergeRuns(runs.filter((r) => r.text !== ""));
}

function mergeRuns(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const run of runs) {
    const prev = out[out.length - 1];
    if (prev && !!prev.bold === !!run.bold && !!prev.italic === !!run.italic) prev.text += run.text;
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

function isAllBold(runs: Run[]): boolean {
  const visible = runs.filter((r) => r.text.trim() !== "");
  return visible.length > 0 && visible.every((r) => r.bold);
}

function isAllCaps(text: string): boolean {
  return /[A-Z]/.test(text) && text === text.toUpperCase();
}

// "John 10:10 (NIV) - 10", "Luke 17:1–2 (NIV) - 1", "1 Peter 2:23 - 23"
const SCRIPTURE_REF = /^(.+?\d+:\d+(?:[–-]\d+(?::\d+)?)?)\s*(?:\(([A-Za-z]+)\))?\s*[-–]\s*(\d+)\s*$/;

function scriptureBlock(line: string): NoteBlock | null {
  const runs = parseInline(line);
  const first = runs[0];
  if (!first?.bold) return null;
  const m = first.text.trim().match(SCRIPTURE_REF);
  if (!m) return null;
  const verses: Run[] = [{ text: m[3], bold: true }, ...runs.slice(1)];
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
  return groupLists(lineBlocks(lines));
}

function lineBlocks(lines: string[]): NoteBlock[] {
  const blocks: NoteBlock[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (line === "") continue;

    const md = line.match(/^(#{1,6})\s+(.*)$/);
    if (md) {
      const text = plainText(md[2]);
      blocks.push(md[1].length <= 2 || isAllCaps(text) ? { type: "heading", text } : { type: "question", text });
      continue;
    }

    const scripture = scriptureBlock(line);
    if (scripture) {
      blocks.push(scripture);
      continue;
    }

    const runs = parseInline(line);
    const text = runs.map((r) => r.text).join("");

    const numbered = line.match(/^\*\*(\d+)[:.)]\*\*\s*(.*)$/) ?? line.match(/^(\d+)[.)]\s+(.*)$/);
    if (numbered) {
      blocks.push({ type: "numbered", number: numbered[1], runs: parseInline(numbered[2]) });
      continue;
    }

    if (isAllBold(runs)) {
      blocks.push(isAllCaps(text) ? { type: "heading", text: text.trim() } : { type: "question", text: text.trim() });
      continue;
    }

    // Plain-text fallback (no markup): keep the old heuristics.
    const hasMarkup = runs.some((r) => r.bold || r.italic);
    if (!hasMarkup && (isAllCaps(text) || text.endsWith(":"))) {
      blocks.push({ type: "heading", text });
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
