import type { ProgramCmd } from "./types.ts";
import { SAY_PHRASES, clampRepeat, makeCmd } from "./commands.ts";

/** A plain command row. */
export interface CmdRow {
  kind: "cmd";
  cmd: ProgramCmd;
}

/** A REPEAT ... END block row. Its body can contain nested rows. */
export interface RepeatRow {
  kind: "repeat";
  header: ProgramCmd;
  body: Row[];
  end: ProgramCmd;
}

export type Row = CmdRow | RepeatRow;

/** Path of row indices from the root down through nested repeat bodies. */
export type RowPath = number[];

export interface DropTarget {
  /** Container to drop into: [] = root, otherwise the path of a repeat row (its body). */
  container: RowPath;
  index: number;
}

/** Maximum REPEAT nesting depth (root-level repeat = depth 1). */
export const MAX_REPEAT_DEPTH = 3;

export function programToRows(program: ProgramCmd[]): Row[] {
  return parseBlock(program, 0, false).rows;
}

function parseBlock(
  program: ProgramCmd[],
  start: number,
  inRepeat: boolean,
): { rows: Row[]; next: number; end: ProgramCmd | null } {
  const rows: Row[] = [];
  let i = start;
  while (i < program.length) {
    const cmd = program[i]!;
    if (cmd.type === "END") {
      if (inRepeat) return { rows, next: i + 1, end: cmd };
      i++; // stray END skipped (parser reports it when running raw programs)
      continue;
    }
    if (cmd.type === "REPEAT") {
      const inner = parseBlock(program, i + 1, true);
      rows.push({
        kind: "repeat",
        header: cmd,
        body: inner.rows,
        end: inner.end ?? makeCmd("END"),
      });
      i = inner.next;
      continue;
    }
    rows.push({ kind: "cmd", cmd });
    i++;
  }
  return { rows, next: i, end: null };
}

export function rowsToProgram(rows: Row[]): ProgramCmd[] {
  const out: ProgramCmd[] = [];
  const walk = (list: Row[]) => {
    for (const row of list) {
      if (row.kind === "cmd") {
        out.push(row.cmd);
      } else {
        out.push(row.header);
        walk(row.body);
        out.push(row.end);
      }
    }
  };
  walk(rows);
  return out;
}

export function countChips(rows: Row[]): number {
  let n = 0;
  const walk = (list: Row[]) => {
    for (const row of list) {
      if (row.kind === "cmd") {
        n += 1;
      } else {
        n += 2;
        walk(row.body);
      }
    }
  };
  walk(rows);
  return n;
}

/** Adds a command at the end of the root program. REPEAT comes with one MOVE inside. */
export function appendCommand(rows: Row[], type: ProgramCmd["type"]): Row[] {
  if (type === "REPEAT") {
    return [
      ...rows,
      {
        kind: "repeat",
        header: makeCmd("REPEAT", 3),
        body: [{ kind: "cmd", cmd: makeCmd("MOVE") }],
        end: makeCmd("END"),
      },
    ];
  }
  if (type === "SAY") {
    return [...rows, { kind: "cmd", cmd: makeCmd("SAY", "beep") }];
  }
  return [...rows, { kind: "cmd", cmd: makeCmd(type) }];
}

export function getRowAt(rows: Row[], path: RowPath): Row | undefined {
  let list = rows;
  let row: Row | undefined;
  for (let i = 0; i < path.length; i++) {
    row = list[path[i]!];
    if (!row) return undefined;
    if (i < path.length - 1) {
      if (row.kind !== "repeat") return undefined;
      list = row.body;
    }
  }
  return row;
}

export function updateRowAt(
  rows: Row[],
  path: RowPath,
  fn: (row: Row) => Row,
): Row[] {
  if (path.length === 0) return rows;
  const [head, ...rest] = path;
  return rows.map((row, i) => {
    if (i !== head) return row;
    if (rest.length === 0) return fn(row);
    if (row.kind !== "repeat") return row;
    const body = updateRowAt(row.body, rest, fn);
    return body === row.body ? row : { ...row, body };
  });
}

function updateContainer(
  rows: Row[],
  container: RowPath,
  fn: (list: Row[]) => Row[],
): Row[] {
  if (container.length === 0) return fn(rows);
  return updateRowAt(rows, container, (row) => {
    if (row.kind !== "repeat") return row;
    const body = fn(row.body);
    return body === row.body ? row : { ...row, body };
  });
}

