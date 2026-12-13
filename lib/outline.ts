// Turns the Google Doc's plain-text lines into outline chunks for the
// Sermon Notes page. A line of 3+ dashes or underscores (a horizontal rule
// in the doc) splits chunks.

const SEPARATOR = /^[_-]{3,}$/;

const MONTH_DATE =
  /\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|june?|july?|aug(ust)?|sep(t|tember)?|oct(ober)?|nov(ember)?|dec(ember)?)\.?\s+\d{1,2}\b/i;
const CLOCK_TIME = /\b\d{1,2}(:\d{2})?\s?(am|pm)\b/i;
const CHURCH_URL = /\bspiritchurch\.co\/\S+/i;
// Scripture references like "John 10:10 (NIV)" mean sermon content.
const SCRIPTURE = /\([A-Z]{2,5}\)/;

function isBlankChunk(chunk: string[]): boolean {
  return chunk.every((line) => line.trim() === "");
}

// Announcement slides (event names, dates, service times, URLs) often get
// pasted at the top of the notes doc. They are only dropped from the start
// of the outline, before the first chunk of sermon content.
export function isAnnouncementChunk(chunk: string[]): boolean {
  const text = chunk.filter((l) => l.trim() !== "").join("\n");
  if (!text || SCRIPTURE.test(text)) return false;
  return MONTH_DATE.test(text) || CLOCK_TIME.test(text) || CHURCH_URL.test(text);
}

export function chunkLines(lines: string[]): string[][] {
  const chunks: string[][] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (SEPARATOR.test(line.trim())) {
      if (current.length > 0) chunks.push(current);
      current = [];
    } else {
      current.push(line);
    }
  }
  if (current.length > 0) chunks.push(current);

  const content = chunks.filter((c) => !isBlankChunk(c));
  let start = 0;
  while (start < content.length && isAnnouncementChunk(content[start])) start++;
  const result = content.slice(start);
  return result.length > 0 ? result : content.length > 0 ? content : [lines];
}
