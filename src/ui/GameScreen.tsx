import { For, Show, createEffect, createMemo, createSignal, on, onCleanup } from "solid-js";
import type { Frame, Level, SimResult } from "../engine/types.ts";
import type { ResultStatus } from "../engine/types.ts";
import { goalText, makeReadyFrame, simulate } from "../engine/simulator.ts";
import { hydrateProgram } from "../engine/commands.ts";
import { programToRows, rowsToProgram } from "../engine/program.ts";
import type { Row } from "../engine/program.ts";
import { Grid } from "./Grid.tsx";
import { ProgramBuilder } from "./ProgramBuilder.tsx";
import { WinModal } from "./WinModal.tsx";
import { Brand } from "./Brand.tsx";
import { ProfilePill } from "./ProfilePill.tsx";
import {
  playBonk,
  playMove,
  playPick,
  playSay,
  playTurnLeft,
  playTurnRight,
  playWin,
  stopSpeaking,
} from "./sound.ts";

const STEP_MS = 420;

interface Props {
  level: Level;
  profile: { emoji: string; name: string; stars: Record<string, number> };
  levelNumber: number;
  totalLevels: number;
  hasNext: boolean;
  onSwitchProfile: () => void;
  onExit: () => void;
  onNext: () => void;
  onWin: (stars: number) => void;
}

const MESSAGE_STYLE: Record<ResultStatus | "ready" | "running", string> = {
  ready: "border-space-600 bg-space-700/50 text-slate-200",
  running: "border-sky-400/50 bg-sky-500/15 text-sky-100",
  fail: "border-orange-400/60 bg-orange-500/15 text-orange-100",
  incomplete: "border-amber-400/60 bg-amber-500/15 text-amber-100",
  error: "border-rose-400/60 bg-rose-500/15 text-rose-100",
  win: "border-bolt-400/60 bg-bolt-400/15 text-bolt-400",
};

const MESSAGE_ICON: Record<ResultStatus | "ready" | "running", string> = {
  ready: "🤖",
  running: "⚙️",
  fail: "💥",
  incomplete: "🤔",
  error: "⚠️",
  win: "🎉",
};