export function removeRowAt(rows: Row[], path: RowPath): Row[] {
  if (path.length === 0) return rows;
  const container = path.slice(0, -1);
  const idx = path[path.length - 1]!;
  return updateContainer(rows, container, (list) =>
    list.filter((_, i) => i !== idx),
  );
}

/** Moves a row (or a whole nested repeat block) up (-1) or down (+1) among its siblings. */
export function moveRowAt(rows: Row[], path: RowPath, dir: -1 | 1): Row[] {
  if (path.length === 0) return rows;
  const container = path.slice(0, -1);
  const idx = path[path.length - 1]!;
  return updateContainer(rows, container, (list) => {
    const to = idx + dir;
    if (to < 0 || to >= list.length) return list;
    const next = [...list];
    const a = next[idx]!;
    const b = next[to]!;
    next[idx] = b;
    next[to] = a;
    return next;
  });
}

export function setRepeatCountAt(
  rows: Row[],
  path: RowPath,
  delta: number,
): Row[] {
  return updateRowAt(rows, path, (row) => {
    if (row.kind !== "repeat") return row;
    const next = clampRepeat(Number(row.header.arg ?? 2) + delta);
    return { ...row, header: { ...row.header, arg: next } };
  });
}

export function cycleSayAt(rows: Row[], path: RowPath): Row[] {
  return updateRowAt(rows, path, (row) => {
    if (row.kind !== "cmd" || row.cmd.type !== "SAY") return row;
    const idx = SAY_PHRASES.indexOf(String(row.cmd.arg ?? ""));
    const phrase = SAY_PHRASES[(idx + 1) % SAY_PHRASES.length]!;
    return { ...row, cmd: { ...row.cmd, arg: phrase } };
  });
}

function findPathByRef(rows: Row[], target: Row): RowPath | null {
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    if (row === target) return [i];
    if (row.kind === "repeat") {
      const found = findPathByRef(row.body, target);
      if (found) return [i, ...found];
    }
  }
  return null;
}

function insertAt(
  rows: Row[],
  container: RowPath,
  index: number,
  item: Row,
): Row[] {
  return updateContainer(rows, container, (list) => {
    const at = Math.max(0, Math.min(index, list.length));
    const next = [...list];
    next.splice(at, 0, item);
    return next;
  });
}

function isPrefix(prefix: RowPath, path: RowPath): boolean {
  return (
    prefix.length <= path.length && prefix.every((v, i) => path[i] === v)
  );
}

/**
 * Drag & drop move for arbitrary nesting.
 * - Any row (plain command or a whole REPEAT block) can be dropped between rows
 *   of the root or of any repeat body.
 * - A row cannot be dropped inside itself, and REPEAT blocks cannot nest deeper
 *   than MAX_REPEAT_DEPTH.
 * Returns null when the move is not allowed; returns the same rows for no-ops.
 */
export function dropItem(
  rows: Row[],
  from: RowPath,
  to: DropTarget,
): Row[] | null {
  if (from.length === 0) return null;
  const item = getRowAt(rows, from);
  if (!item) return null;

  // Cannot drop a row into its own body or a deeper descendant container.
  if (isPrefix(from, to.container)) return null;

  // Depth limit for nested REPEAT blocks (container length = repeat ancestors).
  if (item.kind === "repeat" && to.container.length >= MAX_REPEAT_DEPTH) {
    return null;
  }

  let targetRef: RepeatRow | null = null;
  if (to.container.length > 0) {
    const targetRow = getRowAt(rows, to.container);
    if (!targetRow || targetRow.kind !== "repeat") return null;
    targetRef = targetRow;
  }

  const srcContainer = from.slice(0, -1);
  const fromIdx = from[from.length - 1]!;

  const sameContainer =
    srcContainer.length === to.container.length &&
    srcContainer.every((v, i) => v === to.container[i]);
  if (sameContainer && (to.index === fromIdx || to.index === fromIdx + 1)) {
    return rows; // no-op
  }

  const afterRemove = removeRowAt(rows, from);

  let targetContainer: RowPath = [];
  if (targetRef) {
    const p = findPathByRef(afterRemove, targetRef);
    if (!p) return null;
    targetContainer = p;
  }

  let insertIndex = to.index;
  const sameAfter =
    srcContainer.length === targetContainer.length &&
    srcContainer.every((v, i) => v === targetContainer[i]);
  if (sameAfter && insertIndex > fromIdx) insertIndex -= 1;

  return insertAt(afterRemove, targetContainer, insertIndex, item);
}
