import test from "node:test";
import assert from "node:assert/strict";
import { ALL_LEVELS, getNextLevel } from "../levels/index.ts";
import { simulate } from "./simulator.ts";
import { hydrateProgram } from "./commands.ts";
import {
  appendCommand,
  countChips,
  dropItem,
  moveItem,
  programToRows,
  rowsToProgram,
} from "./program.ts";

test("every level has a winning solution", () => {
  assert.ok(ALL_LEVELS.length > 0);
  for (const level of ALL_LEVELS) {
    const program = hydrateProgram(level.solution);
    const sim = simulate(level, program);
    assert.equal(
      sim.result.status,
      "win",
      `${level.id} (${level.title}) solution failed: ${sim.result.message}`,
    );
    assert.ok(
      program.length <= level.maxLines,
      `${level.id} solution exceeds maxLines`,
    );
  }
});

test("every level starter is within maxLines and uses allowed commands", () => {
  for (const level of ALL_LEVELS) {
    assert.ok(level.starter.length <= level.maxLines, `${level.id} starter too long`);
    for (const cmd of level.starter) {
      if (cmd.type === "END") continue;
      assert.ok(
        level.allowed.includes(cmd.type),
        `${level.id} starter uses disallowed ${cmd.type}`,
      );
    }
  }
});

test("levels have unique ids and ordered worlds", () => {
  const ids = new Set(ALL_LEVELS.map((l) => l.id));
  assert.equal(ids.size, ALL_LEVELS.length);
  for (const level of ALL_LEVELS) {
    const next = getNextLevel(level.id);
    if (next) assert.ok(next.world >= level.world);
  }
});

test("REPEAT loop executes the right number of laps", () => {
  const level = ALL_LEVELS.find((l) => l.id === "w2-1")!;
  const program = hydrateProgram([
    { type: "REPEAT", arg: 4 },
    { type: "MOVE" },
    { type: "END" },
  ]);
  const sim = simulate(level, program);
  assert.equal(sim.result.status, "win");
  const laps = sim.frames
    .filter((f) => f.lap !== null)
    .map((f) => f.lap);
  assert.deepEqual(laps, [1, 2, 3, 4]);
});

test("wall bump fails with a friendly message", () => {
  // w1-2 starts at (2,2) facing E and has a wall at (3,2).
  const level = ALL_LEVELS.find((l) => l.id === "w1-2")!;
  const program = hydrateProgram([{ type: "MOVE" }]);
  const sim = simulate(level, program);
  assert.equal(sim.result.status, "fail");
  assert.match(sim.result.message, /BONK/);
});

test("crossing the goal mid-program does not win unless Bolt ends there", () => {
  // w1-1 starts at (0,2) and the charger is at (2,2).
  const level = ALL_LEVELS.find((l) => l.id === "w1-1")!;

  // 3 MOVEs: Bolt crosses the charger at (2,2) then rolls on to (3,2).
  const overshoot = simulate(
    level,
    hydrateProgram([{ type: "MOVE" }, { type: "MOVE" }, { type: "MOVE" }]),
  );
  assert.equal(overshoot.result.status, "incomplete");
  assert.equal(overshoot.frames[overshoot.frames.length - 1]!.state.x, 3);
  assert.ok(overshoot.frames.every((f) => f.status !== "win"));
  assert.match(overshoot.result.message, /goal/i);

  // 2 MOVEs: Bolt ends on the charger, so it is a win.
  const exact = simulate(
    level,
    hydrateProgram([{ type: "MOVE" }, { type: "MOVE" }]),
  );
  assert.equal(exact.result.status, "win");
  assert.equal(exact.frames[exact.frames.length - 1]!.status, "win");
});

test("empty program returns an error prompt", () => {
  const level = ALL_LEVELS[0]!;
  const sim = simulate(level, []);
  assert.equal(sim.result.status, "error");
});

test("rows model round-trips a program with REPEAT", () => {
  const level = ALL_LEVELS.find((l) => l.id === "w2-6")!;
  const program = hydrateProgram(level.solution);
  const rows = programToRows(program);
  const back = rowsToProgram(rows);
  assert.deepEqual(
    back.map((c) => [c.type, c.arg]),
    program.map((c) => [c.type, c.arg]),
  );
  assert.equal(countChips(rows), program.length);
});

test("editing rows: append REPEAT, drag a command into the loop, remove it", () => {
  let rows = appendCommand([], "MOVE");
  rows = appendCommand(rows, "REPEAT"); // REPEAT 3 { MOVE } END
  assert.equal(rows.length, 2);
  assert.equal(rows[1]!.kind, "repeat");

  // Drag the first plain row (MOVE) into the repeat body at index 0
  const dropped = dropItem(rows, { rowIndex: 0 }, { kind: "body", row: 1, index: 0 });
  if (!dropped) throw new Error("expected the drop to be allowed");
  rows = dropped;
  assert.equal(rows.length, 1);
  const block = rows[0]!;
  assert.equal(block.kind, "repeat");
  if (block.kind === "repeat") {
    assert.equal(block.body.length, 2);
  }

  // Move a body item down inside the body
  const moved = moveItem(rows, 0, 0, 1);
  const movedBlock = moved[0]!;
  assert.equal(movedBlock.kind, "repeat");
  if (movedBlock.kind === "repeat") {
    assert.equal(movedBlock.body.length, 2);
  }

  // Nested REPEAT is rejected
  let nested = appendCommand([], "REPEAT");
  nested = appendCommand(nested, "REPEAT");
  const rejected = dropItem(nested, { rowIndex: 1 }, { kind: "body", row: 0, index: 0 });
  assert.equal(rejected, null);
});
