/**
 * Keeps sermon notes in step between this browser (localStorage, always written first so
 * typing works offline) and the signed-in person's MySpirit profile in Rock.
 *
 * Rules:
 * - The copy with the later updatedAt wins, on the server (Rock refuses an older copy and
 *   returns its own) and here.
 * - "sermon-notes-synced" remembers the updatedAt of the last copy each message had in Rock,
 *   so only changed records are sent and a record emptied on this phone can be removed there.
 */
import {
  getNotes,
  saveNotes,
  deleteNotes,
  listSavedMessages,
  type SavedNotesRecord,
  type SavedMessageSummary,
} from "./notesStorage";
import {
  fetchRemoteNotes,
  pushNotes,
  deleteRemoteNotes,
  type RemoteSummary,
  type PushResult,
} from "./mySpirit";

const SYNCED_KEY = "sermon-notes-synced";

export type SyncOutcome = "saved" | "signed-out" | "error";

export function isRockMessageId(id: string): boolean {
  return /^[a-f0-9]{24}$/i.test(id);
}

function readSynced(): Record<string, string> {
  try {
    const raw = localStorage.getItem(SYNCED_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeSynced(map: Record<string, string>) {
  try {
    localStorage.setItem(SYNCED_KEY, JSON.stringify(map));
  } catch {
    // Storage full: the next sync simply sends again.
  }
}

export function markSynced(messageId: string, updatedAt: string | null) {
  const map = readSynced();
  if (updatedAt) map[messageId] = updatedAt;
  else delete map[messageId];
  writeSynced(map);
}

export function syncedVersion(messageId: string): string | undefined {
  return readSynced()[messageId];
}

/** True when a is a later version than b. ISO timestamps from toISOString compare as text. */
export function isNewer(a: string | undefined, b: string | undefined): boolean {
  return (a ?? "") > (b ?? "");
}

function handlePush(record: SavedNotesRecord, res: PushResult): SyncOutcome {
  if (res.result === "saved") {
    markSynced(record.messageId, record.updatedAt);
    return "saved";
  }
  if (res.result === "stale") {
    // Rock holds a newer copy (another phone). Keep that one here too.
    saveNotes(res.record);
    markSynced(res.record.messageId, res.record.updatedAt);
    return "saved";
  }
  return res.result === "signed-out" ? "signed-out" : "error";
}

/**
 * Sends this message's local state to MySpirit: the record if there is one, or a delete if
 * the notes were emptied here after having been saved there.
 */
export async function pushMessage(messageId: string): Promise<SyncOutcome> {
  if (!isRockMessageId(messageId)) return "saved";
  const local = getNotes(messageId);
  if (local) {
    if (syncedVersion(messageId) === local.updatedAt) return "saved";
    return handlePush(local, await pushNotes(local));
  }
  if (syncedVersion(messageId) === undefined) return "saved";
  const ok = await deleteRemoteNotes(messageId);
  if (ok) markSynced(messageId, null);
  return ok ? "saved" : "error";
}

/**
 * Brings one message up to date in both places. Returns the record to show when MySpirit
 * had a newer copy than this phone, otherwise null.
 */
export async function pullMessage(messageId: string): Promise<SavedNotesRecord | null> {
  if (!isRockMessageId(messageId)) return null;
  const remote = (await fetchRemoteNotes([messageId])).get(messageId) ?? null;
  const local = getNotes(messageId);
  if (remote && (!local || isNewer(remote.updatedAt, local.updatedAt))) {
    saveNotes(remote);
    markSynced(messageId, remote.updatedAt);
    return remote;
  }
  if (remote && local && remote.updatedAt === local.updatedAt) {
    markSynced(messageId, local.updatedAt);
    return null;
  }
  if (!remote && local && syncedVersion(messageId) === local.updatedAt) {
    // It was in MySpirit and was deleted there (from another phone): forget the old mark so
    // this phone's copy is sent again rather than silently lost.
    markSynced(messageId, null);
  }
  await pushMessage(messageId);
  return null;
}

/** Sends every local record MySpirit doesn't have yet (first sign-in, or notes taken offline). */
export async function uploadUnsynced(): Promise<SyncOutcome> {
  const synced = readSynced();
  const ids = listSavedMessages()
    .map((m) => m.messageId)
    .filter(isRockMessageId);
  let outcome: SyncOutcome = "saved";
  for (const id of ids) {
    const local = getNotes(id);
    if (!local || synced[id] === local.updatedAt) continue;
    const res = handlePush(local, await pushNotes(local));
    if (res === "signed-out") return res;
    if (res === "error") outcome = "error";
  }
  return outcome;
}

/** Loads a message saved only in MySpirit onto this phone (Past Messages on a new device). */
export async function loadRemoteMessage(messageId: string): Promise<SavedNotesRecord | null> {
  if (!isRockMessageId(messageId)) return null;
  const remote = (await fetchRemoteNotes([messageId])).get(messageId) ?? null;
  if (remote) {
    saveNotes(remote);
    markSynced(messageId, remote.updatedAt);
  }
  return remote;
}

/** Deletes a message's notes from this phone and, when signed in, from MySpirit. */
export async function deleteEverywhere(messageId: string, signedIn: boolean): Promise<boolean> {
  deleteNotes(messageId);
  if (!signedIn || !isRockMessageId(messageId)) {
    markSynced(messageId, null);
    return true;
  }
  const ok = await deleteRemoteNotes(messageId);
  if (ok) markSynced(messageId, null);
  return ok;
}

/** Local and MySpirit lists as one, newest change first, without the current message. */
export function mergeSummaries(
  local: SavedMessageSummary[],
  remote: RemoteSummary[],
  excludeMessageId?: string,
): SavedMessageSummary[] {
  const byId = new Map<string, SavedMessageSummary & { updatedAt: string }>();
  for (const m of local) {
    const rec = getNotes(m.messageId);
    byId.set(m.messageId, { ...m, updatedAt: rec?.updatedAt ?? "" });
  }
  for (const r of remote) {
    const existing = byId.get(r.messageId);
    if (!existing || isNewer(r.updatedAt, existing.updatedAt)) {
      byId.set(r.messageId, {
        messageId: r.messageId,
        title: r.title,
        speaker: r.speaker,
        date: r.date,
        updatedAt: r.updatedAt,
      });
    }
  }
  return Array.from(byId.values())
    .filter((m) => m.messageId !== excludeMessageId)
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
    .map(({ messageId, title, speaker, date }) => ({ messageId, title, speaker, date }));
}