export function GameScreen(props: Props) {
  const level = props.level;

  const [rows, setRows] = createSignal<Row[]>(
    programToRows(hydrateProgram(level.starter)),
  );
  const program = createMemo(() => rowsToProgram(rows()));

  const readyFrame = createMemo(() => makeReadyFrame(level));

  const [frames, setFrames] = createSignal<Frame[]>([]);
  const [frameIdx, setFrameIdx] = createSignal(0);
  const [finalResult, setFinalResult] = createSignal<SimResult["result"] | null>(
    null,
  );
  const [running, setRunning] = createSignal(false);
  const [showWin, setShowWin] = createSignal(false);
  const [earnedStars, setEarnedStars] = createSignal(0);
  const [attempts, setAttempts] = createSignal(0);
  const [hintIdx, setHintIdx] = createSignal(0);

  let timer: number | undefined;
  let winHandled = false;
  let playSeq = 0;

  function stopTimer() {
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timer = undefined;
    }
  }

  onCleanup(() => {
    playSeq++;
    stopTimer();
    stopSpeaking();
  });

  // Any edit to the program resets the playback to the starting position.
  createEffect(
    on(
      program,
      () => {
        playSeq++;
        stopTimer();
        stopSpeaking();
        setRunning(false);
        setFrames([]);
        setFrameIdx(0);
        setFinalResult(null);
        setShowWin(false);
        winHandled = false;
      },
      { defer: true },
    ),
  );

  const currentFrame = createMemo<Frame>(
    () => frames()[frameIdx()] ?? readyFrame(),
  );

  // Funny sound effects for each command (SAY is handled during playback so it
  // can wait for speech before advancing; wins get the fanfare in handleWin).
  createEffect(
    on(
      currentFrame,
      (frame) => {
        if (!frame.step || frame.status === "ready" || frame.status === "win") {
          return;
        }
        if (frame.status === "fail") {
          playBonk();
          return;
        }
        switch (frame.step.type) {
          case "MOVE":
            playMove();
            break;
          case "TURN_LEFT":
            playTurnLeft();
            break;
          case "TURN_RIGHT":
            playTurnRight();
            break;
          case "PICK":
            playPick();
            break;
        }
      },
      { defer: true },
    ),
  );

  const atEnd = createMemo(() => {
    const r = finalResult();
    if (!r) return false;
    const f = frames();
    return f.length === 0 || frameIdx() >= f.length - 1;
  });

  const displayStatus = createMemo<ResultStatus | "ready" | "running">(() => {
    const r = finalResult();
    if (r && r.status === "error") return "error";
    const f = currentFrame();
    if (r && atEnd()) return r.status;
    return f.status === "error" ? "error" : f.status;
  });

  const displayMessage = createMemo(() => {
    const r = finalResult();
    if (r && r.status === "error") return r.message;
    return currentFrame().message;
  });

  const activeLine = () => currentFrame().lineIndex;
  const repeatLine = () => currentFrame().repeatLineIndex;
  const activeLap = () => currentFrame().lap;
  const totalLaps = () => currentFrame().totalLaps;

  const hintsLeft = () => level.hints.length - hintIdx();

  function handleWin() {
    if (winHandled) return;
    winHandled = true;
    const cost = level.solution.length;
    let stars = 1;
    if (program().length <= cost) stars += 1;
    if (attempts() === 1) stars += 1;
    setEarnedStars(stars);
    setShowWin(true);
    playWin();
    props.onWin(stars);
  }

  function finishRun() {
    const r = finalResult();
    if (r?.status === "win") {
      timer = window.setTimeout(() => {
        timer = undefined;
        handleWin();
        setRunning(false);
      }, 450);
    } else {
      setRunning(false);
    }
  }

  function playFrom(i: number, seq: number) {
    if (seq !== playSeq) return;
    const list = frames();
    if (i >= list.length) {
      finishRun();
      return;
    }
    setFrameIdx(i);
    const frame = list[i];
    const isLast = i === list.length - 1;
    const isSay = frame?.step?.type === "SAY";

    const proceed = () => {
      if (seq !== playSeq) return;
      if (isLast) {
        finishRun();
        return;
      }
      timer = window.setTimeout(() => {
        timer = undefined;
        playFrom(i + 1, seq);
      }, isSay ? 180 : STEP_MS);
    };

    if (isSay) {
      // Let Bolt finish speaking before moving on to the next command.
      void playSay(String(frame.step!.arg ?? "beep")).then(proceed);
    } else {
      proceed();
    }
  }

  function run() {
    if (running()) return;
    stopTimer();
    stopSpeaking();
    const seq = ++playSeq;
    setShowWin(false);
    winHandled = false;
    setAttempts((a) => a + 1);
    const sim = simulate(level, program());
    setFrames(sim.frames);
    setFinalResult(sim.result);
    setFrameIdx(0);
    if (sim.result.status === "error" || sim.frames.length <= 1) {
      setRunning(false);
      return;
    }
    setRunning(true);
    playFrom(1, seq);
  }

  function stopRun() {
    playSeq++;
    stopTimer();
    stopSpeaking();
    setRunning(false);
  }

  function reset() {
    playSeq++;
    stopTimer();
    stopSpeaking();
    setRunning(false);
    setRows(() => []);
    setFrames([]);
    setFrameIdx(0);
    setFinalResult(null);
    setShowWin(false);
    winHandled = false;
  }

  function stepOne() {
    if (running()) return;
    playSeq++;
    stopTimer();
    stopSpeaking();
    let list = frames();
    const r0 = finalResult();
    if (list.length === 0 || (r0 && r0.status === "error")) {
      const sim = simulate(level, program());
      list = sim.frames;
      setFrames(list);
      setFinalResult(sim.result);
      setFrameIdx(0);
      if (sim.result.status === "error" || list.length <= 1) return;
    } else if (frameIdx() >= list.length - 1) {
      // at the end already: start over
      setFrameIdx(0);
      setShowWin(false);
      return;
    }
    const next = frameIdx() + 1;
    setFrameIdx(next);
    const frame = list[next];
    const speech =
      frame?.step?.type === "SAY"
        ? playSay(String(frame.step.arg ?? "beep"))
        : null;
    if (next === list.length - 1) {
      const r = finalResult();
      if (r?.status === "win") {
        if (speech) {
          const seq = playSeq;
          void speech.then(() => {
            if (seq === playSeq) handleWin();
          });
        } else {
          handleWin();
        }
      }
    }
  }

  function revealHint() {
    if (hintsLeft() > 0) setHintIdx((i) => i + 1);
  }

  return (
    <div class="mx-auto flex w-full max-w-6xl flex-col gap-4 px-3 py-4 sm:px-4 lg:px-6">
      {/* Header */}
      <header class="flex items-center gap-3">
        <button
          type="button"
          onClick={props.onExit}
          class="rounded-2xl border-b-4 border-space-900 bg-space-700 px-3 py-2 font-display text-sm font-extrabold text-white shadow-toy-sm transition hover:bg-space-600 active:translate-y-0.5"
        >
          ← Map
        </button>
        <div class="min-w-0 flex-1">
          <div class="truncate font-display text-lg font-extrabold text-white sm:text-xl">
            {level.title}
          </div>
          <div class="truncate text-xs font-bold text-slate-400">
            World {level.world}: {level.worldName}
          </div>
        </div>
        <Brand class="hidden lg:inline-flex" />
        <ProfilePill
          profile={props.profile}
          title="Switch kid profile"
          onClick={props.onSwitchProfile}
        />
        <div class="rounded-full border-2 border-space-600 bg-space-800 px-3 py-1 font-display text-xs font-extrabold text-cyan-300">
          Level {props.levelNumber}/{props.totalLevels}
        </div>
      </header>

      {/* Story card */}
      <section class="rounded-3xl border-2 border-space-600 bg-space-800/80 p-4 shadow-toy">
        <div class="flex flex-wrap items-start gap-3">
          <div class="flex h-11 w-11 shrink-0 animate-float items-center justify-center rounded-2xl bg-cyan-400/15 text-2xl">
            🤖
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-sm font-bold leading-snug text-slate-100 sm:text-base">
              {level.story}
            </p>
            <div class="mt-2 inline-flex items-center gap-1.5 rounded-full bg-bolt-400/15 px-3 py-1 text-xs font-extrabold text-bolt-400 sm:text-sm">
              <span aria-hidden="true">🎯</span>
              <span>{goalText(level)}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Main layout */}
      <div class="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        {/* Left: board + controls */}
        <div class="flex flex-col gap-3">
          <Grid level={level} frame={currentFrame()} />

          {/* Message bar */}
          <div
            class={`flex items-center gap-2 rounded-2xl border-2 px-4 py-3 font-bold transition-colors ${
              MESSAGE_STYLE[displayStatus()]
            }`}
            role="status"
            aria-live="polite"
          >
            <span class="text-xl" aria-hidden="true">
              {MESSAGE_ICON[displayStatus()]}
            </span>
            <span class="text-sm sm:text-base">{displayMessage()}</span>
          </div>

          {/* Controls */}
          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => (running() ? stopRun() : run())}
              class={`flex-1 rounded-2xl border-b-4 px-5 py-3 font-display text-lg font-extrabold shadow-toy transition active:translate-y-0.5 sm:flex-none sm:min-w-36 ${
                running()
                  ? "border-orange-700 bg-orange-500 text-white hover:bg-orange-400"
                  : "border-emerald-700 bg-bolt-500 text-space-950 hover:bg-bolt-400"
              }`}
            >
              {running() ? "⏹ Stop" : "▶ Run"}
            </button>
            <button
              type="button"
              disabled={running()}
              onClick={stepOne}
              class="rounded-2xl border-b-4 border-sky-800 bg-sky-500 px-4 py-3 font-display text-base font-extrabold text-white shadow-toy-sm transition hover:bg-sky-400 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Step ⏭
            </button>
            <button
              type="button"
              onClick={reset}
              class="rounded-2xl border-b-4 border-slate-900 bg-slate-600 px-4 py-3 font-display text-base font-extrabold text-white shadow-toy-sm transition hover:bg-slate-500 active:translate-y-0.5"
            >
              ↺ Reset
            </button>
            <button
              type="button"
              disabled={hintsLeft() <= 0}
              onClick={revealHint}
              class="ml-auto rounded-2xl border-b-4 border-amber-700 bg-amber-500 px-4 py-3 font-display text-base font-extrabold text-space-950 shadow-toy-sm transition hover:bg-amber-400 active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"
            >
              💡 Hint
            </button>
          </div>

          {/* Hints */}
          <Show when={hintIdx() > 0}>
            <div class="flex flex-col gap-1.5 rounded-2xl border-2 border-amber-400/40 bg-amber-400/10 px-4 py-3">
              <For each={level.hints.slice(0, hintIdx())}>
                {(hint, i) => (
                  <div class="flex items-start gap-2 text-sm font-bold text-amber-100">
                    <span class="rounded-full bg-amber-400/25 px-2 text-xs font-extrabold text-amber-200">
                      {i() + 1}
                    </span>
                    <span>{hint}</span>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </div>

        {/* Right: program builder */}
        <ProgramBuilder
          rows={rows()}
          setRows={setRows}
          allowed={level.allowed}
          maxLines={level.maxLines}
          disabled={running()}
          activeLine={activeLine()}
          repeatLine={repeatLine()}
          lap={activeLap()}
          totalLaps={totalLaps()}
        />
      </div>

      <WinModal
        show={showWin()}
        level={level}
        stars={earnedStars()}
        hasNext={props.hasNext}
        onNext={props.onNext}
        onExit={props.onExit}
        onClose={() => setShowWin(false)}
      />
    </div>
  );
}
