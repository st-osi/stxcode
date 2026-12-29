import { For, Show, createMemo } from "solid-js";
import type { Level } from "../engine/types.ts";
import { BrandMark, Wordmark } from "./Brand.tsx";

interface ConfettiPiece {
  left: number;
  delay: number;
  duration: number;
  color: string;
  rotate: number;
  round: boolean;
}

const CONFETTI_COLORS = [
  "#ffd166",
  "#ff9f6e",
  "#ff7eb6",
  "#7dd3fc",
  "#5ee6a0",
  "#c4b5fd",
];

function makeConfetti(count: number): ConfettiPiece[] {
  const out: ConfettiPiece[] = [];
  for (let i = 0; i < count; i++) {
    const seed = (i * 9301 + 49297) % 233280;
    const rnd = seed / 233280;
    const seed2 = (i * 4177 + 12345) % 65536;
    const rnd2 = seed2 / 65536;
    out.push({
      left: Math.floor(rnd * 100),
      delay: Number((rnd2 * 0.6).toFixed(2)),
      duration: Number((2.2 + rnd * 1.6).toFixed(2)),
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length]!,
      rotate: Math.floor(rnd2 * 360),
      round: i % 3 === 0,
    });
  }
  return out;
}

export function WinModal(props: {
  show: boolean;
  level: Level;
  stars: number;
  hasNext: boolean;
  onNext: () => void;
  onExit: () => void;
  onClose: () => void;
}) {
  const confetti = createMemo(() => makeConfetti(42));

  return (
    <Show when={props.show}>
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-space-950/75 p-4 backdrop-blur-sm">
        {/* confetti layer */}
        <div class="pointer-events-none absolute inset-0 overflow-hidden">
          <For each={confetti()}>
            {(c) => (
              <span
                class="confetti-piece"
                style={{
                  left: `${c.left}%`,
                  "background-color": c.color,
                  "animation-delay": `${c.delay}s`,
                  "animation-duration": `${c.duration}s`,
                  "border-radius": c.round ? "9999px" : "3px",
                  transform: `rotate(${c.rotate}deg)`,
                }}
              />
            )}
          </For>
        </div>

        <div class="relative w-full max-w-md animate-pop-in rounded-3xl border-4 border-bolt-400 bg-space-800 p-5 text-center shadow-toy sm:p-6">
          <div class="font-display text-sm font-extrabold uppercase tracking-widest text-bolt-400">
            🎉 Level complete!
          </div>
          <h2 class="mt-1 font-display text-2xl font-extrabold text-white sm:text-3xl">
            {props.level.win.line}
          </h2>

          {/* stars */}
          <div class="mt-4 flex items-center justify-center gap-2">
            <For each={[0, 1, 2]}>
              {(i) => (
                <Show when={i < props.stars}>
                  <span
                    class="star-pop text-4xl drop-shadow-[0_3px_0_rgba(0,0,0,0.3)] sm:text-5xl"
                    style={{ "animation-delay": `${0.15 + i * 0.18}s` }}
                  >
                    ⭐
                  </span>
                </Show>
              )}
            </For>
          </div>

          {/* learned */}
          <div class="mt-4 rounded-2xl border-2 border-cyan-400/40 bg-cyan-400/10 px-4 py-3 text-left">
            <div class="font-display text-xs font-extrabold uppercase tracking-wide text-cyan-300">
              You learned
            </div>
            <div class="mt-0.5 text-sm font-bold text-white sm:text-base">
              {props.level.learn}
            </div>
          </div>

          <div class="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Show
              when={props.hasNext}
              fallback={
                <button
                  type="button"
                  onClick={props.onExit}
                  class="rounded-2xl border-b-4 border-emerald-700 bg-bolt-500 px-5 py-3 font-display text-base font-extrabold text-space-950 shadow-toy-sm transition hover:bg-bolt-400 active:translate-y-0.5"
                >
                  Back to map 🗺️
                </button>
              }
            >
              <button
                type="button"
                onClick={props.onNext}
                class="rounded-2xl border-b-4 border-emerald-700 bg-bolt-500 px-5 py-3 font-display text-base font-extrabold text-space-950 shadow-toy-sm transition hover:bg-bolt-400 active:translate-y-0.5"
              >
                Next level ➜
              </button>
              <button
                type="button"
                onClick={props.onExit}
                class="rounded-2xl border-b-4 border-slate-900 bg-slate-600 px-5 py-3 font-display text-base font-extrabold text-white shadow-toy-sm transition hover:bg-slate-500 active:translate-y-0.5"
              >
                Back to map
              </button>
            </Show>
          </div>
          <button
            type="button"
            onClick={props.onClose}
            class="mt-3 text-xs font-bold text-slate-400 underline underline-offset-2 hover:text-slate-200"
          >
            Keep looking at my code
          </button>
          <div class="mt-4 flex items-center justify-center gap-1.5 opacity-60">
            <BrandMark class="h-4 w-4" />
            <Wordmark size="sm" class="text-xs" />
          </div>
        </div>
      </div>
    </Show>
  );
}
