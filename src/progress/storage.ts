export interface Progress {
  /** level id -> number of stars earned (0-3) */
  stars: Record<string, number>;
}

const STORAGE_KEY = "stxcode.progress.v1";

function emptyProgress(): Progress {
  return { stars: {} };
}

export function loadProgress(): Progress {
  try {
    if (typeof localStorage === "undefined") return emptyProgress();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyProgress();
    const parsed = JSON.parse(raw) as Partial<Progress>;
    if (!parsed || typeof parsed !== "object") return emptyProgress();
    const stars: Record<string, number> = {};
    if (parsed.stars && typeof parsed.stars === "object") {
      for (const [id, value] of Object.entries(parsed.stars)) {
        const n = Number(value);
        if (Number.isFinite(n) && n > 0) {
          stars[id] = Math.max(1, Math.min(3, Math.round(n)));
        }
      }
    }
    return { stars };
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(progress: Progress): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Storage may be blocked (private mode) — progress is optional, ignore.
  }
}

export function clearProgress(): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function recordStars(progress: Progress, levelId: string, stars: number): Progress {
  const prev = progress.stars[levelId] ?? 0;
  const best = Math.max(prev, Math.max(1, Math.min(3, Math.round(stars))));
  return { stars: { ...progress.stars, [levelId]: best } };
}
