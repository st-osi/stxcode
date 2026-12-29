import type {
  Dir,
  Frame,
  Level,
  ProgramCmd,
  SimResult,
  SimState,
  SimStep,
} from "./types.ts";
import { compileProgram } from "./parser.ts";

export const DIRS: Dir[] = ["N", "E", "S", "W"];

const DELTA: Record<Dir, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
};

export function turnLeft(dir: Dir): Dir {
  return DIRS[(DIRS.indexOf(dir) + 3) % 4];
}

export function turnRight(dir: Dir): Dir {
  return DIRS[(DIRS.indexOf(dir) + 1) % 4];
}

function cloneState(state: SimState): SimState {
  return {
    x: state.x,
    y: state.y,
    dir: state.dir,
    items: state.items.map((it) => ({ ...it })),
    picked: [...state.picked],
    said: state.said,
    trail: [...state.trail],
    mood: state.mood,
  };
}

export function createInitialState(level: Level): SimState {
  const items = (level.grid.items || []).map((it) => ({
    ...it,
    id: it.id || `${it.type}-${it.x}-${it.y}`,
    picked: false,
  }));
  return {
    x: level.grid.start.x,
    y: level.grid.start.y,
    dir: level.grid.start.dir || "E",
    items,
    picked: [],
    said: null,
    trail: [{ x: level.grid.start.x, y: level.grid.start.y }],
    mood: "ready",
  };
}

export function makeReadyFrame(level: Level): Frame {
  return {
    state: createInitialState(level),
    step: null,
    stepIndex: -1,
    lineIndex: null,
    message: "Ready! Press Run to help Bolt.",
    status: "ready",
    lap: null,
    totalLaps: null,
    repeatLineIndex: null,
  };
}

function isWall(level: Level, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= level.grid.width || y >= level.grid.height) {
    return true;
  }
  return (level.grid.walls || []).some((w) => w.x === x && w.y === y);
}

function hazardAt(level: Level, x: number, y: number) {
  return (level.grid.hazards || []).find((h) => h.x === x && h.y === y) ?? null;
}

function itemAt(state: SimState, x: number, y: number) {
  return (
    state.items.find((it) => !it.picked && it.x === x && it.y === y) ?? null
  );
}

function countGoalItems(state: SimState, onlyType?: string): number {
  return state.items.filter((it) => (onlyType ? it.type === onlyType : true))
    .length;
}

export function checkWin(level: Level, state: SimState): boolean {
  const g = level.goal;
  if (g.type === "reach") {
    return state.x === g.x && state.y === g.y;
  }
  if (g.type === "pick") {
    const total = countGoalItems(state, g.itemType);
    const picked = state.items.filter(
      (it) => it.picked && (g.itemType ? it.type === g.itemType : true),
    ).length;
    return total > 0 && picked === total;
  }
  if (g.type === "reach_and_pick") {
    const total = countGoalItems(state, g.itemType);
    const picked = state.items.filter(
      (it) => it.picked && (g.itemType ? it.type === g.itemType : true),
    ).length;
    return total > 0 && picked === total && state.x === g.x && state.y === g.y;
  }
  return false;
}

export function goalText(level: Level): string {
  const g = level.goal;
  if (g.type === "reach") {
    const tileType = level.grid.goalTile?.type;
    return tileType === "charger" ? "Reach the charger ⚡" : "Reach the goal ⚡";
  }
  if (g.type === "pick" || g.type === "reach_and_pick") {
    const count = level.grid.items.filter(
      (it) => !g.itemType || it.type === g.itemType,
    ).length;
    const noun =
      g.itemType === "screw" ? "screw" : (g.itemType ?? "item");
    return `Pick up all ${count} ${noun}${count === 1 ? "" : "s"} 🤲`;
  }
  return "Complete the mission!";
}

