import type { ProgramCmd } from "./types.ts";
import {
  SAY_PHRASES,
  clampRepeat,
  makeCmd,
} from "./commands.ts";

/** A plain command row. */
export interface CmdRow {
  kind: "cmd";
  cmd: ProgramCmd;
}

/** A REPEAT ... END block row. */
export interface RepeatRow {
  kind: "repeat";
  header: ProgramCmd;
  body: ProgramCmd[];
  end: ProgramCmd;
}

export type Row = CmdRow | RepeatRow;

export type DropTarget =
  | { kind: "row"; index: number }
  | { kind: "body"; row: number; index: number };

export function programToRows(program: ProgramCmd[]): Row[] {
  const rows: Row[] = [];
  let i = 0;
  while (i < program.length) {
    const cmd = program[i];
    if (cmd.type === "REPEAT") {
      const body: ProgramCmd[] = [];
      let j = i + 1;
      let end: ProgramCmd | null = null;
      while (j < program.length) {
        const inner = program[j];
        if (inner.type === "END") {
          end = inner;
          j++;
          break;
        }
        if (inner.type === "REPEAT") break;
        body.push(inner);
        j++;
      }
      rows.push({
        kind: "repeat",
        header: cmd,
        body,
        end: end ?? makeCmd("END"),
      });
      i = j;
    } else if (cmd.type === "END") {
      // stray END: ignore when rendering (parser reports an error if it runs)
      i++;
    } else {
      rows.push({ kind: "cmd", cmd });
      i++;
    }
  }
  return rows;
}

export function rowsToProgram(rows: Row[]): ProgramCmd[] {
  const out: ProgramCmd[] = [];
  for (const row of rows) {
    if (row.kind === "cmd") {
      out.push(row.cmd);
    } else {
      out.push(row.header, ...row.body, row.end);
    }
  }
  return out;
}

export function countChips(rows: Row[]): number {
  let n = 0;
  for (const row of rows) {
    n += row.kind === "cmd" ? 1 : 2 + row.body.length;
  }
  return n;
}

/** Adds a command at the end of the program. REPEAT comes with one MOVE inside. */
export function appendCommand(rows: Row[], type: ProgramCmd["type"]): Row[] {
  if (type === "REPEAT") {
    return [
      ...rows,
      {
        kind: "repeat",
        header: makeCmd("REPEAT", 3),
        body: [makeCmd("MOVE")],
        end: makeCmd("END"),
      },
    ];
  }
  if (type === "SAY") {
    return [...rows, { kind: "cmd", cmd: makeCmd("SAY", "beep") }];
  }
  return [...rows, { kind: "cmd", cmd: makeCmd(type) }];
}

export function removeRow(rows: Row[], rowIndex: number): Row[] {
  return rows.filter((_, i) => i !== rowIndex);
}

export function removeFromBody(
  rows: Row[],
  rowIndex: number,
  bodyIndex: number,
): Row[] {
  return rows.map((row, i) => {
    if (i !== rowIndex || row.kind !== "repeat") return row;
    return { ...row, body: row.body.filter((_, b) => b !== bodyIndex) };
  });
}

export function setRepeatCount(
  rows: Row[],
  rowIndex: number,
  delta: number,
): Row[] {
  return rows.map((row, i) => {
    if (i !== rowIndex || row.kind !== "repeat") return row;
    const next = clampRepeat(Number(row.header.arg ?? 2) + delta);
    return { ...row, header: { ...row.header, arg: next } };
  });
}

export function cycleSayArg(
  rows: Row[],
  rowIndex: number,
  bodyIndex?: number,
): Row[] {
  const nextPhrase = (current: unknown): string => {
    const idx = SAY_PHRASES.indexOf(String(current ?? ""));
    return SAY_PHRASES[(idx + 1) % SAY_PHRASES.length];
  };
  return rows.map((row, i) => {
    if (i !== rowIndex) return row;
    if (bodyIndex === undefined) {
      if (row.kind !== "cmd" || row.cmd.type !== "SAY") return row;
      return {
        ...row,
        cmd: { ...row.cmd, arg: nextPhrase(row.cmd.arg) },
      };
    }
    if (row.kind !== "repeat") return row;
    return {
      ...row,
      body: row.body.map((cmd, b) =>
        b === bodyIndex && cmd.type === "SAY"
          ? { ...cmd, arg: nextPhrase(cmd.arg) }
          : cmd,
      ),
    };
  });
}

