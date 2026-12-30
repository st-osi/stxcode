/**
 * Kid profiles + per-profile progress.
 * Stored in IndexedDB (with a localStorage mirror/fallback) — no server, no accounts.
 */

export interface Profile {
  id: string;
  name: string;
  emoji: string;
  createdAt: number;
  /** level id -> stars earned (1-3) */
  stars: Record<string, number>;
}

export interface ProfileStore {
  profiles: Profile[];
  activeId: string | null;
}

export const PROFILE_EMOJIS = [
  "🤖",
  "🦊",
  "🐼",
  "🐸",
  "🦄",
  "🐙",
  "🦖",
  "🐝",
  "🐱",
  "🐶",
  "🦁",
  "🐨",
  "🐵",
  "🦉",
  "🐢",
  "🐧",
  "🦋",
  "🐳",
  "🌟",
  "🚀",
  "🎈",
  "🍕",
  "⚡",
  "👾",
];

export const MAX_NAME_LENGTH = 16;

const DB_NAME = "stxcode";
const DB_VERSION = 1;
const STORE_NAME = "kv";
const STORE_KEY = "profile-store";
const LS_KEY = "stxcode.profiles.v1";
const LEGACY_STARS_KEY = "stxcode.progress.v1";

function emptyStore(): ProfileStore {
  return { profiles: [], activeId: null };
}

export function makeProfileId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeStars(raw: unknown): Record<string, number> {
  const stars: Record<string, number> = {};
  if (raw && typeof raw === "object") {
    for (const [levelId, value] of Object.entries(raw as Record<string, unknown>)) {
      const n = Number(value);
      if (Number.isFinite(n) && n > 0) {
        stars[levelId] = Math.max(1, Math.min(3, Math.round(n)));
      }
    }
  }
  return stars;
}

function sanitizeStore(raw: unknown): ProfileStore {
  if (!raw || typeof raw !== "object") return emptyStore();
  const obj = raw as Record<string, unknown>;
  const profiles: Profile[] = [];
  if (Array.isArray(obj.profiles)) {
    for (const item of obj.profiles) {
      if (!item || typeof item !== "object") continue;
      const p = item as Record<string, unknown>;
      if (typeof p.id !== "string" || typeof p.name !== "string") continue;
      profiles.push({
        id: p.id,
        name: p.name.trim().slice(0, MAX_NAME_LENGTH) || "Coder",
        emoji:
          typeof p.emoji === "string" && p.emoji.length > 0 && p.emoji.length <= 8
            ? p.emoji
            : PROFILE_EMOJIS[0]!,
        createdAt:
          typeof p.createdAt === "number" && Number.isFinite(p.createdAt)
            ? p.createdAt
            : Date.now(),
        stars: sanitizeStars(p.stars),
      });
    }
  }
  const activeId =
    typeof obj.activeId === "string" &&
    profiles.some((p) => p.id === obj.activeId)
      ? obj.activeId
      : null;
  return { profiles, activeId };
}

type StorageMode = "idb" | "local";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      reject(err);
      return;
    }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB open failed"));
    req.onblocked = () => reject(new Error("IndexedDB blocked"));
  });
}

async function idbGet(): Promise<ProfileStore | null> {
  const db = await openDb();
  try {
    return await new Promise<ProfileStore | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(STORE_KEY);
      req.onsuccess = () => {
        const value = req.result as unknown;
        resolve(value ? sanitizeStore(value) : null);
      };
      req.onerror = () => reject(req.error ?? new Error("IndexedDB read failed"));
    });
  } finally {
    db.close();
  }
}

async function idbPut(store: ProfileStore): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(store, STORE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB write failed"));
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB write aborted"));
    });
  } finally {
    db.close();
  }
}

function lsGet(): ProfileStore | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    return sanitizeStore(JSON.parse(raw));
  } catch {
    return null;
  }
}

function lsPut(store: ProfileStore): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(LS_KEY, JSON.stringify(store));
  } catch {
    // storage may be blocked — profiles just won't persist
  }
}

export async function loadProfileStore(): Promise<ProfileStore> {
  try {
    const fromIdb = await idbGet();
    if (fromIdb) return fromIdb;
  } catch {
    // fall through to localStorage
  }
  return lsGet() ?? emptyStore();
}

export async function saveProfileStore(store: ProfileStore): Promise<StorageMode | null> {
  // Always mirror to localStorage as a cheap backup.
  lsPut(store);
  try {
    await idbPut(store);
    return "idb";
  } catch {
    return "local";
  }
}

/**
 * One-time migration from the old single-player progress key.
 * Returns its stars and removes the key so it is only applied once.
 */
export function takeLegacyStars(): Record<string, number> {
  try {
    if (typeof localStorage === "undefined") return {};
    const raw = localStorage.getItem(LEGACY_STARS_KEY);
    if (!raw) return {};
    localStorage.removeItem(LEGACY_STARS_KEY);
    const parsed = JSON.parse(raw) as { stars?: unknown };
    return sanitizeStars(parsed?.stars);
  } catch {
    return {};
  }
}
