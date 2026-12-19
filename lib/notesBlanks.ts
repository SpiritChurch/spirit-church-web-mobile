/**
 * Fill-in-the-blank words for the sermon notes.
 *
 * Whoever writes the notes underlines a word in the Google Doc. The Markdown
 * export the app reads (lib/webflow.ts) drops underlines, so the Doc is read a
 * second time as HTML, only to learn which words are underlined. Each of those
 * words is then wrapped in `++word++` in its Markdown line, which
 * lib/notesFormat.ts draws as a blank to type into.
 *
 * Rules:
 *  - Scripture never gets a blank, even if a word in it is underlined.
 *  - Links are underlined by Google, not by the writer, so they are skipped.
 *  - A line is only changed when the result reads back exactly as intended
 *    (same words, blank in the same place). Anything else is left as it was,
 *    so a surprise in the Doc costs a blank, never the notes.
 */

import { BLANK_MARK, parseInline, toBlocks } from "./notesFormat";

/** One paragraph of the Doc with the stretches of it that are underlined. */
export interface UnderlinedParagraph {
  text: string;
  /** [start, end) offsets into `text`. */
  ranges: [number, number][];
}

const BLOCK_TAGS = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "td", "th"]);
const UNDERLINE_STYLE = /text-decoration(?:-line)?\s*:[^;"']*underline/i;

// The named entities Google's export uses for typography, plus the HTML basics.
const ENTITIES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  rsquo: "\u2019",
  lsquo: "\u2018",
  rdquo: "\u201d",
  ldquo: "\u201c",
  hellip: "\u2026",
  mdash: "\u2014",
  ndash: "\u2013",
  bull: "\u2022",
  middot: "\u00b7",
  copy: "\u00a9",
  reg: "\u00ae",
  trade: "\u2122",
  deg: "\u00b0",
  eacute: "\u00e9",
  ntilde: "\u00f1",
};

function decodeEntities(text: string): string {
  return text
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi, (whole, name: string) => {
      if (name[0] !== "#") return ENTITIES[name] ?? whole;
      const code = name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    })
    .replace(/\u00a0/g, " ");
}

/** Class names whose CSS rule underlines (Google's export styles by class or inline). */
function underlineClasses(html: string): Set<string> {
  const classes = new Set<string>();
  for (const style of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    for (const rule of style[1].matchAll(/\.([A-Za-z0-9_-]+)\s*\{([^}]*)\}/g)) {
      if (UNDERLINE_STYLE.test(rule[2])) classes.add(rule[1]);
    }
  }
  return classes;
}

/** Reads the Doc's HTML export into its paragraphs that have underlined text. */
export function extractUnderlined(html: string): UnderlinedParagraph[] {
  const classes = underlineClasses(html);
  const bodyAt = html.search(/<body\b/i);
  const body = bodyAt >= 0 ? html.slice(bodyAt) : html;

  const out: UnderlinedParagraph[] = [];
  let current: UnderlinedParagraph | null = null;
  const underlineStack: boolean[] = [];
  let linkDepth = 0;

  const flush = () => {
    if (current && current.ranges.length > 0 && current.text.trim() !== "") out.push(current);
    current = null;
  };

  for (const m of body.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>|([^<]+)/g)) {
    if (m[4] !== undefined) {
      const text = decodeEntities(m[4]);
      if (!current) {
        if (text.trim() === "") continue;
        current = { text: "", ranges: [] };
      }
      const start = current.text.length;
      current.text += text;
      const underlined = linkDepth === 0 && underlineStack[underlineStack.length - 1] === true;
      if (underlined) {
        const prev = current.ranges[current.ranges.length - 1];
        if (prev && prev[1] === start) prev[1] = current.text.length;
        else current.ranges.push([start, current.text.length]);
      }
      continue;
    }

    const closing = m[1] === "/";
    const tag = m[2].toLowerCase();
    const attrs = m[3] ?? "";
    if (tag === "style" || tag === "script") continue;
    if (BLOCK_TAGS.has(tag) || tag === "br") {
      flush();
      if (!closing && tag !== "br") underlineStack.length = 0;
    } else if (tag === "a") {
      linkDepth = Math.max(0, linkDepth + (closing ? -1 : 1));
    } else if (tag === "span" || tag === "u") {
      if (closing) {
        underlineStack.pop();
      } else {
        const style = attrs.match(/style\s*=\s*"([^"]*)"/i)?.[1] ?? "";
        const classList = (attrs.match(/class\s*=\s*"([^"]*)"/i)?.[1] ?? "").split(/\s+/);
        underlineStack.push(tag === "u" || UNDERLINE_STYLE.test(style) || classList.some((c) => classes.has(c)));
      }
    }
  }
  flush();
  return out;
}

const squash = (text: string) => text.replace(/[\s\u00a0\u200b]+/g, "");
const plain = (line: string) =>
  parseInline(line)
    .map((r) => r.text)
    .join("");