/**
 * Moves an item within its container by `dir` (-1 up, +1 down).
 * Rows move among rows; body commands move inside their repeat body.
 */
export function moveItem(
  rows: Row[],
  rowIndex: number,
  bodyIndex: number | undefined,
  dir: -1 | 1,
): Row[] {
  if (bodyIndex === undefined) {
    const to = rowIndex + dir;
    if (to < 0 || to >= rows.length) return rows;
    const next = [...rows];
    [next[rowIndex], next[to]] = [next[to], next[rowIndex]];
    return next;
  }
  return rows.map((row, i) => {
    if (i !== rowIndex || row.kind !== "repeat") return row;
    const to = bodyIndex + dir;
    if (to < 0 || to >= row.body.length) return row;
    const body = [...row.body];
    [body[bodyIndex], body[to]] = [body[to], body[bodyIndex]];
    return { ...row, body };
  });
}

export interface DragSource {
  rowIndex: number;
  bodyIndex?: number;
}

/**
 * Drag & drop move.
 * - Whole rows (plain commands or an entire REPEAT block) can be dropped between rows.
 * - Plain commands can also be dropped inside a REPEAT body.
 * - REPEAT blocks cannot be nested.
 * Returns null when the move is not allowed.
 */
export function dropItem(
  rows: Row[],
  source: DragSource,
  target: DropTarget,
): Row[] | null {
  const { rowIndex, bodyIndex } = source;
  const row = rows[rowIndex];
  if (!row) return null;

  // Moving a body command inside the same or another repeat body / to a row gap.
  if (bodyIndex !== undefined) {
    if (row.kind !== "repeat") return null;
    const cmd = row.body[bodyIndex];
    if (!cmd) return null;

    if (target.kind === "body") {
      if (target.row === rowIndex) {
        if (target.index === bodyIndex || target.index === bodyIndex + 1) {
          return rows; // no-op
        }
        const body = [...row.body];
        body.splice(bodyIndex, 1);
        const insertAt = target.index > bodyIndex ? target.index - 1 : target.index;
        body.splice(insertAt, 0, cmd);
        return rows.map((r, i) => (i === rowIndex ? { ...row, body } : r));
      }
      const targetRow = rows[target.row];
      if (!targetRow || targetRow.kind !== "repeat") return null;
      const body = [...targetRow.body];
      body.splice(Math.min(target.index, body.length), 0, cmd);
      return rows.map((r, i) => {
        if (i === rowIndex && r.kind === "repeat") {
          return { ...r, body: r.body.filter((_, b) => b !== bodyIndex) };
        }
        if (i === target.row && r.kind === "repeat") {
          return { ...r, body };
        }
        return r;
      });
    }

    // Drop into a row gap -> becomes a plain row.
    const without = row.body.filter((_, b) => b !== bodyIndex);
    if (without.length === 0) {
      // An empty REPEAT block disappears when its last command leaves? Keep it.
    }
    const nextRows = rows.map((r, i) =>
      i === rowIndex && r.kind === "repeat" ? { ...r, body: without } : r,
    );
    const insertAt = target.index;
    nextRows.splice(insertAt, 0, { kind: "cmd", cmd });
    return nextRows;
  }

  // Moving a whole row.
  if (target.kind === "body") {
    if (row.kind === "repeat") return null; // no nested repeats
    const targetRow = rows[target.row];
    if (!targetRow || targetRow.kind !== "repeat") return null;
    const nextRows = rows.filter((_, i) => i !== rowIndex);
    const targetIndex = rows.indexOf(targetRow);
    const adjusted = targetIndex > rowIndex ? targetIndex - 1 : targetIndex;
    return nextRows.map((r, i) => {
      if (i !== adjusted || r.kind !== "repeat") return r;
      const body = [...r.body];
      body.splice(Math.min(target.index, body.length), 0, row.cmd);
      return { ...r, body };
    });
  }

  // Row -> row gap.
  let insertAt = target.index;
  if (insertAt === rowIndex || insertAt === rowIndex + 1) return rows;
  const nextRows = rows.filter((_, i) => i !== rowIndex);
  if (insertAt > rowIndex) insertAt -= 1;
  nextRows.splice(Math.min(insertAt, nextRows.length), 0, row);
  return nextRows;
}
