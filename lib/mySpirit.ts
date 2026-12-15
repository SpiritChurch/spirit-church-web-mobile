/**
 * MySpirit (Rock RMS) client for the sermon notes sync.
 *
 * The app calls small Lava endpoints on my.spiritchurch.co from the browser with the
 * member's own MySpirit login cookie (credentials: "include"). Rock only answers this
 * origin because https://app.spiritchurch.co is in Rock's REST CORS Domains list
 * (Defined Type 46). Every call sends X-Helix-CSRF-Protection, which Rock requires and
 * which forces a CORS preflight, so only allowed origins can call.
 *
 * Endpoints (Lava Application "Spirit Daily Bible", slug daily-bible; OW-1334):
 *   me                 -> { signedIn, firstName, lastName, email, photo }
 *   sermon-notes?ids=  -> { ok, signedIn, notes: [{ id, saved, record }] }
 *   sermon-notes-all   -> { ok, signedIn, page, limit, total, notes: [summary] }
 *   sermon-notes-save  -> body { id, r } saves, { id, action: "delete" } deletes
 * Rock answers 401 when nobody is signed in.
 */
import type { SavedNotesRecord } from "./notesStorage";

export const MYSPIRIT_ORIGIN = "https://my.spiritchurch.co";
const API_BASE = `${MYSPIRIT_ORIGIN}/api/v2/lava-app/1/daily-bible`;
const ME_CACHE_KEY = "myspirit-me";
const ME_CACHE_MS = 10 * 60 * 1000;

export interface MySpiritPerson {
  firstName: string;
  lastName: string;
  email: string;
  photo: string;
}

export type AccountState =
  | { status: "signed-in"; person: MySpiritPerson }
  | { status: "signed-out" }
  | { status: "offline" };

export interface RemoteSummary {
  messageId: string;
  title: string;
  speaker: string;
  date: string;
  updatedAt: string;
}

export type PushResult =
  | { result: "saved" }
  | { result: "stale"; record: SavedNotesRecord }
  | { result: "signed-out" }
  | { result: "error" };

/** Thrown when Rock says nobody is signed in (401) or the reply says signedIn:false. */
export class SignedOutError extends Error {
  constructor() {
    super("Not signed in to MySpirit");
  }
}

/** Base64 of the string's UTF-16LE bytes, the form Rock's SQL decodes straight into nvarchar. */
export function encodeUtf16Base64(text: string): string {
  const bytes = new Uint8Array(text.length * 2);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    bytes[i * 2] = code & 0xff;
    bytes[i * 2 + 1] = code >> 8;
  }
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/** MySpirit sign-in page that brings the person back to this page afterwards. */
export function signInUrl(returnUrl: string): string {
  return `${MYSPIRIT_ORIGIN}/Login?returnurl=${encodeURIComponent(returnUrl)}`;
}

async function call<T>(slug: string, body?: unknown, query = ""): Promise<T> {
  const res = await fetch(`${API_BASE}/${slug}${query}`, {
    method: "POST",
    credentials: "include",
    headers: {
      "X-Helix-CSRF-Protection": "true",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body ?? {}),
  });
  if (res.status === 401) throw new SignedOutError();
  if (!res.ok) throw new Error(`MySpirit ${slug} answered ${res.status}`);
  const json = (await res.json()) as T & { signedIn?: boolean; reason?: string };
  if (json.signedIn === false || json.reason === "signed-out") throw new SignedOutError();
  return json;
}

function readCachedMe(): MySpiritPerson | null {
  try {
    const raw = sessionStorage.getItem(ME_CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as { at: number; person: MySpiritPerson };
    if (Date.now() - cached.at > ME_CACHE_MS) return null;
    return cached.person;
  } catch {
    return null;
  }
}

function writeCachedMe(person: MySpiritPerson | null) {
  try {
    if (person) sessionStorage.setItem(ME_CACHE_KEY, JSON.stringify({ at: Date.now(), person }));
    else sessionStorage.removeItem(ME_CACHE_KEY);
  } catch {
    // Private mode or storage full: the cache is only a shortcut.
  }
}

/** Who is signed in to MySpirit in this browser. Only a signed-in answer is cached. */
export async function getAccount(): Promise<AccountState> {
  const cached = readCachedMe();
  if (cached) return { status: "signed-in", person: cached };
  try {
    const me = await call<MySpiritPerson & { signedIn: boolean }>("me");
    const person = {
      firstName: me.firstName ?? "",
      lastName: me.lastName ?? "",
      email: me.email ?? "",
      photo: me.photo ?? "",
    };
    writeCachedMe(person);
    return { status: "signed-in", person };
  } catch (err) {
    if (err instanceof SignedOutError) {
      writeCachedMe(null);
      return { status: "signed-out" };
    }
    return { status: "offline" };
  }
}

export function forgetAccount() {
  writeCachedMe(null);
}

/** Saved records for up to 20 messages, keyed by message id. */
export async function fetchRemoteNotes(ids: string[]): Promise<Map<string, SavedNotesRecord>> {
  const out = new Map<string, SavedNotesRecord>();
  const valid = ids.filter((id) => /^[a-f0-9]{24}$/i.test(id)).slice(0, 20);
  if (valid.length === 0) return out;
  const json = await call<{ notes: { id: string; record: SavedNotesRecord }[] }>(
    "sermon-notes",
    undefined,
    `?ids=${valid.join(",")}`,
  );
  for (const n of json.notes ?? []) {
    if (n?.record?.messageId) out.set(n.id, n.record);
  }
  return out;
}

/** Every saved message summary, newest change first. */
export async function listRemoteNotes(): Promise<RemoteSummary[]> {
  const all: RemoteSummary[] = [];
  for (let page = 1; page <= 10; page++) {
    const json = await call<{ total: number; notes: RemoteSummary[] }>(
      "sermon-notes-all",
      undefined,
      `?page=${page}&limit=200`,
    );
    all.push(...(json.notes ?? []));
    if (all.length >= (json.total ?? 0) || (json.notes ?? []).length === 0) break;
  }
  return all;
}

/** Saves one message's record to MySpirit. Rock keeps whichever copy has the later updatedAt. */
export async function pushNotes(record: SavedNotesRecord): Promise<PushResult> {
  try {
    const json = await call<{ ok: boolean; reason?: string; record?: SavedNotesRecord }>(
      "sermon-notes-save",
      { id: record.messageId, r: encodeUtf16Base64(JSON.stringify(record)) },
    );
    if (json.ok) return { result: "saved" };
    if (json.reason === "stale" && json.record) return { result: "stale", record: json.record };
    return { result: "error" };
  } catch (err) {
    if (err instanceof SignedOutError) return { result: "signed-out" };
    return { result: "error" };
  }
}

/** Removes one message's notes from MySpirit. A record that was never saved there counts as removed. */
export async function deleteRemoteNotes(messageId: string): Promise<boolean> {
  try {
    const json = await call<{ ok: boolean; reason?: string }>("sermon-notes-save", {
      id: messageId,
      action: "delete",
    });
    return json.ok || json.reason === "not-found";
  } catch {
    return false;
  }
}
