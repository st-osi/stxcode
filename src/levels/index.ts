import type { Level, WorldDef } from "../engine/types.ts";
import { world1Levels } from "./world1.ts";
import { world2Levels } from "./world2.ts";

export const WORLDS: WorldDef[] = [
  {
    id: 1,
    name: "Bolt Wakes Up",
    emoji: "🌅",
    tagline: "Learn to move, turn, pick and talk!",
  },
  {
    id: 2,
    name: "The Loopy Lab",
    emoji: "🔁",
    tagline: "Make loops with REPEAT and solve tricky patterns!",
  },
];

export const ALL_LEVELS: Level[] = [...world1Levels, ...world2Levels];

export function getLevel(id: string): Level | undefined {
  return ALL_LEVELS.find((l) => l.id === id);
}

export function getLevelIndex(id: string): number {
  return ALL_LEVELS.findIndex((l) => l.id === id);
}

export function getNextLevel(id: string): Level | undefined {
  const idx = getLevelIndex(id);
  return idx >= 0 ? ALL_LEVELS[idx + 1] : undefined;
}

export function levelsByWorld(worldId: number): Level[] {
  return ALL_LEVELS.filter((l) => l.world === worldId);
}