const EDGE = /[\s.,;:!?"'“”‘’()[\]{}–—-]/;
const LIST_PREFIX = /^\s*(?:[-*+]|\d+[.)])\s+/;
const HEADING_PREFIX = /^#{1,6}\s+/;

/** A typed `++` must never turn into a blank: only underlines do. */
function neutralize(line: string): string {
  return line.split(BLANK_MARK).join("\\+\\+");
}

/** Matches the word in a raw Markdown line, where punctuation may be escaped. */
function wordPattern(word: string): RegExp {
  const body = Array.from(word.replace(/\s+/g, " "))
    .map((ch) => {
      if (ch === " ") return "[\\s\\u00a0]+";
      if (/[A-Za-z0-9]/.test(ch)) return ch;
      return "\\\\?" + ch.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");
    })
    .join("");
  return new RegExp(body, "g");
}

function allIndexes(text: string, word: string): number[] {
  const found: number[] = [];
  for (let at = text.indexOf(word); at !== -1; at = text.indexOf(word, at + 1)) found.push(at);
  return found;
}

function isScripture(line: string): boolean {
  return toBlocks([line])[0]?.type === "scripture";
}

/** Wraps the paragraph's underlined words in one Markdown line, or returns null if it can't be sure. */
function markLine(line: string, paragraph: UnderlinedParagraph, shift: number): string | null {
  const edits: { at: number; end: number; word: string; offset: number }[] = [];
  for (const [from, to] of paragraph.ranges) {
    let a = from;
    let b = to;
    while (a < b && EDGE.test(paragraph.text[a])) a++;
    while (b > a && EDGE.test(paragraph.text[b - 1])) b--;
    if (a >= b) continue;
    const word = paragraph.text.slice(a, b);
    const nth = allIndexes(paragraph.text, word).indexOf(a);
    const matches = Array.from(line.matchAll(wordPattern(word)));
    const hit = matches[nth];
    if (nth < 0 || !hit || hit.index === undefined) return null;
    edits.push({
      at: hit.index,
      end: hit.index + hit[0].length,
      word,
      offset: shift + squash(paragraph.text.slice(0, a)).length,
    });
  }
  if (edits.length === 0) return null;

  let marked = line;
  for (const edit of [...edits].sort((x, y) => y.at - x.at)) {
    marked = marked.slice(0, edit.at) + BLANK_MARK + marked.slice(edit.at, edit.end) + BLANK_MARK + marked.slice(edit.end);
  }

  // Read it back: the same words, and each blank exactly where the underline was.
  const inline = marked.replace(HEADING_PREFIX, "");
  const runs = parseInline(inline);
  if (squash(runs.map((r) => r.text).join("")) !== squash(plain(line.replace(HEADING_PREFIX, "")))) return null;
  const blanks: { word: string; offset: number }[] = [];
  let offset = 0;
  for (const run of runs) {
    if (run.blank) blanks.push({ word: squash(run.text), offset });
    offset += squash(run.text).length;
  }
  const expected = [...edits].sort((x, y) => x.at - y.at);
  if (blanks.length !== expected.length) return null;
  for (let i = 0; i < blanks.length; i++) {
    if (blanks[i].word !== squash(expected[i].word) || blanks[i].offset !== expected[i].offset) return null;
  }
  return marked;
}

/**
 * Marks the Doc's underlined words in its Markdown lines as `++word++`.
 * `paragraphs` comes from extractUnderlined; with none, the lines come back
 * unchanged (apart from any typed `++` being made harmless).
 */
export function applyUnderlines(lines: string[], paragraphs: UnderlinedParagraph[]): string[] {
  const out = lines.map(neutralize);
  const keys = out.map((line) => {
    const inline = line.replace(HEADING_PREFIX, "");
    const full = squash(plain(inline));
    const prefix = inline.match(LIST_PREFIX)?.[0] ?? "";
    return { full, bare: prefix ? squash(plain(inline.slice(prefix.length))) : null };
  });
  const used = new Set<number>();
  let cursor = 0;

  for (const paragraph of paragraphs) {
    const key = squash(paragraph.text);
    if (key === "" || paragraph.ranges.length === 0) continue;
    const matches = (i: number) => !used.has(i) && (keys[i].full === key || keys[i].bare === key);
    let index = -1;
    for (let i = cursor; i < out.length && index < 0; i++) if (matches(i)) index = i;
    for (let i = 0; i < cursor && index < 0; i++) if (matches(i)) index = i;
    if (index < 0) continue;
    used.add(index);
    cursor = index + 1;
    if (isScripture(out[index])) continue;
    const shift = keys[index].full === key ? 0 : keys[index].full.length - key.length;
    const marked = markLine(out[index], paragraph, shift);
    if (marked) out[index] = marked;
  }
  return out;
}
