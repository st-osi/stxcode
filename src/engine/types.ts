export type CmdType =
  | "MOVE"
  | "TURN_LEFT"
  | "TURN_RIGHT"
  | "PICK"
  | "SAY"
  | "REPEAT"
  | "END";

export type Dir = "N" | "E" | "S" | "W";

export type CmdArg = number | string | null;

export interface ProgramCmd {
  id: string;
  type: CmdType;
  arg?: CmdArg;
}

/** Command as authored in level files (no runtime id). */
export interface LevelCmd {
  type: CmdType;
  arg?: CmdArg;
}

export interface Wall {
  x: number;
  y: number;
}

export interface Hazard {
  x: number;
  y: number;
  type: "oil";
}

export interface ItemDef {
  x: number;
  y: number;
  type: string;
  id?: string;
}

export interface GoalTile {
  x: number;
  y: number;
  type: string;
}

export interface GridDef {
  width: number;
  height: number;
  start: { x: number; y: number; dir: Dir };
  walls: Wall[];
  hazards: Hazard[];
  items: ItemDef[];
  goalTile?: GoalTile;
}

export type Goal =
  | { type: "reach"; x: number; y: number }
  | { type: "pick"; itemType?: string }
  | { type: "reach_and_pick"; x: number; y: number; itemType?: string };

export interface Level {
  id: string;
  world: number;
  worldName: string;
  title: string;
  story: string;
  goal: Goal;
  learn: string;
  grid: GridDef;
  allowed: CmdType[];
  starter: LevelCmd[];
  solution: LevelCmd[];
  hints: string[];
  maxLines: number;
  win: { line: string; animation?: string };
}

export interface WorldDef {
  id: number;
  name: string;
  emoji: string;
  tagline: string;
}

export interface SimItem extends ItemDef {
  id: string;
  picked: boolean;
}

export type Mood = "ready" | "happy" | "bonk" | "oops" | "yay" | "win";

export interface SimState {
  x: number;
  y: number;
  dir: Dir;
  items: SimItem[];
  picked: string[];
  said: string | null;
  trail: { x: number; y: number }[];
  mood: Mood;
}

export interface SimStep {
  type: CmdType;
  arg?: CmdArg;
  lineIndex: number;
  repeatLineIndex: number | null;
  lap: number | null;
  totalLaps: number | null;
  inRepeat: boolean;
}

export type FrameStatus =
  | "ready"
  | "running"
  | "fail"
  | "win"
  | "incomplete"
  | "error";

export interface Frame {
  state: SimState;
  step: SimStep | null;
  stepIndex: number;
  lineIndex: number | null;
  message: string;
  status: FrameStatus;
  lap: number | null;
  totalLaps: number | null;
  repeatLineIndex: number | null;
}

export interface ParseError {
  line: number;
  message: string;
}

export type ResultStatus = "win" | "fail" | "incomplete" | "error";

export interface SimResult {
  frames: Frame[];
  errors: ParseError[];
  result: {
    status: ResultStatus;
    message: string;
    lineIndex: number | null;
  };
}
