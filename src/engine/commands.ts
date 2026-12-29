import type { CmdArg, CmdType, LevelCmd, ProgramCmd } from "./types.ts";

export interface CommandInfo {
  label: string;
  icon: string;
  desc: string;
  /** Tailwind classes for the palette / chip button. */
  chip: string;
}

export const COMMANDS: Record<CmdType, CommandInfo> = {
  MOVE: {
    label: "MOVE",
    icon: "⬆️",
    desc: "Go forward 1 tile",
    chip: "bg-sky-500 hover:bg-sky-400 border-sky-700",
  },
  TURN_LEFT: {
    label: "TURN LEFT",
    icon: "↰",
    desc: "Spin Bolt to the left",
    chip: "bg-amber-500 hover:bg-amber-400 border-amber-700",
  },
  TURN_RIGHT: {
    label: "TURN RIGHT",
    icon: "↱",
    desc: "Spin Bolt to the right",
    chip: "bg-orange-500 hover:bg-orange-400 border-orange-700",
  },
  PICK: {
    label: "PICK",
    icon: "🤲",
    desc: "Pick up the item on this tile",
    chip: "bg-emerald-500 hover:bg-emerald-400 border-emerald-700",
  },
  SAY: {
    label: "SAY",
    icon: "💬",
    desc: "Bolt says something silly",
    chip: "bg-pink-500 hover:bg-pink-400 border-pink-700",
  },
  REPEAT: {
    label: "REPEAT",
    icon: "🔁",
    desc: "Do the commands inside again and again",
    chip: "bg-violet-500 hover:bg-violet-400 border-violet-700",
  },
  END: {
    label: "END",
    icon: "🔚",
    desc: "End of a REPEAT",
    chip: "bg-slate-500 border-slate-700",
  },
};

/** Buttons offered in the palette (END is created together with REPEAT). */
export const PALETTE: CmdType[] = [
  "MOVE",
  "TURN_LEFT",
  "TURN_RIGHT",
  "PICK",
  "SAY",
  "REPEAT",
];

export const SAY_PHRASES: string[] = [
  "beep",
  "beep boop!",
  "hello!",
  "I love screws!",
  "bzzzt!",
  "I am Bolt!",
];

export const REPEAT_MIN = 2;
export const REPEAT_MAX = 9;

let idSeq = 0;

export function makeCmd(type: CmdType, arg: CmdArg = null): ProgramCmd {
  const uid =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `cmd-${++idSeq}-${Math.random().toString(36).slice(2, 8)}`;
  return { id: uid, type, arg };
}

export function hydrateProgram(cmds: LevelCmd[]): ProgramCmd[] {
  return cmds.map((c) => makeCmd(c.type, c.arg ?? null));
}

export function cloneProgram(program: ProgramCmd[]): ProgramCmd[] {
  return program.map((c) => ({ ...c }));
}

export function cmdText(cmd: ProgramCmd): string {
  switch (cmd.type) {
    case "REPEAT":
      return `REPEAT ${Number(cmd.arg ?? 2)}`;
    case "SAY":
      return `SAY "${String(cmd.arg ?? "beep")}"`;
    case "TURN_LEFT":
      return "TURN LEFT";
    case "TURN_RIGHT":
      return "TURN RIGHT";
    default:
      return cmd.type;
  }
}

export function clampRepeat(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 2;
  return Math.max(REPEAT_MIN, Math.min(REPEAT_MAX, Math.round(n)));
}
