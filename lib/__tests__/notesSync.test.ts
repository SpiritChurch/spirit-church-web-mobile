import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { getNotes, saveNotes, type SavedNotesRecord } from "../notesStorage";
import { encodeUtf16Base64 } from "../mySpirit";
import {
  pushMessage,
  pullMessage,
  uploadUnsynced,
  mergeSummaries,
  deleteEverywhere,
  syncedVersion,
  isNewer,
} from "../notesSync";

class MemoryStorage implements Storage {
  private store = new Map<string, string>();
  get length() {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.has(key) ? this.store.get(key)! : null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}

const ID = "6a068822d95ce2e41e516c89";
const ID2 = "6a068822d95ce2e41e516c90";

function rec(overrides: Partial<SavedNotesRecord> = {}): SavedNotesRecord {
  return {
    messageId: ID,
    title: "My Missing Peace",
    speaker: "Brad Straarup",
    date: "Sun, Dec 13",
    outlineLines: ["**How we know we’re offended**", "You keep replaying it."],
    freeNotes: "Go honestly 🙌",
    chunkNotes: ["", "own it"],
    updatedAt: "2026-12-13T17:00:00.000Z",
    ...overrides,
  };
}

/** A fake my.spiritchurch.co: one person's notes, newer wins, like the Rock endpoints. */
function fakeRock(signedIn = true) {
  const notes = new Map<string, SavedNotesRecord>();
  const calls: string[] = [];
  const decode = (b64: string) => {
    const bin = atob(b64);
    let s = "";
    for (let i = 0; i < bin.length; i += 2) s += String.fromCharCode(bin.charCodeAt(i) | (bin.charCodeAt(i + 1) << 8));
    return s;
  };
  const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
    const u = new URL(url);
    const slug = u.pathname.split("/").pop()!;
    calls.push(slug);
    expect(init.credentials).toBe("include");
    expect((init.headers as Record<string, string>)["X-Helix-CSRF-Protection"]).toBe("true");
    if (!signedIn) return new Response("", { status: 401 });
    const body = JSON.parse(String(init.body ?? "{}"));
    const json = (x: unknown) => new Response(JSON.stringify(x), { status: 200 });
    if (slug === "sermon-notes") {
      const ids = (u.searchParams.get("ids") ?? "").split(",");
      return json({ ok: true, signedIn: true, notes: ids.filter((i) => notes.has(i)).map((i) => ({ id: i, record: notes.get(i) })) });
    }
    if (slug === "sermon-notes-all") {
      const list = [...notes.values()].map(({ messageId, title, speaker, date, updatedAt }) => ({ messageId, title, speaker, date, updatedAt }));
      return json({ ok: true, signedIn: true, total: list.length, notes: list });
    }
    if (slug === "sermon-notes-save") {
      if (body.action === "delete") {
        const had = notes.delete(body.id);
        return json(had ? { ok: true, result: "deleted" } : { ok: false, reason: "not-found" });
      }
      const r = JSON.parse(decode(body.r)) as SavedNotesRecord;
      const old = notes.get(body.id);
      if (old && old.updatedAt > r.updatedAt) return json({ ok: false, reason: "stale", record: old });
      notes.set(body.id, r);
      return json({ ok: true, result: old ? "updated" : "created" });
    }
    return new Response("", { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return { notes, calls };
}

beforeEach(() => {
  globalThis.localStorage = new MemoryStorage();
  globalThis.sessionStorage = new MemoryStorage();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("encodeUtf16Base64", () => {
  it("encodes UTF-16LE, including emoji and curly quotes", () => {
    expect(encodeUtf16Base64("Hi")).toBe(btoa("H\0i\0"));
    const text = "We’re 🙌 \"quoted\" </script>";
    const bin = atob(encodeUtf16Base64(text));
    let back = "";
    for (let i = 0; i < bin.length; i += 2) back += String.fromCharCode(bin.charCodeAt(i) | (bin.charCodeAt(i + 1) << 8));
    expect(back).toBe(text);
  });
});

describe("isNewer", () => {
  it("compares ISO timestamps", () => {
    expect(isNewer("2026-12-14T00:00:00.000Z", "2026-12-13T23:59:59.999Z")).toBe(true);
    expect(isNewer(undefined, "2026-12-13T00:00:00.000Z")).toBe(false);
    expect(isNewer("2026-12-13T00:00:00.000Z", undefined)).toBe(true);
  });
});

describe("pushMessage", () => {
  it("saves a local record to MySpirit once, then skips it until it changes", async () => {
    const rock = fakeRock();
    saveNotes(rec());
    expect(await pushMessage(ID)).toBe("saved");
    expect(rock.notes.get(ID)).toEqual(rec());
    expect(syncedVersion(ID)).toBe(rec().updatedAt);
    await pushMessage(ID);
    expect(rock.calls.filter((c) => c === "sermon-notes-save")).toHaveLength(1);
  });

  it("keeps MySpirit's copy when it is newer than this phone's", async () => {
    const rock = fakeRock();
    rock.notes.set(ID, rec({ freeNotes: "from the iPad", updatedAt: "2026-12-14T09:00:00.000Z" }));
    saveNotes(rec());
    expect(await pushMessage(ID)).toBe("saved");
    expect(getNotes(ID)?.freeNotes).toBe("from the iPad");
  });

  it("removes the notes from MySpirit when they were emptied on this phone", async () => {
    const rock = fakeRock();
    saveNotes(rec());
    await pushMessage(ID);
    localStorage.removeItem(`sermon-notes:${ID}`);
    expect(await pushMessage(ID)).toBe("saved");
    expect(rock.notes.has(ID)).toBe(false);
    expect(syncedVersion(ID)).toBeUndefined();
  });

  it("reports signed-out on a 401 and leaves the local copy alone", async () => {
    fakeRock(false);
    saveNotes(rec());
    expect(await pushMessage(ID)).toBe("signed-out");
    expect(getNotes(ID)).toEqual(rec());
  });

  it("never sends records whose id isn't a Webflow message id", async () => {
    const rock = fakeRock();
    saveNotes(rec({ messageId: "msg-1" }));
    expect(await pushMessage("msg-1")).toBe("saved");
    expect(rock.calls).toHaveLength(0);
  });
});

describe("pullMessage", () => {
  it("returns MySpirit's newer copy and stores it on this phone", async () => {
    const rock = fakeRock();
    const newer = rec({ freeNotes: "newer", updatedAt: "2026-12-14T09:00:00.000Z" });
    rock.notes.set(ID, newer);
    saveNotes(rec());
    expect(await pullMessage(ID)).toEqual(newer);
    expect(getNotes(ID)).toEqual(newer);
  });

  it("sends this phone's newer copy up and returns null", async () => {
    const rock = fakeRock();
    rock.notes.set(ID, rec());
    const mine = rec({ freeNotes: "mine", updatedAt: "2026-12-14T09:00:00.000Z" });
    saveNotes(mine);
    expect(await pullMessage(ID)).toBeNull();
    expect(rock.notes.get(ID)).toEqual(mine);
  });

  it("brings notes from another phone onto a phone that has none", async () => {
    const rock = fakeRock();
    rock.notes.set(ID, rec());
    expect(await pullMessage(ID)).toEqual(rec());
    expect(getNotes(ID)).toEqual(rec());
  });
});

describe("uploadUnsynced", () => {
  it("sends every note taken before signing in", async () => {
    const rock = fakeRock();
    saveNotes(rec());
    saveNotes(rec({ messageId: ID2, title: "Week 2" }));
    expect(await uploadUnsynced()).toBe("saved");
    expect([...rock.notes.keys()].sort()).toEqual([ID, ID2]);
    rock.calls.length = 0;
    await uploadUnsynced();
    expect(rock.calls).toHaveLength(0);
  });
});

describe("deleteEverywhere", () => {
  it("deletes from this phone and MySpirit when signed in", async () => {
    const rock = fakeRock();
    saveNotes(rec());
    await pushMessage(ID);
    expect(await deleteEverywhere(ID, true)).toBe(true);
    expect(getNotes(ID)).toBeNull();
    expect(rock.notes.has(ID)).toBe(false);
  });
});

describe("mergeSummaries", () => {
  it("lists phone and MySpirit notes once each, newest first, without the current message", () => {
    saveNotes(rec({ messageId: ID, updatedAt: "2026-12-13T17:00:00.000Z" }));
    const merged = mergeSummaries(
      [{ messageId: ID, title: "My Missing Peace", speaker: "Brad Straarup", date: "Sun, Dec 13" }],
      [
        { messageId: ID, title: "My Missing Peace", speaker: "Brad Straarup", date: "Sun, Dec 13", updatedAt: "2026-12-12T00:00:00.000Z" },
        { messageId: ID2, title: "Older week", speaker: "Brad Straarup", date: "Sun, Dec 6", updatedAt: "2026-12-06T18:00:00.000Z" },
        { messageId: "6a068822d95ce2e41e516c91", title: "Today", speaker: "", date: "", updatedAt: "2026-12-20T18:00:00.000Z" },
      ],
      "6a068822d95ce2e41e516c91",
    );
    expect(merged.map((m) => m.messageId)).toEqual([ID, ID2]);
  });
});
