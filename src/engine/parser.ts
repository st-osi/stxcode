import type { ParseError, ProgramCmd, SimStep } from "./types.ts";
import { clampRepeat } from "./commands.ts";

export interface CompiledProgram {
  steps: SimStep[];
  errors: ParseError[];
}

/**
 * Flattens a program (flat list of commands where REPEAT..END is a bracket pair)
 * into an executable list of steps.
 * Each step keeps the original `lineIndex` (index in the flat program) so the UI
 * can highlight the running command, and lap info for REPEAT blocks.
 */
export function compileProgram(program: ProgramCmd[]): CompiledProgram {
  const steps: SimStep[] = [];
  const errors: ParseError[] = [];

  let i = 0;
  while (i < program.length) {
    const cmd = program[i];
    if (cmd.type === "REPEAT") {
      const times = clampRepeat(cmd.arg);
      const body: { cmd: ProgramCmd; index: number }[] = [];
      let j = i + 1;
      let foundEnd = false;

      while (j < program.length) {
        const inner = program[j];
        if (inner.type === "END") {
          foundEnd = true;
          j++;
          break;
        }
        if (inner.type === "REPEAT") {
          errors.push({
            line: j,
            message: "Nested REPEAT is not supported yet. Keep it simple!",
          });
        }
        body.push({ cmd: inner, index: j });
        j++;
      }

      if (!foundEnd) {
        errors.push({ line: i, message: "This REPEAT needs an END." });
      }
      if (body.length === 0) {
        errors.push({ line: i, message: "Put some commands inside REPEAT." });
      }

      for (let lap = 1; lap <= times; lap++) {
        for (const item of body) {
          if (item.cmd.type === "REPEAT" || item.cmd.type === "END") continue;
          steps.push({
            type: item.cmd.type,
            arg: item.cmd.arg,
            lineIndex: item.index,
            repeatLineIndex: i,
            lap,
            totalLaps: times,
            inRepeat: true,
          });
        }
      }
      i = j;
    } else if (cmd.type === "END") {
      errors.push({ line: i, message: "END needs a REPEAT before it." });
      i++;
    } else {
      steps.push({
        type: cmd.type,
        arg: cmd.arg,
        lineIndex: i,
        repeatLineIndex: null,
        lap: null,
        totalLaps: null,
        inRepeat: false,
      });
      i++;
    }
  }

  return { steps, errors };
}
