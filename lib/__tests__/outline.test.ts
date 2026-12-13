import { describe, it, expect } from "vitest";
import { chunkLines, isAnnouncementChunk } from "../outline";

// Lines as the Google Doc txt export gives them (blank line between paragraphs).
const dec13 = [
  "Christmas Services - December 19 & 20", "",
  "Saturday 5:00 PM, then 9:30 AM & 11:00 AM on Sunday", "",
  "spiritchurch.co/christmas", "",
  "-----", "",
  "21 Days of Prayer & Fasting - January 3–23", "",
  "-----", "",
  "HOW WE KNOW WE’RE OFFENDED", "",
  "You keep replaying it.", "",
  "-----", "",
  "John 10:10 (NIV) - 10 The thief comes only to steal and kill and destroy; I have come that they may have life.", "",
];

describe("chunkLines", () => {
  it("drops announcement chunks at the top of the outline", () => {
    const chunks = chunkLines(dec13);
    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toContain("HOW WE KNOW WE’RE OFFENDED");
  });

  it("drops blank chunks left after deleting lines in the doc", () => {
    const chunks = chunkLines(["", "", "", "-----", "", "-----", "", "HEADING", "", "Point one."]);
    expect(chunks).toEqual([["", "HEADING", "", "Point one."]]);
  });

  it("keeps announcement-looking chunks after sermon content starts", () => {
    const chunks = chunkLines(["INTRO", "", "-----", "Join us December 24 at 5 PM"]);
    expect(chunks).toHaveLength(2);
  });

  it("keeps everything when the whole doc looks like announcements", () => {
    const chunks = chunkLines(["Christmas Services - December 19 & 20"]);
    expect(chunks).toEqual([["Christmas Services - December 19 & 20"]]);
  });

  it("splits on separators like before", () => {
    expect(chunkLines(["A", "---", "B", "___", "C"])).toEqual([["A"], ["B"], ["C"]]);
  });
});

describe("isAnnouncementChunk", () => {
  it("does not treat scripture as an announcement", () => {
    expect(isAnnouncementChunk(["Luke 6:37 (NIV) - Do not judge on December 19"])).toBe(false);
  });
  it("does not treat a sermon point as an announcement", () => {
    expect(isAnnouncementChunk(["You keep score."])).toBe(false);
  });
});
