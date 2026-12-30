import type { ParseError, ProgramCmd, RepeatFrame, SimStep } from "./types.ts";
import { clampRepeat } from "./commands.ts";

export interface CompiledProgram {
  steps: SimStep[];
  errors: ParseError[];
}

export const MAX_REPEAT_DEPTH = 3;

/**
 * Flattens a program (flat list of commands where REPEAT..END are bracket pairs,
 * possibly nested up to MAX_REPEAT_DEPTH) into an executable list of steps.
 * Each step keeps the original `lineIndex` (index in the flat program) so the UI
 * can highlight the running command, plus the stack of active REPEAT laps.
 */
export function compileProgram(program: ProgramCmd[]): CompiledProgram {
  const steps: SimStep[] = [];
  const errors: ParseError[] = [];

  function compileBlock(
    start: number,
    end: number,
    stack: RepeatFrame[],
    depth: number,
  ): void {
    let i = start;
    while (i < end) {
      const cmd = program[i]!;
      if (cmd.type === "REPEAT") {
        // Find the matching END at this nesting level.
        let j = i + 1;
        let nesting = 0;
        let endIdx = -1;
        while (j < end) {
          const t = program[j]!.type;
          if (t === "REPEAT") nesting++;
          else if (t === "END") {
            if (nesting === 0) {
              endIdx = j;
              break;
            }
            nesting--;
          }
          j++;
        }
        const bodyStart = i + 1;
        const bodyEnd = endIdx === -1 ? end : endIdx;

        if (!bodyEnd || bodyStart >= bodyEnd) {
          errors.push({ line: i, message: "Put some commands inside REPEAT." });
        }
        if (endIdx === -1) {
          errors.push({ line: i, message: "This REPEAT needs an END." });
        }
        if (depth >= MAX_REPEAT_DEPTH) {
          errors.push({
            line: i,
            message: "REPEATs can only go 3 deep. Keep it simple!",
          });
          i = endIdx === -1 ? end : endIdx + 1;
          continue;
        }

        const times = clampRepeat(cmd.arg);
        for (let lap = 1; lap <= times; lap++) {
          const nextStack: RepeatFrame[] = [
            ...stack,
            { lineIndex: i, lap, totalLaps: times },
          ];
          compileBlock(bodyStart, endIdx === -1 ? end : endIdx, nextStack, depth + 1);
        }
        i = endIdx === -1 ? end : endIdx + 1;
      } else if (cmd.type === "END") {
        errors.push({ line: i, message: "END needs a REPEAT before it." });
        i++;
      } else {
        const inner = stack.length > 0 ? stack[stack.length - 1]! : null;
        steps.push({
          type: cmd.type,
          arg: cmd.arg,
          lineIndex: i,
          repeatLineIndex: inner ? inner.lineIndex : null,
          lap: inner ? inner.lap : null,
          totalLaps: inner ? inner.totalLaps : null,
          inRepeat: stack.length > 0,
          repeatStack: stack.map((f) => ({ ...f })),
        });
        i++;
      }
    }
  }

  compileBlock(0, program.length, [], 0);
  return { steps, errors };
}
