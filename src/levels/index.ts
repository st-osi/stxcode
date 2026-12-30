import type { Level, WorldDef } from "../engine/types.ts";
import { world1Levels } from "./world1.ts";
import { world2Levels } from "./world2.ts";
import { world3Levels } from "./world3.ts";
import { world4Levels } from "./world4.ts";
import { world5Levels } from "./world5.ts";
import { world6Levels } from "./world6.ts";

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
  {
    id: 3,
    name: "The Glitch Factory",
    emoji: "🛠️",
    tagline: "Find and fix bugs in Bolt's broken code!",
  },
  {
    id: 4,
    name: "Pixel Art Lab",
    emoji: "🎨",
    tagline: "Paint pictures with loops and turns!",
  },
  {
    id: 5,
    name: "The Locked Lab",
    emoji: "🔐",
    tagline: "Press buttons, grab keys and open gates!",
  },
  {
    id: 6,
    name: "Loop-de-Loop Tower",
    emoji: "🗼",
    tagline: "Loops inside loops! The big coder finale.",
  },
];

export const ALL_LEVELS: Level[] = [
  ...world1Levels,
  ...world2Levels,
  ...world3Levels,
  ...world4Levels,
  ...world5Levels,
  ...world6Levels,
];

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
