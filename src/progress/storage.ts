export interface Progress {
  /** level id -> number of stars earned (0-3) */
  stars: Record<string, number>;
}

export function recordStars(
  progress: Progress,
  levelId: string,
  stars: number,
): Progress {
  const prev = progress.stars[levelId] ?? 0;
  const best = Math.max(prev, Math.max(1, Math.min(3, Math.round(stars))));
  return { stars: { ...progress.stars, [levelId]: best } };
}