export function simulate(level: Level, program: ProgramCmd[]): SimResult {
  const { steps, errors } = compileProgram(program);
  const frames: Frame[] = [];
  let state = createInitialState(level);

  frames.push({
    state: cloneState(state),
    step: null,
    stepIndex: -1,
    lineIndex: null,
    message: "Ready! Press Run to help Bolt.",
    status: "ready",
    lap: null,
    totalLaps: null,
    repeatLineIndex: null,
  });

  if (errors.length > 0) {
    const first = errors[0];
    return {
      frames,
      errors,
      result: { status: "error", message: first.message, lineIndex: first.line },
    };
  }

  if (steps.length === 0) {
    return {
      frames,
      errors: [],
      result: {
        status: "error",
        message: "Add some commands for Bolt first!",
        lineIndex: null,
      },
    };
  }

  let touchedGoalDuringRun = false;

  for (let i = 0; i < steps.length; i++) {
    const step: SimStep = steps[i];
    let message = "";
    let failed = false;

    const next = cloneState(state);
    next.said = null;
    next.mood = "happy";

    switch (step.type) {
      case "MOVE": {
        const d = DELTA[state.dir];
        const nx = state.x + d.dx;
        const ny = state.y + d.dy;
        if (isWall(level, nx, ny)) {
          message = "BONK! Bolt bumped into a wall.";
          failed = true;
          next.mood = "bonk";
        } else {
          next.x = nx;
          next.y = ny;
          next.trail.push({ x: nx, y: ny });
          const hazard = hazardAt(level, nx, ny);
          if (hazard && hazard.type === "oil") {
            message = "Whoooa! Bolt slipped on oil! Try another path.";
            failed = true;
            next.mood = "oops";
          } else {
            message = "Bolt rolled forward.";
          }
        }
        break;
      }
      case "TURN_LEFT": {
        next.dir = turnLeft(state.dir);
        message = "Bolt turned left.";
        break;
      }
      case "TURN_RIGHT": {
        next.dir = turnRight(state.dir);
        message = "Bolt turned right.";
        break;
      }
      case "PICK": {
        const it = itemAt(next, next.x, next.y);
        if (it) {
          it.picked = true;
          next.picked.push(it.id);
          message = `Bolt picked up the ${it.type}!`;
          next.mood = "yay";
        } else {
          message = "Nothing here to pick up. Move Bolt onto the item first.";
          failed = true;
          next.mood = "oops";
        }
        break;
      }
      case "SAY": {
        const text = String(step.arg ?? "beep").slice(0, 24);
        next.said = text;
        message = `Bolt says: "${text}"`;
        next.mood = "yay";
        break;
      }
      default: {
        message = `Bolt doesn't know ${step.type}.`;
        failed = true;
        next.mood = "oops";
      }
    }

    if (!failed && checkWin(level, next)) {
      // Reaching the goal mid-program is not enough: Bolt must still be
      // there when the whole program finishes. Keep running the rest.
      touchedGoalDuringRun = true;
    }

    frames.push({
      state: cloneState(next),
      step,
      stepIndex: i,
      lineIndex: step.lineIndex,
      message,
      status: failed ? "fail" : "running",
      lap: step.lap,
      totalLaps: step.totalLaps,
      repeatLineIndex: step.repeatLineIndex,
    });

    state = next;

    if (failed) {
      return {
        frames,
        errors: [],
        result: { status: "fail", message, lineIndex: step.lineIndex },
      };
    }
  }

  // Win only if Bolt finishes the program at the destination.
  if (checkWin(level, state)) {
    const last = frames[frames.length - 1];
    last.status = "win";
    last.message = level.win.line;
    last.state.mood = "win";
    return {
      frames,
      errors: [],
      result: { status: "win", message: last.message, lineIndex: last.lineIndex },
    };
  }

  return {
    frames,
    errors: [],
    result: {
      status: "incomplete",
      message: touchedGoalDuringRun
        ? "Bolt passed the goal, but he didn't stop there. End your program on the goal tile!"
        : "Bolt ran out of commands. Try adding more!",
      lineIndex: frames[frames.length - 1]?.lineIndex ?? null,
    },
  };
}
