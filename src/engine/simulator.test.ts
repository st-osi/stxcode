import test from "node:test";
import assert from "node:assert/strict";
import { ALL_LEVELS, WORLDS, getNextLevel } from "../levels/index.ts";
import { simulate } from "./simulator.ts";
import { hydrateProgram } from "./commands.ts";
import { compileProgram } from "./parser.ts";
import {
  appendCommand,
  countChips,
  dropItem,
  getRowAt,
  moveRowAt,
  programToRows,
  rowsToProgram,
  setRepeatCountAt,
} from "./program.ts";

test("every level has a winning solution", () => {
  assert.ok(ALL_LEVELS.length === 36, `expected 36 levels, got ${ALL_LEVELS.length}`);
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

test("every world has 6 levels and unique ids", () => {
  const ids = new Set(ALL_LEVELS.map((l) => l.id));
  assert.equal(ids.size, ALL_LEVELS.length);
  assert.equal(WORLDS.length, 6);
  for (const world of WORLDS) {
    assert.equal(
      ALL_LEVELS.filter((l) => l.world === world.id).length,
      6,
      `world ${world.id} should have 6 levels`,
    );
  }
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

test("nested REPEAT tracks outer and inner laps", () => {
  const level = ALL_LEVELS.find((l) => l.id === "w6-1")!;
  const program = hydrateProgram(level.solution);
  const sim = simulate(level, program);
  assert.equal(sim.result.status, "win");
  const stacks = sim.frames
    .filter((f) => f.repeatStack.length > 0)
    .map((f) => f.repeatStack.map((r) => `${r.lap}/${r.totalLaps}`).join("+"));
  assert.ok(stacks.includes("1/3+1/2"));
  assert.ok(stacks.includes("3/3+2/2"));
  // Old single-level fields carry the innermost loop.
  const firstMove = sim.frames.find((f) => f.step?.type === "MOVE")!;
  assert.equal(firstMove.totalLaps, 2);
});

test("REPEAT nesting deeper than 3 is rejected", () => {
  const program = hydrateProgram([
    { type: "REPEAT", arg: 2 },
    { type: "REPEAT", arg: 2 },
    { type: "REPEAT", arg: 2 },
    { type: "REPEAT", arg: 2 },
    { type: "MOVE" },
    { type: "END" },
    { type: "END" },
    { type: "END" },
    { type: "END" },
  ]);
  const compiled = compileProgram(program);
  assert.ok(compiled.errors.length > 0);
  assert.match(compiled.errors[0]!.message, /3 deep/);
});

test("wall bump fails with a friendly message", () => {
  // w1-2 starts at (2,2) facing E and has a wall at (3,2).
  const level = ALL_LEVELS.find((l) => l.id === "w1-2")!;
  const program = hydrateProgram([{ type: "MOVE" }]);
  const sim = simulate(level, program);
  assert.equal(sim.result.status, "fail");
  assert.match(sim.result.message, /BONK/);
});

test("empty program returns an error prompt", () => {
  const level = ALL_LEVELS[0]!;
  const sim = simulate(level, []);
  assert.equal(sim.result.status, "error");
});

test("locked gate blocks Bolt until a plate is pressed", () => {
  const level = ALL_LEVELS.find((l) => l.id === "w5-3")!;
  // Walk straight into the gate (x=3, y=1) without pressing the plate.
  const blocked = simulate(
    level,
    hydrateProgram([
      { type: "MOVE" },
      { type: "MOVE" },
      { type: "MOVE" },
      { type: "MOVE" },
    ]),
  );
  assert.equal(blocked.result.status, "fail");
  assert.match(blocked.result.message, /locked/i);

  // Pressing the plate first opens the gate.
  const open = simulate(level, hydrateProgram(level.solution));
  assert.equal(open.result.status, "win");
  const activated = open.frames.find((f) => f.state.active.includes("p1"));
  assert.ok(activated, "plate p1 should become active");
});

test("key unlocks its matching gate", () => {
  // w5-6: rolling straight to the key gate without PICKing the key stays locked.
  const level = ALL_LEVELS.find((l) => l.id === "w5-6")!;
  const noKey = simulate(
    level,
    hydrateProgram([
      { type: "MOVE" },
      { type: "MOVE" },
      { type: "MOVE" },
      { type: "MOVE" },
    ]),
  );
  assert.equal(noKey.result.status, "fail");
  assert.match(noKey.result.message, /locked/i);

  // Picking the key activates it.
  const keyLevel = ALL_LEVELS.find((l) => l.id === "w5-5")!;
  const withKey = simulate(keyLevel, hydrateProgram(keyLevel.solution));
  assert.equal(withKey.result.status, "win");
  const picked = withKey.frames.find((f) => f.state.active.includes("k1"));
  assert.ok(picked, "key k1 should become active after PICK");
});

test("paint (visit) goal needs every glowing tile visited", () => {
  const level = ALL_LEVELS.find((l) => l.id === "w4-1")!;
  const partial = simulate(
    level,
    hydrateProgram([
      { type: "REPEAT", arg: 3 },
      { type: "MOVE" },
      { type: "END" },
    ]),
  );
  assert.equal(partial.result.status, "incomplete");
  const lastState = partial.frames[partial.frames.length - 1]!.state;
  assert.ok(lastState.trail.some((p) => p.x === 3 && p.y === 1));
  assert.ok(!lastState.trail.some((p) => p.x === 4 && p.y === 1));
});

test("rows model round-trips a nested program", () => {
  const level = ALL_LEVELS.find((l) => l.id === "w6-2")!;
  const program = hydrateProgram(level.solution);
  const rows = programToRows(program);
  const back = rowsToProgram(rows);
  assert.deepEqual(
    back.map((c) => [c.type, c.arg]),
    program.map((c) => [c.type, c.arg]),
  );
  assert.equal(countChips(rows), program.length);
  const outer = rows[0]!;
  assert.equal(outer.kind, "repeat");
  if (outer.kind === "repeat") {
    assert.equal(outer.body[0]!.kind, "repeat");
  }
});

test("editing rows: append REPEAT, drag into loop, nest loops, remove", () => {
  let rows = appendCommand([], "MOVE");
  rows = appendCommand(rows, "REPEAT"); // [MOVE, REPEAT 3 { MOVE } END]
  assert.equal(rows.length, 2);

  // Drag the first plain row (MOVE) into the repeat body at index 0.
  const dropped = dropItem(rows, [0], { container: [1], index: 0 });
  if (!dropped) throw new Error("expected the drop to be allowed");
  rows = dropped;
  assert.equal(rows.length, 1);
  const block = rows[0]!;
  assert.equal(block.kind, "repeat");
  if (block.kind === "repeat") {
    assert.equal(block.body.length, 2);
  }

  // Move a body item down inside the body.
  const moved = moveRowAt(rows, [0, 0], 1);
  const movedBlock = moved[0]!;
  assert.equal(movedBlock.kind, "repeat");
  if (movedBlock.kind === "repeat") {
    assert.equal(movedBlock.body.length, 2);
  }

  // Change repeat count.
  const counted = setRepeatCountAt(rows, [0], 2);
  const countedBlock = counted[0]!;
  if (countedBlock.kind === "repeat") {
    assert.equal(countedBlock.header.arg, 5);
  }

  // Nest a REPEAT inside another REPEAT (allowed up to depth 3).
  let nested = appendCommand([], "REPEAT");
  nested = appendCommand(nested, "REPEAT");
  const nestedDrop = dropItem(nested, [1], { container: [0], index: 0 });
  if (!nestedDrop) throw new Error("expected nested repeat drop");
  assert.equal(nestedDrop.length, 1);
  const outer = nestedDrop[0]!;
  assert.equal(outer.kind, "repeat");
  if (outer.kind === "repeat") {
    assert.equal(outer.body.length, 2); // nested REPEAT + auto MOVE
    assert.equal(outer.body[0]!.kind, "repeat");
  }

  // A repeat cannot be dropped inside its own body.
  assert.equal(dropItem(nestedDrop, [0], { container: [0], index: 0 }), null);

  // Depth limit: 3 levels of nesting are allowed, a 4th is rejected.
  let deep = appendCommand([], "REPEAT"); // outer repeat at [0]
  deep = appendCommand(deep, "REPEAT"); // second repeat at [1]
  const s1 = dropItem(deep, [1], { container: [0], index: 0 }); // depth 2 at [0, 0]
  if (!s1) throw new Error("expected depth 2 drop to be allowed");
  const s2 = appendCommand(s1, "REPEAT");
  const s3 = dropItem(s2, [1], { container: [0, 0], index: 0 }); // depth 3 at [0, 0, 0]
  if (!s3) throw new Error("expected depth 3 drop to be allowed");
  assert.ok(getRowAt(s3, [0, 0, 0]) !== undefined);
  const s4 = appendCommand(s3, "REPEAT");
  const s5 = dropItem(s4, [1], { container: [0, 0, 0], index: 0 }); // depth 4 -> rejected
  assert.equal(s5, null, "depth 4 nesting must be rejected");
});
